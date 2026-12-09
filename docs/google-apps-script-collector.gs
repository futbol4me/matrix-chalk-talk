/** @OnlyCurrentDoc */
/**
 * Google Apps Script Collector for Matrix Chalk Talk (BETA)
 * ---------------------------------------------------------
 * Appends anonymous session events from `src/telemetry.js` into a Google Sheet
 * so you can export CSV or load directly into a Jupyter Notebook (`pandas`).
 *
 * 4-STEP SETUP (~3 minutes, free):
 *   1. Create a new Google Sheet (e.g. "Matrix Chalk Talk Telemetry").
 *   2. Open Extensions → Apps Script, delete the starter code, paste this file, and Save.
 *   3. Click Deploy → New deployment → Type: Web app
 *        - Execute as: Me
 *        - Who has access: Anyone
 *      Click Deploy, authorize, and copy the Web App URL ending in `/exec`.
 *   4. Paste that URL into `TELEMETRY_ENDPOINT` at the top of `src/telemetry.js`,
 *      run `npm run build`, and push to `main`.
 *
 * JUPYTER NOTEBOOK (pandas) QUICK START:
 *   # Download CSV from Google Sheets (File → Download → Comma Separated Values), then:
 *   import pandas as pd, json
 *   df = pd.read_csv('matrix-chalk-talk-telemetry.csv', parse_dates=['timestamp'])
 *   df.groupby('session_id')['session_ms'].max().describe()  # session length stats
 */

const SHEET_NAME = 'events';
const COLUMNS = [
  'timestamp',
  'visitor_id',
  'visit_number',
  'session_id',
  'session_ms',
  'event',
  'tab',
  'dwell_ms',
  'detail',
  'viewport',
  'referrer',
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    // Wait up to 10 seconds so simultaneous students never overwrite each other's rows.
    lock.waitLock(10000);

    const payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const events = Array.isArray(payload.events) ? payload.events : [];
    if (!events.length) {
      return ContentService.createTextOutput('ok:empty').setMimeType(ContentService.MimeType.TEXT);
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = spreadsheet.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(SHEET_NAME);
      sheet.appendRow(COLUMNS);
      sheet.setFrozenRows(1);
    }

    // Cap batch size defensively to prevent abuse.
    const rows = events.slice(0, 100).map((item) => COLUMNS.map((col) => (item[col] ?? '')));
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, rows.length, COLUMNS.length).setValues(rows);

    return ContentService.createTextOutput('ok:' + rows.length).setMimeType(ContentService.MimeType.TEXT);
  } catch (err) {
    return ContentService.createTextOutput('error:' + err.message).setMimeType(ContentService.MimeType.TEXT);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('Matrix Chalk Talk telemetry collector is running.').setMimeType(
    ContentService.MimeType.TEXT,
  );
}
