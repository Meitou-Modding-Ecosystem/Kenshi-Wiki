// Kenshi Wiki mod requests: files the request emails into this spreadsheet (docs/mod-requests.md).
// Install: Extensions → Apps Script in a new Google Sheet, paste this file, run setUp once and allow it to read your Gmail and edit the sheet.
// It keeps no reply addresses: those stay in the emails, so you can answer from Gmail. A requester who gave one is sent a confirm link from this
// sheet's Google account (at most one a day per address), and the Demand tab counts each confirmed person once per mod.

const SHEET = 'Requests';
const DEMAND = 'Demand';
const LABEL = 'Kenshi Wiki/Mod request filed';
const CONFIRM_LABEL = 'Kenshi Wiki/Mod request confirmed';
// New columns go at the end, so a sheet made by an older copy of this script keeps its rows in place.
const HEADINGS = ['Received', 'Reference', 'Workshop ID', 'Title', 'Workshop link', 'Author Steam ID', 'Last updated', 'Size (MB)', 'Wanted',
  'Note', 'Viewer data', 'Wiki page', 'Meitou port', 'Your notes', 'Requester code', 'Confirmed'];
const DEMAND_HEADINGS = ['Workshop ID', 'Title', 'People confirmed', 'Requests', 'Last request'];
const ACTIONS = ['To decide', 'Approved', 'Done', 'Declined'];
const FIELDS = ['Reference', 'Workshop ID', 'Title', 'Workshop link', 'Author Steam ID', 'Last updated', 'Size (MB)', 'Wanted'];

/** Makes the sheet and its headings, and files new requests every 15 minutes. Run it once. */
function setUp() {
  const sheet = requestSheet();
  sheet.setFrozenRows(1);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'fileRequests').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('fileRequests').timeBased().everyMinutes(15).create();
  fileRequests();
}

/** Every 15 minutes: files new requests, sends their confirm links, files confirmations and counts the demand per mod. */
function fileRequests() {
  fileNewRequests();
  fileConfirmations();
  countDemand();
}

/** Adds one row per new request email and labels its thread, so no email is filed twice. */
function fileNewRequests() {
  const sheet = requestSheet(), label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(ACTIONS, true).setAllowInvalid(false).build();
  const known = new Set(sheet.getLastRow() > 1 ? sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues().map(row => row[0]) : []);
  // Gmail's search writes a label's spaces and slashes as hyphens.
  const threads = GmailApp.search('from:forms@kenshiwiki.com subject:"[mod-request]" -label:' + searchLabel(LABEL) + ' newer_than:30d', 0, 50);
  for (const thread of threads) {
    // Gmail threads requests for the same mod together, so each message is checked: only one that really came from the wiki's form is
    // filed, never a reply or a forged sender.
    for (const message of thread.getMessages()) {
      // Gmail's own check is the first Authentication-Results line; a sender can add others further down, so only that one is read.
      if (!fromTheForm(message.getFrom(), message.getHeader('Authentication-Results'))) continue;
      const request = parse(message.getPlainBody());
      if (!request || known.has(request['Reference'])) continue;
      const wanted = request['Wanted'];
      const asks = name => wanted === 'Any of these' || wanted === name ? 'To decide' : '';
      const confirm = confirmation(message.getPlainBody());
      sheet.appendRow([message.getDate(), ...[...FIELDS.slice(0, 7).map(key => request[key] || ''), wanted, request.note].map(asText),
        asks('Show its data in the data viewer'), asks('Write a wiki page about it'), asks('Request a Meitou port'), '',
        confirm ? confirm.code : '', '']);
      sheet.getRange(sheet.getLastRow(), HEADINGS.indexOf('Viewer data') + 1, 1, 3).setDataValidation(rule);
      known.add(request['Reference']);
      if (confirm) sendConfirmLink(confirm, request['Title'], request['Workshop ID']);
    }
    thread.addLabel(label);
  }
}

/**
 * The request's fields from its email: "Key: value" lines, then the note after "Note:", up to the email's fixed closing lines.
 * Null for any other email. Only the lines before "Note:" are read as fields, so a note can't change them.
 */
