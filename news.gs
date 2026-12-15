/***************************************************************
 * INVESTMENT DASHBOARD – NEWS ENGINE V2
 *
 * Quellen:
 * 1. FinanzNachrichten.de
 * 2. Google News RSS
 *
 * Speicherzeitraum: letzte 30 Tage (Anzeigezeitraum pro Gerät wählbar)
 * Aktien: 14 Depotwerte
 * Zielblatt: Newsfeed
 *
 * Ergänzt code.gs um einen authentifizierten News-Endpunkt.
 ***************************************************************/


/********************* GRUNDEINSTELLUNGEN *********************/

const NEWS_CONFIG = {

  SHEET_NAME: "Newsfeed",

  FINANZNACHRICHTEN_FEEDS: [
    {
      name: "FinanzNachrichten.de",
      url: "https://www.finanznachrichten.de/rss-aktien-nachrichten"
    },
    {
      name: "FinanzNachrichten.de · Österreich 20",
      url: "https://www.finanznachrichten.de/rss-austria-20-nachrichten-37"
    }
  ],

  GOOGLE_NEWS_URL:
    "https://news.google.com/rss/search?q=",

  DEFAULT_DAYS: 7,

  RETENTION_DAYS: 30,

  UPDATE_HOURS: 1,

  MAX_ITEMS_PER_FEED: 100,

  MAX_STORED_NEWS: 5000,

  HEADERS: [
    "Veröffentlicht",
    "Aktie",
    "ISIN",
    "Nachrichtenart",
    "Quelle",
    "Titel",
    "Beschreibung",
    "Original-Link",
    "Erfasst am",
    "News-ID",
    "Bereich"
  ]

};


/********************* DEPOTWERTE *****************************/

/*
  ISIN MANUELL EINTRAGEN!

  Beispiel:
  isin: "AT0000000000"

  Branchenbegriffe bestimmen, welche allgemeinen
  Branchenmeldungen einer Aktie zugeordnet werden.
*/


