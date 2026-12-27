// ============================================================
// KONFIGURATION
// ============================================================

// Google-Sheet-ID eintragen.
// Nur die ID zwischen /d/ und /edit verwenden.
const SPREADSHEET_ID = '1zzrDZmACN5ov2uqyBvV1TULH8tmyZ6eUxHt_FBcguH0';

// Geheimer Zugriffsschlüssel (PIN oder Passwort)
// Ändere diesen Wert nach Wunsch (z. B. '1234' oder dein eigenes Passwort).
// Wenn leer (''), ist der Zugriff ungeschützt.
const AUTH_TOKEN = '1234';

// Dashboard- und L&S-Aktualisierung laufen im 10-Sekunden-Takt. Der gemeinsame
// Cache verhindert doppelte Abrufe für dasselbe Instrument innerhalb dieses Fensters.
const LS_CACHE_TTL_SECONDS = 10;
const LS_ERROR_CACHE_TTL_SECONDS = 300;

// Lang & Schwarz Instrument-IDs für den Intraday-Graphen.
// Schlüssel = exakter Name aus dem Google Sheet (Spalte A in MSD_small_2026),
// Wert = L&S instrumentId (z. B. '45389' für 'AT&S', oder '45389@1').
const LS_INSTRUMENT_IDS = {
  'Andritz AG': '55763',
  'AT & S AG': '45389',
  'BAWAG':'515132',
  'EuroTeleSites':'3043854',
  'MSCI India':'688546',
  'Mercedes':'34361',
  'Novo Nordisk':'3031857',
  'Marvell':'1449099',
  'Pensana PLC':'1594669',
  'Rheinmetall':'34223',
  'SAP':'34313',
  'tonies SE':'1456078',
  'VIG':'49385',
  'Wienerberger':'44408',
};


// ============================================================
// WEB-APP START
// ============================================================

