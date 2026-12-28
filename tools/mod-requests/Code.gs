// Kenshi Wiki mod requests: files the request emails into this spreadsheet (docs/mod-requests.md).
// Install: Extensions → Apps Script in a new Google Sheet, paste this file, run setUp once and allow it to read your Gmail and edit the sheet.
// It keeps no reply addresses: those stay in the emails, so you can answer from Gmail. A requester who gave one is sent a confirm link from this
// sheet's Google account (at most one a day per address), and the Demand tab counts each confirmed person once per mod.
// Port reports (modders saying they made a Meitou port) go to the Port reports tab. Set one's Decision to Approved: the script then tries to
// add it to the community port sheet, and lists it on the Approved ports tab, which the wiki reads once it is published (docs/mod-requests.md).

const SHEET = 'Requests';
const DEMAND = 'Demand';
const LABEL = 'Kenshi Wiki/Mod request filed';
const CONFIRM_LABEL = 'Kenshi Wiki/Mod request confirmed';
// New columns go at the end, so a sheet made by an older copy of this script keeps its rows in place.
const HEADINGS = ['Received', 'Reference', 'Workshop ID', 'Title', 'Workshop link', 'Author Steam ID', 'Last updated', 'Size (MB)', 'Wanted',
  'Note', 'Viewer data', 'Wiki page', 'Meitou port', 'Your notes', 'Requester code', 'Confirmed'];
const DEMAND_HEADINGS = ['Workshop ID', 'Title', 'People confirmed', 'Requests', 'Last request'];
const ACTIONS = ['To decide', 'Approved', 'Done', 'Declined'];
const FIELDS = ['Reference', 'Workshop ID', 'Title', 'Workshop link', 'Author Steam ID', 'Last updated', 'Size (MB)', 'Wanted', 'Original link',
  'Original title'];
const PORTS = 'Port reports';
const APPROVED = 'Approved ports';
/** The form's topic for a port report, as its email's Wanted line names it (src/contact/policy.mjs). */
const PORT_REPORT = 'Report a Meitou port I made';
const PORT_HEADINGS = ['Received', 'Reference', 'Port Workshop ID', 'Port title', 'Port link', 'Original title', 'Original link', 'Ported by',
  'Note', 'Decision', 'Port sheet', 'Your notes'];
/** What the wiki reads (scripts/meitou/reported.mjs): the port, the mod it ports and the credit, nothing else of the report. */
const APPROVED_HEADINGS = ['Port Workshop ID', 'Original link', 'Ported by'];
const DECISIONS = ['To decide', 'Approved', 'Declined'];
/**
 * The community port sheet the wiki also reads (scripts/meitou/ports.mjs). It isn't the owner's: an approved port is added only where this
 * Google account may edit it, and the result is noted on its row. Empty it to stop trying.
 */
const PORT_SHEET = '1h6HXRgT1MbioPtgj3enuXIdevj2JWaRU8qSz-99Haoo';
const PORT_SHEET_TAB = 'Remaining';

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
  listApprovedPorts();
}

/** Adds one row per new request email and labels its thread, so no email is filed twice. */
function fileNewRequests() {
  const sheet = requestSheet(), label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(ACTIONS, true).setAllowInvalid(false).build();
  const ports = portSheet();
  const known = new Set([sheet, ports].flatMap(tab => tab.getLastRow() > 1 ? tab.getRange(2, 2, tab.getLastRow() - 1, 1).getValues().map(row => row[0]) : []));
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
      known.add(request['Reference']);
      if (request['Wanted'] === PORT_REPORT) { filePortReport(message, request, message.getPlainBody()); continue; }
      const wanted = request['Wanted'];
      const asks = name => wanted === 'Any of these' || wanted === name ? 'To decide' : '';
      const confirm = confirmation(message.getPlainBody());
      sheet.appendRow([message.getDate(), ...[...FIELDS.slice(0, 7).map(key => request[key] || ''), wanted, request.note].map(asText),
        asks('Show its data in the data viewer'), asks('Write a wiki page about it'), asks('Request a Meitou port'), '',
        confirm ? confirm.code : '', '']);
      sheet.getRange(sheet.getLastRow(), HEADINGS.indexOf('Viewer data') + 1, 1, 3).setDataValidation(rule);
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
  if (end > note + 1 && /^This is an unreviewed (request|port report)\./.test(lines[end - 1])) end--;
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

// Port reports: a modder says they made a Meitou port. Nothing is listed until the owner sets the Decision to Approved.

/** Files one port report as a row of the Port reports tab. Its credit is the form's name line, which the wiki shows once approved. */
function filePortReport(message, request, body) {
  const sheet = portSheet(), rule = SpreadsheetApp.newDataValidation().requireValueInList(DECISIONS, true).setAllowInvalid(false).build();
  sheet.appendRow([message.getDate(), ...[request['Reference'], request['Workshop ID'], request['Title'], request['Workshop link'],
    given(request['Original title']), given(request['Original link']), credit(body), request.note].map(asText), 'To decide', '', '']);
  sheet.getRange(sheet.getLastRow(), PORT_HEADINGS.indexOf('Decision') + 1).setDataValidation(rule);
}

/** A field's value, or empty for the form's "(unknown)" and "(none given)". */
function given(value) {
  return /^\((unknown|none given|none|not supplied)\)$/.test(value || '') ? '' : value || '';
}

/** The credit a port report gives, from its fixed "Name / preferred credit" line. */
function credit(body) {
  const lines = body.split(/\r?\n/), note = lines.indexOf('Note:');
  const line = (note < 0 ? lines : lines.slice(0, note)).find(text => text.startsWith('Name / preferred credit: '));
  return line ? given(line.slice('Name / preferred credit: '.length).trim()) : '';
}

/**
 * Every 15 minutes: tries to add each approved port to the community port sheet (once it worked, never again) and rewrites the Approved
 * ports tab the wiki reads.
 */
function listApprovedPorts() {
  const sheet = portSheet();
  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, PORT_HEADINGS.length).getValues() : [];
  const decision = PORT_HEADINGS.indexOf('Decision'), result = PORT_HEADINGS.indexOf('Port sheet');
  rows.forEach((row, i) => {
    if (row[decision] !== 'Approved' || /^(Added|Updated|Already)/.test(String(row[result])) || !PORT_SHEET) return;
    sheet.getRange(i + 2, result + 1).setValue(addToPortSheet(portReport(row)));
  });
  const book = SpreadsheetApp.getActiveSpreadsheet(), approved = book.getSheetByName(APPROVED) || book.insertSheet(APPROVED);
  const lines = [APPROVED_HEADINGS, ...approvedRows(rows)];
  approved.clearContents();
  approved.getRange(1, 1, lines.length, APPROVED_HEADINGS.length).setValues(lines);
  approved.setFrozenRows(1);
}