const NEWS_STOCKS = [

  {
    name: "Andritz AG",
    isin: "AT0000730007",
    sectorName: "Industrie & Energie",
    aliases: ["Andritz AG", "Andritz"],
    sector: [
      "Wasserkraft",
      "Hydropower",
      "Papierindustrie",
      "Zellstoff",
      "Industrieanlagen",
      "Green Technology",
      "Industrieautomation"
    ]
  },

  {
    name: "AT & S AG",
    isin: "AT0000969985",
    sectorName: "Halbleiter",
    aliases: [
      "AT&S",
      "AT & S",
      "AT&S AG",
      "Austria Technologie",
      "AT&S Austria"
    ],
    sector: [
      "Halbleiter",
      "Semiconductor",
      "IC Substrates",
      "Chip Packaging",
      "Advanced Packaging",
      "Printed Circuit Boards",
      "Leiterplatten",
      "AI Server",
      "KI Rechenzentren"
    ]
  },

  {
    name: "BAWAG",
    isin: "AT0000BAWAG2",
    sectorName: "Banken & Finanzen",
    aliases: ["BAWAG", "BAWAG Group"],
    sector: [
      "Banken",
      "Bankensektor",
      "Europäische Banken",
      "Zinsen",
      "EZB",
      "Kreditgeschäft",
      "Bankenübernahme",
      "Finanzinstitute"
    ]
  },

  {
    name: "EuroTeleSites",
    isin: "AT000000ETS9",
    sectorName: "Telekommunikation",
    aliases: ["EuroTeleSites", "EuroTeleSites AG"],
    sector: [
      "Mobilfunkmasten",
      "Telekommunikationsinfrastruktur",
      "Telecom Towers",
      "5G",
      "Mobilfunk",
      "Netzinfrastruktur"
    ]
  },

  {
    name: "MSCI India",
    isin: "IE00B8GKDB10",
    sectorName: "Indien",
    aliases: ["MSCI India", "MSCI India ETF"],
    sector: [
      "Indische Börse",
      "Indische Aktien",
      "Indian Stock Market",
      "Indische Wirtschaft",
      "Sensex",
      "Nifty 50",
      "Indien Wirtschaft"
    ]
  },

  {
    name: "Mercedes",
    isin: "DE0007100000",
    sectorName: "Automobil",
    aliases: [
      "Mercedes-Benz",
      "Mercedes Benz",
      "Mercedes-Benz Group"
    ],
    sector: [
      "Automobilindustrie",
      "Autoindustrie",
      "Elektromobilität",
      "Elektroautos",
      "Automobilhersteller",
      "China Automarkt",
      "Premiumfahrzeuge"
    ]
  },

  {
    name: "Novo Nordisk",
    isin: "DK0062498333",
    sectorName: "Pharma",
    aliases: ["Novo Nordisk"],
    sector: [
      "Abnehmmittel",
      "GLP-1",
      "Adipositas",
      "Diabetes Medikamente",
      "Pharmaindustrie",
      "Wegovy",
      "Ozempic",
      "Eli Lilly",
      "Gewichtsverlust Medikamente"
    ]
  },

  {
    name: "Marvell",
    isin: "US5738741041",
    sectorName: "Halbleiter",
    aliases: ["Marvell", "Marvell Technology"],
    sector: [
      "Halbleiter",
      "Semiconductor",
      "AI Chips",
      "KI Chips",
      "Datacenter",
      "Rechenzentren",
      "ASIC",
      "Netzwerkchips",
      "Custom Silicon",
      "Hyperscaler"
    ]
  },

  {
    name: "Pensana PLC",
    isin: "GB00BKM0ZJ18",
    sectorName: "Seltene Erden",
    aliases: ["Pensana", "Pensana PLC"],
    sector: [
      "Seltene Erden",
      "Rare Earths",
      "Neodym",
      "Praseodym",
      "NdPr",
      "Rohstoffförderung",
      "Kritische Rohstoffe",
      "Magnetproduktion"
    ]
  },

  {
    name: "Rheinmetall",
    isin: "DE0007030009",
    sectorName: "Verteidigung",
    aliases: ["Rheinmetall"],
    sector: [
      "Rüstungsindustrie",
      "Verteidigungsindustrie",
      "Defence",
      "NATO",
      "Militärausgaben",
      "Munitionsproduktion",
      "Verteidigungsausgaben",
      "Rüstungsaufträge"
    ]
  },

  {
    name: "SAP",
    isin: "DE0007164600",
    sectorName: "Software & Cloud",
    aliases: ["SAP SE", "SAP"],
    sector: [
      "Unternehmenssoftware",
      "ERP",
      "Cloud Software",
      "Enterprise Software",
      "KI Software",
      "Business Software",
      "Cloud Computing"
    ]
  },

  {
    name: "tonies SE",
    isin: "LU2333563281",
    sectorName: "Spielwaren",
    aliases: ["tonies SE", "tonies", "Tonies"],
    sector: [
      "Spielwarenindustrie",
      "Spielwaren",
      "Kinderunterhaltung",
      "Audio Toys",
      "Spielzeugmarkt",
      "Einzelhandel Spielwaren",
      "Kinderprodukte"
    ]
  },

  {
    name: "VIG",
    isin: "AT0000908504",
    sectorName: "Versicherungen",
    aliases: [
      "Vienna Insurance Group",
      "VIG"
    ],
    sector: [
      "Versicherungsbranche",
      "Versicherungen",
      "Versicherungsaktien",
      "Versicherungskonzerne",
      "Solvency II",
      "Schadenversicherung",
      "Lebensversicherung"
    ]
  },

  {
    name: "Wienerberger",
    isin: "AT0000831706",
    sectorName: "Bau & Baustoffe",
    aliases: ["Wienerberger", "Wienerberger AG"],
    sector: [
      "Baustoffindustrie",
      "Bauindustrie",
      "Baumaterialien",
      "Wohnungsbau",
      "Bausektor",
      "Infrastruktur",
      "Sanierung",
      "Ziegelindustrie"
    ]
  }

];


/********************* DATENBANK EINRICHTEN ******************/