function parse(body) {
  const lines = body.split(/\r?\n/);
  if (lines[0].trim() !== 'Kenshi Wiki mod request') return null;
  const note = lines.indexOf('Note:'), out = {};
  for (const line of note < 0 ? lines : lines.slice(0, note)) {
    const match = line.match(/^([^:]+): (.*)$/);
    if (match && FIELDS.includes(match[1]) && !(match[1] in out)) out[match[1]] = match[2].trim();
  }
  let end = lines.length;
  const trim = () => { while (end > note + 1 && lines[end - 1].trim() === '') end--; };
  trim();
  if (end > note + 1 && lines[end - 1].startsWith('This is an unreviewed request.')) end--;
  trim();
  if (end > note + 1 && lines[end - 1].startsWith('Steam did not answer the lookup')) end--;
  trim();
  out.note = note < 0 ? '' : lines.slice(note + 1, end).join('\n').trim().replace(/^\(none\)$/, '');
  return /^\d{4,12}$/.test(out['Workshop ID'] || '') ? out : null;
}

/**
 * The requester's address, code and confirm link from a request email, or null when they gave no address or a line isn't what the form
 * writes. Read only from the lines before the note, and never written to the sheet but for the code.
 */
function confirmation(body) {
  const lines = body.split(/\r?\n/), note = lines.indexOf('Note:'), out = {};
  if (lines[0].trim() !== 'Kenshi Wiki mod request') return null;
  for (const line of note < 0 ? lines : lines.slice(0, note)) {
    const match = line.match(/^(Reply address|Requester code|Confirm link): (.*)$/);
    if (match && !(match[1] in out)) out[match[1]] = match[2].trim();
  }
  const address = out['Reply address'] || '', code = out['Requester code'] || '', link = out['Confirm link'] || '';
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(address) || !/^[0-9a-f]{32}$/.test(code)) return null;
  if (!/^https:\/\/kenshiwiki\.com\/api\/confirm\?m=\d{4,12}&w=[0-9a-f]{32}&u=\d{1,8}&s=[0-9a-f]{32}$/.test(link)) return null;
  return {address, code, link};
}

/** Mails one confirm link, unless this address (its code) already got one today or the account's daily mail is used up. */
function sendConfirmLink(confirm, title, id) {
  const store = PropertiesService.getScriptProperties(), today = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  // Yesterday's marks are no longer needed: the cap is per day.
  const marks = store.getProperties();
  for (const key of Object.keys(marks)) if (key.startsWith('mailed:') && marks[key] !== today) store.deleteProperty(key);
  if (store.getProperty('mailed:' + confirm.code) === today || MailApp.getRemainingDailyQuota() < 1) return;
  MailApp.sendEmail({to: confirm.address, name: 'Kenshi Wiki', subject: 'Confirm your Kenshi Wiki mod request', body: confirmText(title, id, confirm.link)});
  store.setProperty('mailed:' + confirm.code, today);
}

/** The confirm email's text. */
function confirmText(title, id, link) {
  return ['Someone, hopefully you, asked Kenshi Wiki to cover the Steam Workshop mod "' + title + '" (' + id + ').', '',
    'To count your request, open this link within 14 days and press Confirm:', link, '',
    'If you did not ask, ignore this email. You will get no other email about this request, and the wiki keeps no copy of your address.'].join('\n');
}

/** Marks requests whose requester confirmed, from the confirmation emails the wiki sends when someone presses Confirm. */
function fileConfirmations() {
  const sheet = requestSheet(), label = GmailApp.getUserLabelByName(CONFIRM_LABEL) || GmailApp.createLabel(CONFIRM_LABEL);
  const threads = GmailApp.search('from:forms@kenshiwiki.com subject:"[mod-confirm]" -label:' + searchLabel(CONFIRM_LABEL) + ' newer_than:30d', 0, 50);
  if (!threads.length) return;
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADINGS.length).getValues() : [];
  const id = HEADINGS.indexOf('Workshop ID'), code = HEADINGS.indexOf('Requester code'), done = HEADINGS.indexOf('Confirmed');
  for (const thread of threads) {
    for (const message of thread.getMessages()) {
      if (!fromTheForm(message.getFrom(), message.getHeader('Authentication-Results'))) continue;
      const confirmed = parseConfirmed(message.getPlainBody());
      if (!confirmed) continue;
      rows.forEach((row, i) => {
        if (String(row[id]) === confirmed.id && row[code] === confirmed.code) sheet.getRange(i + 2, done + 1).setValue('Yes');
      });
    }
    thread.addLabel(label);
  }
}