/** A Port reports row as the fields the port sheet and the wiki use. */
function portReport(row) {
  const at = name => String(row[PORT_HEADINGS.indexOf(name)] || '');
  return {id: at('Port Workshop ID'), title: at('Port title'), link: at('Port link'), originalTitle: at('Original title'),
    original: at('Original link'), by: at('Ported by')};
}

/** The Approved ports tab's rows: each approved port once, with its original's link and its credit. */
function approvedRows(rows) {
  const decision = PORT_HEADINGS.indexOf('Decision'), seen = new Set(), out = [];
  for (const row of rows) {
    const report = portReport(row);
    if (row[decision] !== 'Approved' || !/^\d{4,12}$/.test(report.id) || seen.has(report.id)) continue;
    seen.add(report.id);
    out.push([report.id, asText(report.original), asText(report.by)]);
  }
  return out;
}

/** Adds an approved port to the community port sheet and says what happened. It never throws: the sheet may be gone, locked or changed. */
function addToPortSheet(report) {
  try {
    const tab = SpreadsheetApp.openById(PORT_SHEET).getSheetByName(PORT_SHEET_TAB);
    if (!tab) return 'Not written: the sheet has no ' + PORT_SHEET_TAB + ' tab';
    const values = tab.getDataRange().getValues(), edit = portSheetEdit(values, report);
    if (edit.cells) for (const [column, value] of edit.cells) tab.getRange(edit.row + 1, column + 1).setValue(value);
    return edit.result;
  } catch (error) {
    return 'Not written: ' + String(error && error.message || error).slice(0, 200);
  }
}

/**
 * What to change in the port sheet's values for an approved port: nothing when the port is listed already, the original mod's row when it
 * is listed (set to Ported, with the port's link and credit where they are empty), else a new row. Columns are found by heading, as the wiki
 * reads them: the name left of Status and the original's link right of it.
 */
function portSheetEdit(values, report) {
  const header = (values[0] || []).map(cell => String(cell).trim()), status = header.indexOf('Status');
  const port = header.indexOf('Port Link'), by = header.indexOf('Ported By');
  if (status < 1 || port < 0 || by < 0) return {result: 'Not written: the sheet\'s headings changed'};
  const mentions = (cell, link) => {
    const id = (link.match(/[?&]id=(\d{4,12})\b/) || [])[1];
    return id ? new RegExp('[?&]id=' + id + '(?!\\d)').test(String(cell)) : !!link && String(cell).includes(link);
  };
  const listed = values.findIndex((row, i) => i > 0 && mentions(row[port], report.link));
  if (listed > 0) return {result: 'Already listed, row ' + (listed + 1)};
  const original = report.original ? values.findIndex((row, i) => i > 0 && mentions(row[status + 1], report.original)) : -1;
  if (original > 0) {
    const row = values[original], cells = [[status, 'Ported']];
    if (!String(row[port]).trim()) cells.push([port, report.link]);
    if (!String(row[by]).trim() && report.by) cells.push([by, asText(report.by)]);
    return {row: original, cells, result: 'Updated row ' + (original + 1)};
  }
  const cells = [[status - 1, asText(report.originalTitle || report.title)], [status, 'Ported'], [port, report.link]];
  if (report.original) cells.push([status + 1, report.original]);
  if (report.by) cells.push([by, asText(report.by)]);
  const last = values.reduce((end, row, i) => row.some(cell => String(cell).trim()) ? i : end, 0);
  return {row: last + 1, cells, result: 'Added row ' + (last + 2)};
}

function portSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(PORTS);
  if (!sheet) {
    sheet = book.insertSheet(PORTS);
    sheet.appendRow(PORT_HEADINGS);
    sheet.setFrozenRows(1);
  }
  return sheet;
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
if (typeof module !== 'undefined') module.exports = {parse, asText, searchLabel, fromTheForm, confirmation, confirmText, parseConfirmed, demandRows, credit, given, portReport,
  approvedRows, portSheetEdit, FIELDS, HEADINGS, PORT_HEADINGS, PORT_REPORT};