function setupNewsDatabase() {

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  let sheet = ss.getSheetByName(NEWS_CONFIG.SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(NEWS_CONFIG.SHEET_NAME);
  }

  // Bestehende Testdaten bei anderem Tabellenaufbau sichern

  if (sheet.getLastRow() > 0) {
    const legacyHeaders = NEWS_CONFIG.HEADERS.slice(0, 10);
    const currentHeaders = sheet.getRange(1, 1, 1, legacyHeaders.length).getDisplayValues()[0];
    const isLegacyLayout = legacyHeaders.every((header, index) => currentHeaders[index] === header);
    const fullHeaders = sheet.getRange(1, 1, 1, NEWS_CONFIG.HEADERS.length).getDisplayValues()[0];
    const isCurrentLayout = NEWS_CONFIG.HEADERS.every((header, index) => fullHeaders[index] === header);

    if (!isLegacyLayout && !isCurrentLayout) {

      const backupName =
        "Newsfeed_Backup_" +
        Utilities.formatDate(
          new Date(),
          Session.getScriptTimeZone(),
          "yyyyMMdd_HHmmss"
        );

      sheet.copyTo(ss).setName(backupName);

      sheet.clearContents();

    }

  }

  sheet.getRange(
    1,
    1,
    1,
    NEWS_CONFIG.HEADERS.length
  ).setValues([NEWS_CONFIG.HEADERS]);

  // Bestehende Datensätze der alten 10-Spalten-Struktur erhalten und Bereich ergänzen.
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const stockNames = sheet.getRange(2, 2, lastRow - 1, 1).getDisplayValues();
    const existingSectors = sheet.getRange(2, 11, lastRow - 1, 1).getDisplayValues();
    const sectorsByName = {};
    NEWS_STOCKS.forEach(stock => { sectorsByName[stock.name] = stock.sectorName; });
    const sectorValues = existingSectors.map((row, index) => [row[0] || sectorsByName[stockNames[index][0]] || ""]);
    sheet.getRange(2, 11, sectorValues.length, 1).setValues(sectorValues);
  }

  sheet.setFrozenRows(1);

  sheet.getRange(
    1, 1, 1, NEWS_CONFIG.HEADERS.length
  ).setFontWeight("bold");

  sheet.setColumnWidth(1, 145);
  sheet.setColumnWidth(2, 145);
  sheet.setColumnWidth(3, 150);
  sheet.setColumnWidth(4, 150);
  sheet.setColumnWidth(5, 150);
  sheet.setColumnWidth(6, 420);
  sheet.setColumnWidth(7, 450);
  sheet.setColumnWidth(8, 350);
  sheet.setColumnWidth(9, 145);
  sheet.setColumnWidth(10, 220);
  sheet.setColumnWidth(11, 170);

  sheet.getRange("A:A").setNumberFormat("dd.MM.yyyy HH:mm");
  sheet.getRange("I:I").setNumberFormat("dd.MM.yyyy HH:mm");

  return sheet;

}


/********************* HAUPTFUNKTION *************************/