function doGet(e) {
  try {
    const providedToken = e && e.parameter ? e.parameter.token : '';

    // Authentifizierung prüfen (Möglichkeit 1)
    if (AUTH_TOKEN && providedToken !== AUTH_TOKEN) {
      return ContentService
        .createTextOutput(JSON.stringify({
          error: 'Unauthorized',
          message: 'Ungültiger oder fehlender Zugriffsschlüssel (PIN / Token).'
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const action = e && e.parameter ? (e.parameter.action || '') : '';
    let data;
    if (action === 'intraday') {
      const stockName = e.parameter.name || '';
      const explicitId = e.parameter.id || '';
      data = getLsIntradayData(stockName, explicitId);
    } else if (action === 'news') {
      data = getNewsData(e.parameter.days);
    } else if (action === 'refreshNews') {
      data = updateNews();
    } else {
      data = getDashboardData();
    }
    const jsonOutput = JSON.stringify(data);
    const callback = e && e.parameter ? e.parameter.callback : '';

    // Optionaler JSONP-Zweig für Browser, die keinen CORS-Fetch erlauben.
    if (callback) {
      if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
        return ContentService.createTextOutput('Invalid callback')
          .setMimeType(ContentService.MimeType.TEXT);
      }
      return ContentService
        .createTextOutput(callback + '(' + jsonOutput + ')')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService
      .createTextOutput(jsonOutput)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Liefert den gewünschten Zeitraum aus dem Newsfeed-Tab des Dashboard-Spreadsheets.
function getNewsData(requestedDays) {
  // Diese API-Konfiguration bleibt bewusst unabhängig von news.gs,
  // damit auch getrennt bereitgestellte Apps-Script-Versionen den Feed lesen können.
  const newsSheetName = 'Newsfeed';
  const defaultDays = 1;
  const maxDays = 1;
  const parsedDays = parseInt(requestedDays, 10);
  const days = Math.max(1, Math.min(maxDays, isNaN(parsedDays) ? defaultDays : parsedDays));
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(newsSheetName);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { news: [], days: days, updatedAt: PropertiesService.getScriptProperties().getProperty('NEWS_LAST_UPDATED') || null };
  }

  const rowCount = sheet.getLastRow() - 1;
  const rows = sheet.getRange(2, 1, rowCount, 11).getValues();
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const todayBerlin = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  const news = rows.filter(function(row) {
    if (row[3] !== 'Unternehmen' || row[4] !== 'Google News' || !(row[0] instanceof Date)) return false;
    if (days === 1) return Utilities.formatDate(row[0], 'Europe/Berlin', 'yyyy-MM-dd') === todayBerlin;
    return row[0].getTime() >= cutoff;
  }).map(function(row) {
    return {
      published: row[0].toISOString(),
      stock: String(row[1] || ''),
      type: String(row[3] || ''),
      source: String(row[4] || ''),
      title: String(row[5] || ''),
      description: String(row[6] || ''),
      link: String(row[7] || ''),
      sector: String(row[10] || '')
    };
  }).sort(function(a, b) {
    return new Date(b.published).getTime() - new Date(a.published).getTime();
  });

  return {
    news: news,
    days: days,
    updatedAt: PropertiesService.getScriptProperties().getProperty('NEWS_LAST_UPDATED') || null
  };
}


// ============================================================
// GOOGLE SHEET HOLEN
// ============================================================

function getSheet(spreadsheet, sheetName) {
  const sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    throw new Error('Tabellenblatt nicht gefunden: ' + sheetName);
  }

  return sheet;
}


// ============================================================
// DASHBOARD-DATEN LADEN
// ============================================================

function getDashboardData() {

  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = getSheet(spreadsheet, 'MSD_small');
  const trendSheet = getSheet(spreadsheet, 'MSD_trend');
  const watchlistSheet = getSheet(spreadsheet, 'Beobachtung');
  const eventsSheet = getSheet(spreadsheet, 'Termine');
  const trendData = trendSheet.getRange('A2:F27').getValues();
  const eventValues = eventsSheet.getRange('B2:E200').getValues();
  const eventDisplayValues = eventsSheet.getRange('B2:E200').getDisplayValues();
  const todayBerlin = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  const eventsData = eventValues.map(function(row, index) {
    const name = String(row[0] || '').trim();
    const rawDate = row[1];
    const displayDate = String(eventDisplayValues[index][1] || '').trim();
    let eventDate = rawDate instanceof Date ? rawDate : parseDashboardEventDate_(rawDate, displayDate);
    if (!name || !eventDate || isNaN(eventDate.getTime())) return null;
    const dateKey = Utilities.formatDate(eventDate, 'Europe/Berlin', 'yyyy-MM-dd');
    if (dateKey < todayBerlin) return null;
    return {
      name: name,
      date: eventDate.toISOString(),
      dateLabel: /^Irgendwann\s+\d{4}$/i.test(displayDate) ? displayDate : '',
      label: String(row[2] || '').trim(),
      status: String(row[3] || '').trim()
    };
  }).filter(Boolean).sort(function(a, b) {
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });
  const watchlistData = watchlistSheet.getRange('A2:E51').getValues()
    .map(function(row) {
      return {
        name: String(row[0] || '').trim(),
        previousPrice: Number(row[1]) || 0,
        currentPrice: Number(row[2]) || 0,
        changeEuro: Number(row[3]) || 0,
        changePercent: Number(row[4]) || 0
      };
    })
    .filter(function(item) {
      return item.name !== '';
    });

  // ----------------------------------------------------------
  // INTRADAY DELTA
  //
  // E23 = Hauptwert
  // F23 = Veränderung zum Vortag
  // ----------------------------------------------------------

  const intradayDelta =
    Number(
      sheet
        .getRange('E23')
        .getValue()
    ) || 0;

  const previousDayDelta =
    Number(
      sheet
        .getRange('F23')
        .getValue()
    ) || 0;
  const weekPerformance = Number(sheet.getRange('D44').getValue()) || 0;
  const weekPercentage = Number(sheet.getRange('F44').getValue()) || 0;
  const titleCount = 20;

  // ----------------------------------------------------------
  // PERFORMANCE-DIAGRAMM
  //
  // A2:A21 = Namen
  // E2:E21 = Werte in €
  // F2:F21 = Werte in %
  // ----------------------------------------------------------

  const names =
    sheet
      .getRange('A2:A21')
      .getDisplayValues();

  const values =
    sheet
      .getRange('E2:E21')
      .getValues();

  const percentages =
    sheet
      .getRange('F2:F21')
      .getValues();

  const prices = sheet.getRange('B2:C21').getValues();
  const quantities = sheet.getRange('O2:O21').getValues();
  const weeklyNames = sheet.getRange('A29:A48').getDisplayValues();
  const weeklyPrices = sheet.getRange('B29:C48').getValues();
  const weeklyPerformance = sheet.getRange('D29:D48').getValues();
  const weeklyPercentages = sheet.getRange('F29:F48').getValues();
  const tradeTime = sheet.getRange('D23').getDisplayValue();
  const ytdValues = sheet.getRange('H2:H21').getValues();
  const ytdPercentages = sheet.getRange('I2:I21').getValues();
  const ytdTotal = Number(sheet.getRange('H23').getValue()) || 0;
  const ytdTotalPercentage = Number(sheet.getRange('I23').getValue()) || 0;
  const totalValues = sheet.getRange('K2:K21').getValues();
  const totalPercentages = sheet.getRange('L2:L21').getValues();
  const totalPortfolio = Number(sheet.getRange('K23').getValue()) || 0;
  const totalPortfolioPercentage = Number(sheet.getRange('L23').getValue()) || 0;

  // ----------------------------------------------------------
  // DATEN FÜR DIAGRAMM AUFBEREITEN
  // ----------------------------------------------------------

  const ytdData = [];
  const totalData = [];
  const chartData = [];
  const weeklyData = [];
  const holdingsData = [];

  for (let i = 0; i < titleCount; i++) {

    const name =
      names[i][0];

    let value =
      Number(
        values[i][0]
      );

    // Falls keine gültige Zahl vorhanden ist
    if (isNaN(value)) {

      value = 0;

    }

    const quantity = Number(quantities[i][0]) || 0;

    holdingsData.push({
      name: name,
      quantity: quantity
    });

    chartData.push({

      name: name,

      value: value,

      percentage: Number(percentages[i][0]) || 0,

      previousPrice: Number(prices[i][0]) || 0,

      currentPrice: Number(prices[i][1]) || 0,

      quantity: quantity

    });
  }

  // ----------------------------------------------------------
  for (let i = 0; i < titleCount; i++) {
    weeklyData.push({
      name: weeklyNames[i][0],
      previousPrice: Number(weeklyPrices[i][0]) || 0,
      currentPrice: Number(weeklyPrices[i][1]) || 0,
      performance: Number(weeklyPerformance[i][0]) || 0,
      percentage: Number(weeklyPercentages[i][0]) || 0
    });
  }

  
  for (let i = 0; i < titleCount; i++) {
    ytdData.push({
      name: names[i][0],
      value: Number(ytdValues[i][0]) || 0,
      percentage: Number(ytdPercentages[i][0]) || 0
    });
    totalData.push({
      name: names[i][0],
      value: Number(totalValues[i][0]) || 0,
      percentage: Number(totalPercentages[i][0]) || 0
    });
  }
  // DATEN AN WEB-APP ZURÜCKGEBEN
  // ----------------------------------------------------------

  return {

    intradayDelta:
      intradayDelta,

    previousDayDelta:
      previousDayDelta,
    weekPerformance: weekPerformance,
    weekPercentage: weekPercentage,
    weeklyData: weeklyData,

    tradeTime: tradeTime,

    ytdTotal: ytdTotal,
    ytdTotalPercentage: ytdTotalPercentage,
    ytdData: ytdData,
    totalPortfolio: totalPortfolio,
    totalPortfolioPercentage: totalPortfolioPercentage,
    totalData: totalData,

    trendData: trendData,

    watchlistData: watchlistData,

    eventsData: eventsData,

    holdingsData: holdingsData,

    lsIds: LS_INSTRUMENT_IDS,

    chartData:
      chartData

  };

}

function parseDashboardEventDate_(rawValue, displayValue) {
  if (rawValue instanceof Date) return rawValue;
  if (typeof rawValue === 'number' && isFinite(rawValue)) {
    return new Date(Date.UTC(1899, 11, 30) + rawValue * 24 * 60 * 60 * 1000);
  }
  const text = String(displayValue || rawValue || '').trim();
  const somedayYear = text.match(/^Irgendwann\s+(\d{4})$/i);
  if (somedayYear) return new Date(Number(somedayYear[1]), 11, 31, 23, 59, 59);
  const germanDate = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (germanDate) {
    const parsed = new Date(Number(germanDate[3]), Number(germanDate[2]) - 1, Number(germanDate[1]), Number(germanDate[4] || 0), Number(germanDate[5] || 0), Number(germanDate[6] || 0));
    return parsed.getFullYear() === Number(germanDate[3]) && parsed.getMonth() === Number(germanDate[2]) - 1 && parsed.getDate() === Number(germanDate[1]) ? parsed : null;
  }
  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

// ============================================================
// LANG & SCHWARZ INTRADAY-DATEN (JSON-RPC)
// ============================================================

function parseLsId_(rawId) {
  const str = String(rawId || '').trim();
  if (!str) return null;
  const parts = str.split('@');
  return {
    instrumentId: parts[0].trim(),
    marketId: (parts[1] || '1').trim()
  };
}

function getLsIntradayData(name, explicitId) {
  const rawId = explicitId || (name && LS_INSTRUMENT_IDS[name]) || '';
  const parsed = parseLsId_(rawId);

  if (!parsed || !parsed.instrumentId) {
    return {
      ok: false,
      configured: false,
      name: name || '',
      error: 'Keine L&S-ID für "' + (name || '') + '" in LS_INSTRUMENT_IDS hinterlegt.'
    };
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = 'ls_intraday_' + parsed.instrumentId + '_' + parsed.marketId;
  const cached = cache.get(cacheKey);
  if (cached) {
    try {
      const parsedCache = JSON.parse(cached);
      parsedCache.name = name || parsedCache.name || '';
      parsedCache.cached = true;
      return parsedCache;
    } catch (e) {
      // Cache ignorieren falls korrupt
    }
  }

  const url = 'https://www.ls-tc.de/_rpc/json/instrument/chart/dataForInstrument'
    + '?instrumentId=' + encodeURIComponent(parsed.instrumentId)
    + '&marketId=' + encodeURIComponent(parsed.marketId)
    + '&quotetype=mid&series=intraday&localeId=1';

  let response;
  try {
    response = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });
  } catch (err) {
    return cacheLsIntradayResult_(cache, cacheKey, {
      ok: false,
      configured: true,
      name: name || '',
      instrumentId: parsed.instrumentId,
      error: String(err)
    }, LS_ERROR_CACHE_TTL_SECONDS);
  }

  if (response.getResponseCode() !== 200) {
    return cacheLsIntradayResult_(cache, cacheKey, {
      ok: false,
      configured: true,
      name: name || '',
      instrumentId: parsed.instrumentId,
      error: 'L&S HTTP-Fehler ' + response.getResponseCode()
    }, LS_ERROR_CACHE_TTL_SECONDS);
  }

  let json;
  try {
    json = JSON.parse(response.getContentText());
  } catch (err) {
    return cacheLsIntradayResult_(cache, cacheKey, {
      ok: false,
      configured: true,
      name: name || '',
      instrumentId: parsed.instrumentId,
      error: 'Ungültige JSON-Antwort von L&S: ' + String(err)
    }, LS_ERROR_CACHE_TTL_SECONDS);
  }
  const points = (json.series && json.series.intraday && json.series.intraday.data) || [];
  let previousDay = null;
  if (json.info && Array.isArray(json.info.plotlines)) {
    for (let i = 0; i < json.info.plotlines.length; i++) {
      if (json.info.plotlines[i].id === 'previousDay') {
        previousDay = Number(json.info.plotlines[i].value);
        break;
      }
    }
  }

  const lastPoint = points.length ? points[points.length - 1] : null;
  const result = {
    ok: true,
    configured: true,
    name: name || '',
    instrumentId: parsed.instrumentId,
    marketId: parsed.marketId,
    isin: (json.info && json.info.isin) || '',
    previousDay: isNaN(previousDay) ? null : previousDay,
    currentPrice: lastPoint ? Number(lastPoint[1]) : null,
    lastTimestamp: lastPoint ? Number(lastPoint[0]) : null,
    points: points
  };

  return cacheLsIntradayResult_(cache, cacheKey, result, LS_CACHE_TTL_SECONDS);
}

function cacheLsIntradayResult_(cache, cacheKey, result, ttlSeconds) {
  try {
    cache.put(cacheKey, JSON.stringify(result), ttlSeconds);
  } catch (err) {
    // Falls die Antwort das Cache-Limit überschreitet, trotzdem zurückgeben.
  }
  return result;
}

function autorisierungTest() {
  // Externen Zugriff auf Lang & Schwarz autorisieren
  UrlFetchApp.fetch('https://www.google.com');

  // Zugriff auf dein Google Sheet autorisieren
  SpreadsheetApp.openById(SPREADSHEET_ID);

  Logger.log('Autorisierung erfolgreich');
}















