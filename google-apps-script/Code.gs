/**
 * Minimaru website -> one Google Sheet with two tabs.
 *
 *   "Emails"    Drop sign-ups from the home page (the pop-up and the sign-up block).
 *               One row per email address. This is the list that gets the drop discount code.
 *
 *   "Requests"  Everything that needs a person to do something:
 *               creator program applications, and swap / return requests from the support page.
 *               Every request is a new row. Nothing here is ever overwritten.
 *
 * Someone who only applied or asked for a swap has NOT asked for marketing emails,
 * so they are never added to "Emails".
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

// Tab names. Both tabs are created automatically if missing.
var EMAILS_TAB = 'Emails';
var REQUESTS_TAB = 'Requests';

// Optional: put your email here to get a short note for every new request
// (creator application or swap / return). Leave as '' to turn notes off.
// Email sign-ups never send a note.
var NOTIFY_EMAIL = '';

var MIN_PICKS = 1;
var MAX_PICKS = 4;

var EMAILS_HEADERS = ['Email', 'Signed up'];
var REQUESTS_HEADERS = [
  'Received', 'Type', 'Status', 'Email', 'Name', 'Order number', 'What they need', 'Details',
  'Based in', 'What are you into?', 'What do you make or post?', 'Link',
  'Pick 1', 'Size 1', 'Pick 2', 'Size 2', 'Pick 3', 'Size 3', 'Pick 4', 'Size 4',
  'Notes'
];
var NEEDS = ['Size swap', 'Return', 'Arrived damaged or wrong'];
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Spam trap: the hidden "website" field is only ever filled by bots.
    if (data.website) return json({ ok: true });

    var email = String(data.email == null ? '' : data.email).trim().slice(0, 120);
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'Invalid email' });

    if (data.type === 'signup') return json(saveSignup(email));
    if (data.type === 'return') return json(saveReturn(email, data));
    return json(saveApplication(email, data));
  } catch (err) {
    return json({ ok: false, error: 'Server error' });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

// Home page sign-up: just the email. Signing up twice does not add a second row.
function saveSignup(email) {
  var sheet = getSheet(EMAILS_TAB, EMAILS_HEADERS);
  if (!hasEmail(sheet, email)) sheet.appendRow([clean(email, 120), new Date()]);
  return { ok: true };
}

// Support page: "Start a swap or return".
function saveReturn(email, data) {
  var order = clean(data.order, 40);
  var need = NEEDS.indexOf(data.need) !== -1 ? data.need : 'Size swap';
  var details = clean(data.details, 800);
  if (!order) return { ok: false, error: 'Missing order number' };

  var line = blankRequest('Swap or return', email);
  line[5] = order;
  line[6] = need;
  line[7] = details;
  getSheet(REQUESTS_TAB, REQUESTS_HEADERS).appendRow(line);

  notify('Minimaru ' + need.toLowerCase() + ': order ' + order,
    need + '\nOrder: ' + order + '\nFrom: ' + email + '\n\n' + details);
  return { ok: true };
}

// Creator program application.
function saveApplication(email, data) {
  var name = clean(data.name, 80);
  var location = clean(data.location, 80);
  var about = clean(data.about, 600);
  var make = clean(data.make, 600);
  var link = clean(data.link, 300);
  var picks = (data.picks instanceof Array ? data.picks : []).slice(0, MAX_PICKS);

  if (!name || !location || !about || !make) return { ok: false, error: 'Missing answers' };
  if (!/^https?:\/\//i.test(link)) return { ok: false, error: 'Invalid link' };
  if (picks.length < MIN_PICKS) return { ok: false, error: 'Pick at least ' + MIN_PICKS + ' design' + (MIN_PICKS === 1 ? '' : 's') };

  var line = blankRequest('Creator application', email);
  line[4] = name;
  line[8] = location;
  line[9] = about;
  line[10] = make;
  line[11] = link;
  var summary = [];
  for (var i = 0; i < MAX_PICKS; i++) {
    var p = picks[i] || {};
    line[12 + i * 2] = clean(p.name, 80);
    line[13 + i * 2] = clean(p.size, 12);
    if (picks[i]) summary.push(clean(p.name, 80) + ' (' + clean(p.size, 12) + ')');
  }
  getSheet(REQUESTS_TAB, REQUESTS_HEADERS).appendRow(line);

  notify('New Minimaru creator application: ' + name,
    name + ' <' + email + '>\n' + location + '\n' + link + '\n\nPicks: ' + summary.join(', ') + '\n\n' + about + '\n\n' + make);
  return { ok: true };
}

// A new "Requests" row with the shared columns filled in: Received, Type, Status, Email.
function blankRequest(type, email) {
  var line = [];
  for (var i = 0; i < REQUESTS_HEADERS.length; i++) line.push('');
  line[0] = new Date();
  line[1] = type;
  line[2] = 'New';
  line[3] = clean(email, 120);
  return line;
}

// The row is already saved when this runs, so a mail problem must never turn into an error for the visitor.
function notify(subject, body) {
  if (!NOTIFY_EMAIL) return;
  try { MailApp.sendEmail(NOTIFY_EMAIL, subject, body); } catch (ignore) {}
}

// Opening the web app URL in a browser shows this, so you can check it is live.
function doGet() {
  return json({ ok: true, service: 'minimaru-sheet' });
}

function getSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    // Keep what people typed exactly as typed: without this, Sheets turns an order number
    // like 0012345 into 12345 and an answer like 12-25 into a date. Date columns are left alone.
    try {
      headers.forEach(function (h, i) {
        if (h !== 'Received' && h !== 'Signed up') {
          sheet.getRange(1, i + 1, sheet.getMaxRows(), 1).setNumberFormat('@');
        }
      });
    } catch (err) {}
  }
  return sheet;
}

// Is this email already in the tab? Capital letters do not matter.
function hasEmail(sheet, email) {
  var last = sheet.getLastRow();
  if (last < 2) return false;
  var want = plainEmail(email);
  var values = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (plainEmail(values[i][0]) === want) return true;
  }
  return false;
}

// For comparing only: lower case, and without the leading ' that clean() adds to stop formulas.
function plainEmail(value) {
  return String(value).trim().replace(/^'/, '').toLowerCase();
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

// Run this once from the editor (pick testWrite in the toolbar, press Run) to authorize the script and confirm it can
// write to the sheet. It should leave ONE row in "Emails" (test@example.com) and TWO rows in
// "Requests" (a creator application and a swap). Delete those three rows afterwards.
function testWrite() {
  var post = function (body) { return doPost({ postData: { contents: JSON.stringify(body) } }).getContent(); };
  Logger.log('signup: ' + post({ type: 'signup', email: 'test@example.com' }));
  Logger.log('application: ' + post({
    name: 'Test Person', email: 'test@example.com', location: 'Test City',
    about: 'Test answer one', make: 'Test answer two', link: 'https://example.com',
    picks: [{ name: 'Ramen Hoodie', size: 'L' }, { name: 'Pineabur Bucket Hat', size: 'One size' }]
  }));
  Logger.log('swap: ' + post({
    type: 'return', email: 'test@example.com', order: '1234567890', need: 'Size swap', details: 'Test: need an L instead of an M'
  }));
}
