# Mod requests

Readers ask for a Steam Workshop mod at `/contact/mod-request`. The wiki takes no mod files from anyone: a request is a Workshop link, and the mod's
data is read from the copy Steam serves (docs/fcs-viewer.md "Mods"), only after the owner approves it.

## The form

- It is the contact form's third kind (`mod` in `src/contact/policy.mjs`): Turnstile, a fixed recipient, nothing stored on the site.
- **Fields:**
  - the Workshop link (required, a `steamcommunity.com/sharedfiles/filedetails/?id=` address);
  - what is wanted: data in the viewer, a wiki page, a Meitou port, or any of these;
  - an optional note;
  - an optional reply email and name.
- After Turnstile passes, the Worker asks Steam's public `GetPublishedFileDetails` (no key) about the item. It refuses an item Steam doesn't
  know or one that isn't Kenshi's (app 233860), and adds the title, author, last update, size and tags to the email. If Steam doesn't answer,
  the request is still sent, marked unchecked.
- The email's subject is `[mod-request] <id> — <title> — <reference>` (the reference keeps each request in a Gmail thread of its own), and its body has fixed `Key: value` lines (`modEmail` in `src/worker/contact.mjs`). The sheet reads only these fixed lines, so a note cannot change them, and keeps text that starts like a formula as text.

## The request sheet

`tools/mod-requests/Code.gs` is a Google Apps Script for a sheet of the owner's. To install it:

1. Make a new Google Sheet.
2. Open **Extensions → Apps Script** and paste the file in.
3. Save, choose `setUp` in the editor's function menu and click **Run**. No deployment is needed: `setUp` adds the 15-minute trigger.
   Allow it to read Gmail and edit the sheet (an unverified script of your own: **Advanced**, then **Go to …**).

Use the Google account whose Gmail receives admin@kenshiwiki.com (Cloudflare Email Routing). The script's Gmail permission covers that whole
mailbox, so an account used only for the wiki keeps it to wiki mail. If a first request lands in Spam it isn't filed: a Gmail filter on
`from:forms@kenshiwiki.com subject:"[mod-request]"` with **Never send it to Spam** prevents that.

From then on, every 15 minutes it files new request emails as rows and labels them `Kenshi Wiki/Mod request filed`. Each row has a status for
**Viewer data**, **Wiki page** and **Meitou port**: To decide, Approved, Done or Declined.

What it trusts:

- Only an email Gmail found really came from the form: sent as forms@kenshiwiki.com and passing DMARC for kenshiwiki.com (whose policy is
  reject), as Gmail's own Authentication-Results line says. A forged sender, or a reply in the same thread, is skipped.
- A row's fields come only from the email's fixed lines, the first copy of each, so neither a note nor text from Steam can change them. Its
  text is kept as text, never run as a formula, and the whole note is kept.
- Reply addresses stay in the emails and never go into the sheet.

The community port sheet the Meitou page reads isn't the owner's, so requests never write to it. The community port sheet the Meitou page reads (`meitou-ports.yml`) isn't the owner's, so requests never write to it.

## Acting on a request

- **Viewer data and pages:** run `Add-WikiMod` on the PC with the game, which downloads the item with anonymous SteamCMD, exports it and opens a pull
  request into `beta`. Then set the row to Done.
- **Meitou port:** ask for it where the community keeps its port list.
