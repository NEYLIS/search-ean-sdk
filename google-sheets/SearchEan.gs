/**
 * Search-EAN for Google Sheets: =SEARCHEAN(A2) or =SEARCHEAN(A2, "brand").
 *
 * Install: Extensions > Apps Script, paste this file, save. Then run "setSearchEanKey" once from the editor (or use the
 * "Search-EAN" menu) and paste your API key (https://search-ean.com/en/account). The key is stored in your user
 * properties, never in the sheet.
 *
 * Each found product counts as 1 request of your plan; results are cached 6 hours, so recalculating a sheet does not
 * spend your quota again. Unknown codes are not counted. Docs: https://search-ean.com/en/api
 */

var SEARCH_EAN_BASE_URL = "https://api.search-ean.com";
var SEARCH_EAN_FIELDS = ["title", "brand", "category", "image", "ean13", "gtin14", "upc", "isbn13", "mpn", "countries"];

/**
 * Product data for a barcode (EAN, UPC, ISBN, GTIN-14).
 *
 * @param {string|number} code The barcode, e.g. 3017620422003.
 * @param {string} [field] title (default), brand, category, image, ean13, gtin14, upc, isbn13, mpn, countries.
 * @param {string} [country] Two-letter country (fr, uk, de…): title for that country.
 * @param {string} [lang] Language of the category: en (default), fr, de, it, es, nl, pt.
 * @return The requested field, or "" if the code is unknown.
 * @customfunction
 */
function SEARCHEAN(code, field, country, lang) {
  if (Array.isArray(code)) {
    return code.map(function (row) {
      return row.map(function (c) { return SEARCHEAN(c, field, country, lang); });
    });
  }
  var clean = String(code == null ? "" : code).replace(/[\s-]/g, "");
  if (!clean) return "";
  var name = String(field || "title").toLowerCase();
  if (SEARCH_EAN_FIELDS.indexOf(name) < 0) throw new Error("Unknown field: " + field + ". Use one of: " + SEARCH_EAN_FIELDS.join(", "));
  var product = searchEanProduct_(clean, country ? String(country).toLowerCase() : "", lang ? String(lang).toLowerCase() : "en");
  if (!product) return "";
  var value = product[name];
  if (Array.isArray(value)) return value.join(name === "category" ? " > " : ", ");
  return value == null ? "" : value;
}

function searchEanProduct_(code, country, lang) {
  var cache = CacheService.getUserCache();
  var cacheKey = ["se", code, country, lang].join("|");
  var hit = cache.get(cacheKey);
  if (hit) return hit === "null" ? null : JSON.parse(hit);
  var key = PropertiesService.getUserProperties().getProperty("SEARCH_EAN_KEY");
  if (!key) throw new Error("No Search-EAN key: menu Search-EAN > Set API key");
  var params = "lang=" + encodeURIComponent(lang) + (country ? "&country=" + encodeURIComponent(country) : "");
  var res = UrlFetchApp.fetch(SEARCH_EAN_BASE_URL + "/v1/products/" + encodeURIComponent(code) + "?" + params, {
    headers: { Authorization: "Bearer " + key, Accept: "application/json" },
    muteHttpExceptions: true,
  });
  var status = res.getResponseCode();
  if (status === 404) {
    cache.put(cacheKey, "null", 21600);
    return null;
  }
  var body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) { body = {}; }
  if (status !== 200) {
    var err = (body && body.error) || {};
    throw new Error("Search-EAN " + status + " " + (err.code || "") + ": " + (err.message || ""));
  }
  cache.put(cacheKey, JSON.stringify(body), 21600);
  return body;
}

/** Asks for the API key and stores it in the user properties (run once). */
function setSearchEanKey() {
  var ui = SpreadsheetApp.getUi();
  var answer = ui.prompt("Search-EAN", "Paste your API key (se_live_…):", ui.ButtonSet.OK_CANCEL);
  if (answer.getSelectedButton() !== ui.Button.OK) return;
  var key = answer.getResponseText().trim();
  if (key.indexOf("se_live_") !== 0) {
    ui.alert("This does not look like a Search-EAN key (it starts with se_live_).");
    return;
  }
  PropertiesService.getUserProperties().setProperty("SEARCH_EAN_KEY", key);
  ui.alert("Key saved. Use =SEARCHEAN(A2) in your sheet.");
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Search-EAN").addItem("Set API key", "setSearchEanKey").addToUi();
}
