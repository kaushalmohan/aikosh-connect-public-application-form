/**
 * AIKosh Connect: receives each submitted application and writes it into this Google Sheet.
 *
 * Setup is in README.md, "Google Sheet". In short:
 *   1. Open the Google Sheet, then Extensions > Apps Script, and paste this whole file over Code.gs.
 *   2. Project Settings > Script properties > add SECRET = a long random string (the same value goes
 *      into Vercel as SHEET_WEBHOOK_SECRET).
 *   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the web app URL
 *      (it goes into Vercel as SHEET_WEBHOOK_URL).
 *
 * The app sends one POST per submission. This script checks the secret, then writes:
 *   - tab "Submissions": one row per startup (found again by Reference, so re-sending updates the row)
 *   - tab "Deployments": one row per deployment or pilot entry
 */

var SUBMISSIONS_TAB = "Submissions";
var DEPLOYMENTS_TAB = "Deployments";

function doGet() {
  return json_({ ok: true, message: "AIKosh Connect sheet endpoint is running." });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var body = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty("SECRET");
    if (!secret || body.secret !== secret) return json_({ ok: false, error: "bad secret" });
    applyToSheet_(SpreadsheetApp.getActiveSpreadsheet(), body);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (ignore) {}
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Kept separate from doPost so it can be tested without Google.
function applyToSheet_(ss, body) {
  if (!body.reference || !body.summary || !body.summaryHeaders) throw new Error("incomplete payload");

  // Submissions: update the row for this reference, or add a new one at the bottom.
  var sub = tab_(ss, SUBMISSIONS_TAB, body.summaryHeaders);
  var row = findRow_(sub, body.reference);
  if (row === 0) row = Math.max(sub.getLastRow(), 1) + 1;
  writeRows_(sub, row, [body.summary]);

  // Deployments: remove the old rows for this reference, then add the current ones.
  var dep = tab_(ss, DEPLOYMENTS_TAB, body.deploymentHeaders);
  deleteRows_(dep, body.reference);
  var rows = body.deployments || [];
  if (rows.length) writeRows_(dep, Math.max(dep.getLastRow(), 1) + 1, rows);
}

function tab_(ss, name, headers) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Row number (1-based) holding this reference in column A, or 0.
function findRow_(sheet, reference) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var col = sheet.getRange(1, 1, last, 1).getValues();
  for (var i = 1; i < last; i++) if (String(col[i][0]) === reference) return i + 1;
  return 0;
}

function deleteRows_(sheet, reference) {
  var last = sheet.getLastRow();
  if (last < 2) return;
  var col = sheet.getRange(1, 1, last, 1).getValues();
  for (var i = last - 1; i >= 1; i--) if (String(col[i][0]) === reference) sheet.deleteRow(i + 1);
}

// Writes as plain text so that phone numbers keep their zeros and nothing turns into a date or a formula.
function writeRows_(sheet, startRow, rows) {
  var cleaned = rows.map(function (r) {
    return r.map(function (v) {
      var s = String(v === null || v === undefined ? "" : v);
      return /^[=+\-@]/.test(s) ? " " + s : s; // a leading space keeps a formula-looking answer from running
    });
  });
  var range = sheet.getRange(startRow, 1, cleaned.length, cleaned[0].length);
  range.setNumberFormat("@");
  range.setValues(cleaned);
}