function updateNews() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(1000)) {
    Logger.log("News-Aktualisierung läuft bereits.");
    return;
  }

  try {

    const sheet = setupNewsDatabase();

    removeNonCompanyNews(sheet);

    const existingIds = new Set();

    if (sheet.getLastRow() > 1) {

      const ids = sheet.getRange(
        2, 10, sheet.getLastRow() - 1, 1
      ).getDisplayValues();

      ids.forEach(row => existingIds.add(row[0]));

    }

    const cutoff = new Date(
      Date.now() - NEWS_CONFIG.RETENTION_DAYS * 24 * 60 * 60 * 1000
    );

    const newNews = [];

    let financeCount = 0;
    let googleCount = 0;
    let financeReadCount = 0;
    let financeDateCount = 0;
    let financeMatchCount = 0;

    // 1. FinanzNachrichten: allgemeiner Feed plus passende Spezialfeeds,
    // damit ältere oder thematisch gruppierte Aktientreffer nicht aus dem Feed-Fenster fallen.
    NEWS_CONFIG.FINANZNACHRICHTEN_FEEDS.forEach(feed => {
      try {
        const items = fetchRss(feed.url);
        financeReadCount += items.length;

        items.forEach(item => {
          if (!isWithinPeriod(item.published, cutoff)) return;
          financeDateCount++;
          const matches = findStockMatches(item);
          financeMatchCount += matches.length;

          matches.forEach(match => {
            if (addNewsItem(newNews, existingIds, item, match.stock, match.type, feed.name, match.sector)) {
              financeCount++;
            }
          });
        });
      } catch (error) {
        Logger.log("FinanzNachrichten-Fehler bei " + feed.name + ": " + error.message);
      }
    });


    // 2. GOOGLE NEWS – INDIVIDUELLE SUCHE JE AKTIE

    NEWS_STOCKS.forEach(stock => {

      try {

        const itemQuery = stock.aliases
          .map(term => '"' + term + '"')
          .join(" OR ");

        const isinQuery = stock.isin
          ? ' OR "' + stock.isin + '"'
          : "";

        const dateString = Utilities.formatDate(
          cutoff,
          "UTC",
          "yyyy-MM-dd"
        );

        const query = "(" + itemQuery + isinQuery + ") after:" + dateString;

        const url =
          NEWS_CONFIG.GOOGLE_NEWS_URL +
          encodeURIComponent(query) +
          "&hl=de&gl=AT&ceid=AT:de";

        const items = fetchRss(url);

        items.forEach(item => {

          if (!isWithinPeriod(item.published, cutoff)) return;

          const matches = findStockMatches(item);

          matches.forEach(match => {

            if (addNewsItem(
              newNews,
              existingIds,
              item,
              match.stock,
              match.type,
              "Google News",
              match.sector
            )) {
              googleCount++;
            }

          });

        });

      } catch (error) {

        Logger.log(
          "Google-News-Fehler bei " +
          stock.name + ": " + error.message
        );

      }

    });


    // 3. NEUE NACHRICHTEN SPEICHERN

    if (newNews.length > 0) {

      sheet.getRange(
        sheet.getLastRow() + 1,
        1,
        newNews.length,
        NEWS_CONFIG.HEADERS.length
      ).setValues(newNews);

    }


    // 4. ALTE NACHRICHTEN ENTFERNEN

    removeOldNews(sheet, cutoff);


    // 5. NACH DATUM SORTIEREN

    if (sheet.getLastRow() > 2) {

      sheet.getRange(
        2, 1,
        sheet.getLastRow() - 1,
        NEWS_CONFIG.HEADERS.length
      ).sort({
        column: 1,
        ascending: false
      });

    }


    // 6. DATENBANK BEGRENZEN

    trimNewsDatabase(sheet);

    SpreadsheetApp.flush();
    PropertiesService.getScriptProperties().setProperty("NEWS_LAST_UPDATED", new Date().toISOString());

    Logger.log("================================");
    Logger.log("NEWS-UPDATE ABGESCHLOSSEN");
    Logger.log("Neue FinanzNachrichten: " + financeCount);
    Logger.log("FinanzNachrichten geprüft: " + financeReadCount + " Feed-Einträge, " + financeDateCount + " im Zeitraum, " + financeMatchCount + " Aktien-/Bereichstreffer");
    Logger.log("Neue Google News: " + googleCount);
    Logger.log("Gesamt neu: " + newNews.length);
    Logger.log("Aktuelle Datenbank: " + sheet.getLastRow());
    Logger.log("Speicherzeitraum: letzte " + NEWS_CONFIG.RETENTION_DAYS + " Tage");
    Logger.log("================================");

  } finally {

    lock.releaseLock();

  }

}


/********************* RSS AUSLESEN **************************/

function fetchRss(url) {

  const response = UrlFetchApp.fetch(url, {

    muteHttpExceptions: true,
    followRedirects: true,

    headers: {
      "User-Agent": "Mozilla/5.0"
    }

  });

  if (response.getResponseCode() !== 200) {

    throw new Error(
      "HTTP-Fehler: " + response.getResponseCode()
    );

  }

  const xml = XmlService.parse(
    response.getContentText()
  );

  const root = xml.getRootElement();

  let items = [];

  const channel = root.getChildren().find(element => element.getName() === "channel");
  if (channel) {
    items = channel.getChildren().filter(element => element.getName() === "item");
  }
  if (!items.length && root.getName().toLowerCase() === "feed") {
    items = root.getChildren().filter(element => element.getName() === "entry");
  }
  // Auch RSS 1.0/RDF-Feeds sowie Namespaces mit abweichendem Wurzelelement abdecken.
  if (!items.length) {
    items = root.getChildren().filter(element => element.getName() === "item");
  }

  return items
    .slice(0, NEWS_CONFIG.MAX_ITEMS_PER_FEED)
    .map(item => {

      const title = getXmlText(item, "title");

      const description =
        getXmlText(item, "description") ||
        getXmlText(item, "summary");

      const date =
        getXmlText(item, "pubDate") ||
        getXmlText(item, "published") ||
        getXmlText(item, "updated");

      let link = getXmlText(item, "link");

      if (!link) {

        const linkElement = item.getChildren().find(
          element => element.getName() === "link"
        );

        if (linkElement) {

          const href = linkElement.getAttribute("href");

          if (href) {
            link = href.getValue();
          }

        }

      }

      // ISIN aus FinanzNachrichten-Namespace lesen

      const isinElements = item.getChildren().filter(
        element => element.getName() === "isin"
      );

      const isins = isinElements
        .map(element => element.getText().trim())
        .filter(Boolean);

      return {

        title: cleanText(title),

        description: cleanText(description),

        published: parseNewsDate(date),

        link: link,

        isins: isins

      };

    })

    .filter(item => item.title && item.link);

}


