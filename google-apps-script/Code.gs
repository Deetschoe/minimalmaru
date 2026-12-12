/**
 * @OnlyCurrentDoc
 * (The line above limits this script to the one sheet it lives in. It cannot touch your other files.)
 *
 * Minimaru website -> one Google Sheet with three tabs.
 *
 *   "Sign-ups"       Drop sign-ups from the home page (the pop-up and the sign-up block).
 *                    One row per email address. This is the list that gets the drop discount code.
 *
 *   "Creator forms"  Creator program applications. Every application is a new row.
 *
 *   "Returns"        Swap and return requests from the support page. Every request is a new row.
 *
 * Someone who only applied or asked for a swap has NOT asked for marketing emails,
 * so they are never added to "Sign-ups".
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

// Tab names. All three tabs are created automatically if missing.
var SIGNUPS_TAB = 'Sign-ups';
var CREATORS_TAB = 'Creator forms';
var RETURNS_TAB = 'Returns';

// Where the short "new request" note goes: one for every swap / return request and every
// creator application. Hitting reply on a note answers the customer directly.
// Set to '' to turn notes off. Email sign-ups never send a note.
var NOTIFY_EMAIL = 'minimaruclothing@gmail.com';

var MIN_PICKS = 1;
var MAX_PICKS = 4;

var SIGNUPS_HEADERS = ['Email', 'Signed up'];
var CREATORS_HEADERS = [
  'Received', 'Status', 'Name', 'Email', 'Based in', 'What are you into?', 'Videos they would make', 'Link', 'Will post 3 videos',
  'Pick 1', 'Size 1', 'Pick 2', 'Size 2', 'Pick 3', 'Size 3', 'Pick 4', 'Size 4',
  'Notes'
];
var RETURNS_HEADERS = [
  'Received', 'Status', 'Email', 'Order number', 'Purchase date', 'What they need',
  'What went wrong', 'Send replacement to', 'Can drop it off once they have the label?', 'Notes'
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
  var sheet = getSheet(SIGNUPS_TAB, SIGNUPS_HEADERS);
  if (!hasEmail(sheet, email)) sheet.appendRow([clean(email, 120), new Date()]);
  return { ok: true };
}

// Support page: "Start a swap or return".
function saveReturn(email, data) {
  var order = clean(data.order, 40);
  var purchased = clean(data.purchased, 40);
  var need = NEEDS.indexOf(data.need) !== -1 ? data.need : 'Size swap';
  var dropoff = clean(data.dropoff, 40);
  var details = clean(data.details, 800);
  // A plain return is a refund, so there is nothing to send back out.
  var shipto = '';
  if (need !== 'Return') {
    var address = clean(data.address, 300);
    shipto = data.shipto === 'A new address' && address ? 'New address: ' + address : 'Same address as the order';
  }
  if (!order) return { ok: false, error: 'Missing order number' };

  getSheet(RETURNS_TAB, RETURNS_HEADERS).appendRow(
    [new Date(), 'New', clean(email, 120), order, purchased, need, details, shipto, dropoff, '']);

  notify(need + ': order ' + order,
    'Request: ' + need + '\nOrder number: ' + order + '\nPurchase date: ' + purchased +
    '\nWhat went wrong: ' + details + (shipto ? '\nSend the replacement to: ' + shipto : '') +
    '\nCan drop it off once they have the label: ' + dropoff + '\nCustomer email: ' + email +
    '\n\nReply to this email to answer them. The request is also in the Returns tab of the sheet.', email);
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
  if (data.videos !== 'Yes') return { ok: false, error: 'Must agree to post 3 videos' };
  if (picks.length < MIN_PICKS) return { ok: false, error: 'Pick at least ' + MIN_PICKS + ' design' + (MIN_PICKS === 1 ? '' : 's') };

  var line = [new Date(), 'New', name, clean(email, 120), location, about, make, link, 'Yes'];
  var summary = [];
  for (var i = 0; i < MAX_PICKS; i++) {
    var p = picks[i] || {};
    line.push(clean(p.name, 80), clean(p.size, 12));
    if (picks[i]) summary.push(clean(p.name, 80) + ' (' + clean(p.size, 12) + ')');
  }
  line.push('');
  getSheet(CREATORS_TAB, CREATORS_HEADERS).appendRow(line);

  notify('New Minimaru creator application: ' + name,
    name + ' <' + email + '>\n' + location + '\n' + link + '\n\nPicks: ' + summary.join(', ') + '\nAgreed to post 3 videos (25 to 30 s) wearing them.\n\nInto: ' + about + '\n\nVideos they would make: ' + make, email);
  return { ok: true };
}

// The row is already saved when this runs, so a mail problem must never turn into an error for the visitor.
// replyTo is the customer, so answering the note answers them.
function notify(subject, body, replyTo) {
  if (!NOTIFY_EMAIL) return;
  try { MailApp.sendEmail({ to: NOTIFY_EMAIL, subject: subject, body: body, replyTo: replyTo, name: 'Minimaru site' }); } catch (ignore) {}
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
// write to the sheet. It should leave ONE row in each tab: "Sign-ups" (test@example.com),
// "Creator forms" (Test Person) and "Returns" (order 1234567890). Delete those three rows afterwards.
function testWrite() {
  var post = function (body) { return doPost({ postData: { contents: JSON.stringify(body) } }).getContent(); };
  Logger.log('signup: ' + post({ type: 'signup', email: 'test@example.com' }));
  Logger.log('application: ' + post({
    name: 'Test Person', email: 'test@example.com', location: 'Test City',
    about: 'Test answer one', make: 'Test answer two', link: 'https://example.com',
    videos: 'Yes',
    picks: [{ name: 'Ramen Hoodie', size: 'L' }, { name: 'Pineabur Bucket Hat', size: 'One size' }]
  }));
  Logger.log('swap: ' + post({
    type: 'return', email: 'test@example.com', order: '1234567890', purchased: 'Dec 2',
    need: 'Size swap', details: 'Test: too small, need an L instead of an M', shipto: 'Same address as my order', dropoff: 'Yes'
  }));
}
