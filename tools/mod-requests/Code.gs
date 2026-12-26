// Kenshi Wiki mod requests: files the request emails into this spreadsheet (docs/mod-requests.md).
// Install: Extensions → Apps Script in a new Google Sheet, paste this file, run setUp once and allow it to read your Gmail and edit the sheet.
// It keeps no reply addresses: those stay in the emails, so you can answer from Gmail.

const SHEET = 'Requests';
const LABEL = 'Kenshi Wiki/Mod request filed';
const HEADINGS = ['Received', 'Reference', 'Workshop ID', 'Title', 'Workshop link', 'Author Steam ID', 'Last updated', 'Size (MB)', 'Wanted',
  'Note', 'Viewer data', 'Wiki page', 'Meitou port', 'Your notes'];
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

/** Adds one row per new request email and labels its thread, so no email is filed twice. */
function fileRequests() {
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
      sheet.appendRow([message.getDate(), ...[...FIELDS.slice(0, 7).map(key => request[key] || ''), wanted, request.note].map(asText),
        asks('Show its data in the data viewer'), asks('Write a wiki page about it'), asks('Request a Meitou port'), '']);
      sheet.getRange(sheet.getLastRow(), HEADINGS.indexOf('Viewer data') + 1, 1, 3).setDataValidation(rule);
      known.add(request['Reference']);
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
  return sheet;
}

// Exposed for the repository's tests, which run this file in Node.
if (typeof module !== 'undefined') module.exports = {parse, asText, searchLabel, fromTheForm, FIELDS, HEADINGS};