/** The mod and requester code of a confirmation email, or null for any other email. */
function parseConfirmed(body) {
  const lines = body.split(/\r?\n/).map(line => line.trim());
  if (lines[0] !== 'Kenshi Wiki mod request confirmed') return null;
  const id = (lines[1] || '').match(/^Workshop ID: (\d{4,12})$/), code = (lines[2] || '').match(/^Requester code: ([0-9a-f]{32})$/);
  return id && code ? {id: id[1], code: code[1]} : null;
}

/** One line per requested mod: how many people confirmed (each once, by code), how many requests came in, and the latest. */
function demandRows(rows) {
  const id = HEADINGS.indexOf('Workshop ID'), title = HEADINGS.indexOf('Title'), code = HEADINGS.indexOf('Requester code');
  const done = HEADINGS.indexOf('Confirmed'), mods = new Map();
  for (const row of rows) {
    const key = String(row[id]);
    if (!/^\d{4,12}$/.test(key)) continue;
    const mod = mods.get(key) || {title: row[title], people: new Set(), requests: 0, last: row[0]};
    mod.requests++;
    if (row[done] === 'Yes' && row[code]) mod.people.add(row[code]);
    if (row[0] > mod.last) mod.last = row[0];
    mods.set(key, mod);
  }
  return [...mods].map(([key, mod]) => [key, asText(String(mod.title)), mod.people.size, mod.requests, mod.last])
    .sort((a, b) => b[2] - a[2] || b[3] - a[3] || (a[0] < b[0] ? -1 : 1));
}

/** Rewrites the Demand tab from the request rows. */
function countDemand() {
  const sheet = requestSheet(), book = SpreadsheetApp.getActiveSpreadsheet();
  const demand = book.getSheetByName(DEMAND) || book.insertSheet(DEMAND);
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADINGS.length).getValues() : [];
  const lines = [DEMAND_HEADINGS, ...demandRows(rows)];
  demand.clearContents();
  demand.getRange(1, 1, lines.length, DEMAND_HEADINGS.length).setValues(lines);
  demand.setFrozenRows(1);
}

/** Keeps text as text: the sheet would run a value starting with =, +, - or @ as a formula. */
function asText(value) {
  return typeof value === 'string' && /^[=+\-@]/.test(value) ? "'" + value : value;
}

/**
 * Whether an email is the wiki form's own: sent as forms@kenshiwiki.com, and passing DMARC for kenshiwiki.com or signed by it (DKIM) as
 * Gmail found it. A From line alone can be forged.
 */
function fromTheForm(from, results) {
  const address = (String(from).match(/<([^>]+)>/) || [, String(from)])[1].trim().toLowerCase();
  const text = String(results);
  return address === 'forms@kenshiwiki.com' && (/\bdmarc=pass\b[^;]*\bheader\.from=kenshiwiki\.com(?![\w.-])/i.test(text) ||
    /\bdkim=pass\b[^;]*\bheader\.(d=|i=@)kenshiwiki\.com(?![\w.-])/i.test(text));
}

/** A label's name as Gmail's search writes it. */
function searchLabel(name) {
  return name.toLowerCase().replace(/[\s/]+/g, '-');
}

function requestSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET);
  if (!sheet) {
    sheet = book.insertSheet(SHEET);
    sheet.appendRow(HEADINGS);
  }
  // A sheet from an older copy of this script gets the newer columns' headings.
  if (sheet.getLastColumn() < HEADINGS.length) sheet.getRange(1, 1, 1, HEADINGS.length).setValues([HEADINGS]);
  return sheet;
}

// Exposed for the repository's tests, which run this file in Node.
if (typeof module !== 'undefined') module.exports = {parse, asText, searchLabel, fromTheForm, confirmation, confirmText, parseConfirmed, demandRows, FIELDS, HEADINGS};