/********************* XML HILFSFUNKTIONEN *******************/

function getXmlText(element, name) {

  const child = element.getChildren().find(
    item => item.getName() === name
  );

  return child ? child.getText() : "";

}


function cleanText(text) {

  return String(text || "")

    .replace(/<[^>]*>/g, " ")

    .replace(/&nbsp;/gi, " ")

    .replace(/&amp;/gi, "&")

    .replace(/&quot;/gi, '"')

    .replace(/&#39;/gi, "'")

    .replace(/\s+/g, " ")

    .trim();

}


function parseNewsDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  const raw = String(value).trim();
  if (!raw) return null;

  // RFC-822/RSS-Datumsangaben zuerst direkt parsen (z. B. "Mon, 15 Dec 2026 ...").
  let date = new Date(raw);
  if (!isNaN(date.getTime())) return date;

  // Einige Feeds liefern deutsche Wochentage und Datumsformate, die Date() nicht versteht.
  let normalized = raw
    .replace(/&nbsp;|\u00a0/gi, " ")
    .replace(/^(?:mo(?:ntag)?|di(?:enstag)?|mi(?:ttwoch)?|do(?:nnerstag)?|fr(?:eitag)?|sa(?:mstag)?|so(?:nntag)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?),?\s*/i, "")
    .replace(/\s+Uhr\b/gi, "")
    .trim();

  const monthNames = {
    jan: "Jan", januar: "Jan", feb: "Feb", februar: "Feb", mär: "Mar", märz: "Mar", mar: "Mar", märz: "Mar",
    apr: "Apr", april: "Apr", mai: "May", jun: "Jun", juni: "Jun", jul: "Jul", juli: "Jul",
    aug: "Aug", august: "Aug", sep: "Sep", sept: "Sep", september: "Sep", okt: "Oct", oktober: "Oct",
    nov: "Nov", november: "Nov", dez: "Dec", dezember: "Dec"
  };
  normalized = normalized.replace(/\b([A-Za-zÄÖÜäöüß]+)\.?\b/g, function(token, month) {
    return monthNames[month.toLowerCase()] || token;
  });

  date = new Date(normalized);
  if (!isNaN(date.getTime())) return date;

  // Deutsches numerisches Format: 15.12.2026, optional mit Uhrzeit.
  const numeric = normalized.match(/(?:^|\D)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (numeric) {
    date = new Date(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]), Number(numeric[4] || 0), Number(numeric[5] || 0), Number(numeric[6] || 0));
    if (!isNaN(date.getTime()) && date.getFullYear() === Number(numeric[3]) && date.getMonth() === Number(numeric[2]) - 1 && date.getDate() === Number(numeric[1])) return date;
  }

  Logger.log("Nicht erkanntes News-Datum: " + raw);
  return null;
}


function isWithinPeriod(date, cutoff) {

  return date instanceof Date &&
    !isNaN(date.getTime()) &&
    date.getTime() >= cutoff.getTime() &&
    date.getTime() <= Date.now();

}


/********************* AKTIENZUORDNUNG ***********************/

function findStockMatches(item) {

  const text = normalizeNewsText(
    item.title + " " + item.description
  );

  const matches = [];

  NEWS_STOCKS.forEach(stock => {

    const isinMatch =
      stock.isin &&
      item.isins.some(
        isin => isin.toUpperCase() === stock.isin.toUpperCase()
      );

    const companyMatch = stock.aliases.some(
      alias => containsTerm(text, alias)
    );

    if (isinMatch || companyMatch) {
      matches.push({
        stock: stock,
        type: "Unternehmen",
        sector: stock.sectorName
      });
    }

  });

  return matches;

}


function normalizeNewsText(text) {

  return String(text || "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9äöüß]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

}


function containsTerm(text, term) {

  const normalizedTerm = normalizeNewsText(term);

  if (!normalizedTerm) return false;

  return (
    " " + text + " "
  ).includes(
    " " + normalizedTerm + " "
  );

}


/********************* NACHRICHT SPEICHERN *******************/

function addNewsItem(
  newNews,
  existingIds,
  item,
  stock,
  type,
  source,
  sector
) {

  if (!item.link || !item.title) return false;

  const id = createNewsId(
    item.link + "|" + stock.name
  );

  if (existingIds.has(id)) return false;

  existingIds.add(id);

  newNews.push([

    item.published,

    stock.name,

    stock.isin,

    type,

    source,

    item.title,

    item.description,

    item.link,

    new Date(),

    id,

    sector || stock.sectorName || ""

  ]);

  return true;

}


function createNewsId(value) {

  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    value
  );

  return Utilities.base64EncodeWebSafe(digest);

}


