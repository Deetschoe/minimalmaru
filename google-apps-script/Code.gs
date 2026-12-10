/**
 * Minimaru crew list + creator applications -> one Google Sheet.
 *
 * One row per email address.
 *   - "Join the crew" on the home page adds the email (or marks an existing row as signed up).
 *   - A creator application fills in the extra columns on that same person's row
 *     (or adds the row if the email is new).
 *
 * Paste this whole file into the Apps Script editor opened FROM your sheet
 * (Extensions > Apps Script), then Deploy > New deployment > Web app:
 *   Execute as:      Me
 *   Who has access:  Anyone
 * Copy the "Web app URL" into SHEET_ENDPOINT in config.js.
 * Full steps are in README.md.
 *
 * Changed this file later? Deploy > Manage deployments > pencil icon > Version: New version > Deploy.
 * (That keeps the same web app URL. "New deployment" would give you a new URL.)
 */

// Tab everything is written to. Created automatically if missing.
var SHEET_NAME = 'Crew';

// Optional: put your email here to get a short note for every new creator application.
// Leave as '' to turn notifications off. Crew sign-ups never send a note.
var NOTIFY_EMAIL = '';

var MIN_PICKS = 1;
var MAX_PICKS = 4;

// "Crew signup" has a date only if the person asked for emails on the home page.
// Someone who only applied to the creator program has NOT asked for marketing emails.
var HEADERS = [
  'Email', 'First seen', 'Crew signup', 'Applied', 'Status', 'Name', 'Based in',
  'What are you into?', 'What do you make or post?', 'Link',
  'Pick 1', 'Size 1', 'Pick 2', 'Size 2', 'Pick 3', 'Size 3', 'Pick 4', 'Size 4',
  'Notes'
];
var COL = { EMAIL: 1, FIRST_SEEN: 2, SIGNUP: 3, APPLIED: 4, STATUS: 5, NAME: 6 };
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Spam trap: the hidden "website" field is only ever filled by bots.
    if (data.website) return json({ ok: true });

    var email = clean(data.email, 120);
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'Invalid email' });

    if (data.type === 'signup') return json(saveSignup(email));
    return json(saveApplication(email, data));
  } catch (err) {
    return json({ ok: false, error: 'Server error' });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

// Home page "Join the crew": just the email.
function saveSignup(email) {
  var sheet = getSheet();
  var now = new Date();
  var row = findRow(sheet, email);
  if (row) {
    var cell = sheet.getRange(row, COL.SIGNUP);
    if (!cell.getValue()) cell.setValue(now);
  } else {
    var line = blankRow();
    line[COL.EMAIL - 1] = email;
    line[COL.FIRST_SEEN - 1] = now;
    line[COL.SIGNUP - 1] = now;
    sheet.appendRow(line);
  }
  return { ok: true };
}

// Creator application: fills the extra columns on that person's row.
function saveApplication(email, data) {
  var name = clean(data.name, 80);
  var location = clean(data.location, 80);
  var about = clean(data.about, 600);
  var make = clean(data.make, 600);
  var link = clean(data.link, 300);
  var picks = (data.picks instanceof Array ? data.picks : []).slice(0, MAX_PICKS);

  if (!name || !location || !about || !make) return { ok: false, error: 'Missing answers' };
  if (!/^https?:\/\//i.test(link)) return { ok: false, error: 'Invalid link' };
  if (picks.length < MIN_PICKS) return { ok: false, error: 'Pick at least ' + MIN_PICKS + ' designs' };

  var details = [name, location, about, make, link];
  for (var i = 0; i < MAX_PICKS; i++) {
    var p = picks[i] || {};
    details.push(clean(p.name, 80), clean(p.size, 12));
  }

  var sheet = getSheet();
  var now = new Date();
  var row = findRow(sheet, email);
  if (row) {
    // Same person again (signed up earlier, or applying a second time): update their row.
    sheet.getRange(row, COL.APPLIED, 1, 2).setValues([[now, 'New']]);
    sheet.getRange(row, COL.NAME, 1, details.length).setValues([details]);
  } else {
    var line = blankRow();
    line[COL.EMAIL - 1] = email;
    line[COL.FIRST_SEEN - 1] = now;
    line[COL.APPLIED - 1] = now;
    line[COL.STATUS - 1] = 'New';
    for (var j = 0; j < details.length; j++) line[COL.NAME - 1 + j] = details[j];
    sheet.appendRow(line);
  }

  if (NOTIFY_EMAIL) {
    var summary = picks.map(function (p) { return clean(p.name, 80) + ' (' + clean(p.size, 12) + ')'; }).join(', ');
    MailApp.sendEmail(NOTIFY_EMAIL, 'New Minimaru application: ' + name,
      name + ' <' + email + '>\n' + location + '\n' + link + '\n\nPicks: ' + summary + '\n\n' + about + '\n\n' + make);
  }
  return { ok: true };
}

// Opening the web app URL in a browser shows this, so you can check it is live.
function doGet() {
  return json({ ok: true, service: 'minimaru-crew' });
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

function blankRow() {
  var line = [];
  for (var i = 0; i < HEADERS.length; i++) line.push('');
  return line;
}

// Row number of this email (capital letters do not matter), or 0 if it is not in the sheet yet.
function findRow(sheet, email) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var want = email.toLowerCase();
  var values = sheet.getRange(2, COL.EMAIL, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim().toLowerCase() === want) return i + 2;
  }
  return 0;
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

// Run this once from the editor (Run > testWrite) to authorize the script and confirm it can
// write to the sheet. It should leave ONE row for test@example.com with both a "Crew signup"
// date and the application answers. Delete that row afterwards.
function testWrite() {
  var signup = doPost({ postData: { contents: JSON.stringify({ type: 'signup', email: 'test@example.com' }) } });
  Logger.log('signup: ' + signup.getContent());
  var application = doPost({ postData: { contents: JSON.stringify({
    name: 'Test Person', email: 'Test@Example.com', location: 'Test City',
    about: 'Test answer one', make: 'Test answer two', link: 'https://example.com',
    picks: [{ name: 'Ramen Hoodie', size: 'L' }, { name: 'Pineabur Bucket Hat', size: 'One size' }]
  }) } });
  Logger.log('application: ' + application.getContent());
}
