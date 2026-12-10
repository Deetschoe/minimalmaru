/**
 * Minimaru creator applications -> Google Sheet.
 *
 * Paste this whole file into the Apps Script editor opened FROM your sheet
 * (Extensions > Apps Script), then Deploy > New deployment > Web app:
 *   Execute as:      Me
 *   Who has access:  Anyone
 * Copy the "Web app URL" into SHEET_ENDPOINT in config.js.
 * Full steps are in README.md.
 */

// Tab the applications are written to. Created automatically if missing.
var SHEET_NAME = 'Applications';

// Optional: put your email here to get a short note for every new application.
// Leave as '' to turn notifications off.
var NOTIFY_EMAIL = '';

var MIN_PICKS = 1;
var MAX_PICKS = 4;

var HEADERS = [
  'Submitted', 'Status', 'Name', 'Email', 'Based in',
  'What are you into?', 'What do you make or post?', 'Link',
  'Pick 1', 'Size 1', 'Pick 2', 'Size 2', 'Pick 3', 'Size 3', 'Pick 4', 'Size 4',
  'Notes'
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Spam trap: the hidden "website" field is only ever filled by bots.
    if (data.website) return json({ ok: true });

    var name = clean(data.name, 80);
    var email = clean(data.email, 120);
    var location = clean(data.location, 80);
    var about = clean(data.about, 600);
    var make = clean(data.make, 600);
    var link = clean(data.link, 300);
    var picks = (data.picks instanceof Array ? data.picks : []).slice(0, MAX_PICKS);

    if (!name || !location || !about || !make) return json({ ok: false, error: 'Missing answers' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: 'Invalid email' });
    if (!/^https?:\/\//i.test(link)) return json({ ok: false, error: 'Invalid link' });
    if (picks.length < MIN_PICKS) return json({ ok: false, error: 'Pick at least ' + MIN_PICKS + ' designs' });

    var row = [new Date(), 'New', name, email, location, about, make, link];
    for (var i = 0; i < MAX_PICKS; i++) {
      var p = picks[i] || {};
      row.push(clean(p.name, 80), clean(p.size, 12));
    }
    row.push('');

    var sheet = getSheet();
    sheet.appendRow(row);

    if (NOTIFY_EMAIL) {
      var summary = picks.map(function (p) { return clean(p.name, 80) + ' (' + clean(p.size, 12) + ')'; }).join(', ');
      MailApp.sendEmail(NOTIFY_EMAIL, 'New Minimaru application: ' + name,
        name + ' <' + email + '>\n' + location + '\n' + link + '\n\nPicks: ' + summary + '\n\n' + about + '\n\n' + make);
    }

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: 'Server error' });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

// Opening the web app URL in a browser shows this, so you can check it is live.
function doGet() {
  return json({ ok: true, service: 'minimaru-applications' });
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

// Trim, cap length, and stop a cell from being read as a formula.
function clean(value, max) {
  var s = String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (Run > testWrite) to authorize the script and
// confirm it can write to the sheet. Delete the test row afterwards.
function testWrite() {
  var out = doPost({ postData: { contents: JSON.stringify({
    name: 'Test Person', email: 'test@example.com', location: 'Test City',
    about: 'Test answer one', make: 'Test answer two', link: 'https://example.com',
    picks: [{ name: 'Ramen Hoodie', size: 'L' }, { name: 'Pineabur Bucket Hat', size: 'One size' }]
  }) } });
  Logger.log(out.getContent());
}