/********************* ALTE NACHRICHTEN LÖSCHEN **************/

function removeOldNews(sheet, cutoff) {

  const lastRow = sheet.getLastRow();

  if (lastRow <= 1) return;

  const dates = sheet.getRange(
    2, 1, lastRow - 1, 1
  ).getValues();

  for (let i = dates.length - 1; i >= 0; i--) {

    const date = dates[i][0];

    if (!(date instanceof Date) ||
        date.getTime() < cutoff.getTime()) {

      sheet.deleteRow(i + 2);

    }

  }

}

// Entfernt ältere reine Bereichstreffer, damit der Feed nur Nachrichten zu den Titeln enthält.
function removeNonCompanyNews(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  const rows = sheet.getRange(2, 1, lastRow - 1, NEWS_CONFIG.HEADERS.length).getValues();
  const companyRows = rows.filter(row => row[3] === "Unternehmen");
  if (companyRows.length === rows.length) return;
  sheet.getRange(2, 1, rows.length, NEWS_CONFIG.HEADERS.length).clearContent();
  if (companyRows.length) {
    sheet.getRange(2, 1, companyRows.length, NEWS_CONFIG.HEADERS.length).setValues(companyRows);
  }
}


/********************* DATENBANK BEGRENZEN *******************/

function trimNewsDatabase(sheet) {

  const lastRow = sheet.getLastRow();

  const maxRows = NEWS_CONFIG.MAX_STORED_NEWS + 1;

  if (lastRow > maxRows) {

    sheet.deleteRows(
      maxRows + 1,
      lastRow - maxRows
    );

  }

}


/********************* AUTOMATISCHER TRIGGER ****************/

function createNewsTrigger() {

  ScriptApp.getProjectTriggers().forEach(trigger => {

    if (
      trigger.getHandlerFunction() === "updateNews"
    ) {

      ScriptApp.deleteTrigger(trigger);

    }

  });

  ScriptApp.newTrigger("updateNews")
    .timeBased()
    .everyHours(NEWS_CONFIG.UPDATE_HOURS)
    .create();

  Logger.log(
    "News-Trigger: alle " + NEWS_CONFIG.UPDATE_HOURS + " Stunde(n) eingerichtet."
  );

}


/********************* ERSTEINRICHTUNG ***********************/

function initializeNewsSystem() {

  setupNewsDatabase();

  updateNews();

  createNewsTrigger();

  Logger.log(
    "News-System vollständig eingerichtet."
  );

}


/********************* VERBINDUNGSTEST ***********************/

function testNewsConnection() {

  const sources = [

    ...NEWS_CONFIG.FINANZNACHRICHTEN_FEEDS,

    {
      name: "Google News – AT&S",
      url:
        NEWS_CONFIG.GOOGLE_NEWS_URL +
        encodeURIComponent(
  '"AT&S" after:' +
  Utilities.formatDate(
    new Date(Date.now() - 7 * 86400000),
    "UTC",
    "yyyy-MM-dd"
  )
) +
        "&hl=de&gl=AT&ceid=AT:de"
    }

  ];

  sources.forEach(source => {

    try {

      const items = fetchRss(source.url);

      Logger.log(
        source.name + ": " + items.length +
        " Nachrichten empfangen."
      );

      items.slice(0, 5).forEach(item => {

        Logger.log(
          item.published + " | " +
          item.title + " | " +
          item.link
        );

      });

    } catch (error) {

      Logger.log(
        source.name + " FEHLER: " + error.message
      );

    }

  });

}


/********************* STATUSÜBERSICHT ***********************/

function getNewsStatus() {

  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID)
    .getSheetByName(NEWS_CONFIG.SHEET_NAME);

  if (!sheet) {
    Logger.log("Newsfeed existiert noch nicht.");
    return;
  }

  const lastRow = sheet.getLastRow();

  Logger.log("Gespeicherte Nachrichten: " + (lastRow - 1));

  if (lastRow <= 1) return;

  const data = sheet.getRange(
    2, 1, lastRow - 1, NEWS_CONFIG.HEADERS.length
  ).getValues();

  NEWS_STOCKS.forEach(stock => {

    const count = data.filter(
      row => row[1] === stock.name
    ).length;

    Logger.log(stock.name + ": " + count);

  });

}
