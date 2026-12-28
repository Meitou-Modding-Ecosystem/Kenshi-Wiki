# Mod requests

Readers ask for a Steam Workshop mod at `/contact/mod-request`. The wiki takes no mod files from anyone: a request is a Workshop link, and the mod's
data is read from the copy Steam serves (docs/fcs-viewer.md "Mods"), only after the owner approves it.

## The form

- It is the contact form's third kind (`mod` in `src/contact/policy.mjs`): Turnstile, a fixed recipient, nothing stored on the site.
- **Fields:**
  - the Workshop link (required, a `steamcommunity.com/sharedfiles/filedetails/?id=` address);
  - what is wanted: data in the viewer, a wiki page, a Meitou port, or any of these; or a report of a finished Meitou port (below);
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
   Allow it to read Gmail, send email as you and edit the sheet (an unverified script of your own: **Advanced**, then **Go to …**).

After pasting a newer copy of the file over the old one, run `setUp` again whenever the new copy asks for a permission the old one didn't
(the confirm links added sending email).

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
- Reply addresses stay in the emails and never go into the sheet; a requester appears there only as a code (below).
- A confirmation email counts only with the same checks, and only its two fixed lines are read.

The community port sheet the Meitou page reads (`meitou-ports.yml`) isn't the owner's, so requests never write to it; only an approved port report
tries to (below).

## Counting people

Each mod's **Demand** row counts its requests and the people who confirmed one, each person once however often they ask.

- A request with a reply address carries two more fixed lines: `Requester code`, an HMAC of the lower-cased address (the same address always
  gives the same code; the code gives nothing back), and `Confirm link`, `https://kenshiwiki.com/api/confirm?m=<id>&w=<code>&u=<day>&s=<signature>`,
  signed for 14 days. The key is derived from `TURNSTILE_SECRET_KEY` under a label of its own (`confirmKey` in `src/worker/contact.mjs`), so
  there is no second secret; changing the Turnstile secret changes every code and voids open links.
- The sheet mails the link from its own Google account, because the site's mail binding can only write to verified addresses: at most one
  email a day to an address (by its code), and none once the account's daily mail quota is used.
- Opening the link shows a **Confirm** button; only pressing it (a POST from that page) confirms, so a mail scanner opening links counts for
  nothing. Confirming emails admin@ `[mod-confirm] <id> — <code>`, and the sheet marks that requester's rows for the mod **Confirmed**.
- A request with no address, or one never confirmed, still counts in **Requests**.

## Acting on a request

- **Viewer data and pages:** run `Add-WikiMod` on the PC with the game, which downloads the item with anonymous SteamCMD, exports it and opens a pull
  request into `beta`. Then set the row to Done.
- **Meitou port:** the request form is where readers ask for an RE_Kenshi mod to be ported (the Meitou page and the MeitouClient pages send them here, not to the community port sheet). Pass wanted ports on to the people who make them; scripts/meitou/ports.mjs still reads the port sheet for the Ported mods list.

## Port reports

A modder who made a Meitou port reports it with the form's **Report a Meitou port I made** topic (`ported`, linked as
`/contact/mod-request?topic=ported`):

- **Fields:** the port's Workshop link (required), the original mod's link (optional: a Workshop item, `www.nexusmods.com/kenshi/mods/<n>` or a
  GitHub repository), the name to credit (optional) and a note. Both Workshop items are checked on Steam as the report is sent, and the email
  adds `Original link` and `Original title` lines. A report is not counted and gets no confirm link.
- **Sheet:** `Code.gs` files it on the **Port reports** tab with Decision **To decide**. Set it to **Approved** (edit the credit first if it
  needs it). Every 15 minutes the script then:
  - tries to add it to the community port sheet's `Remaining` tab (`PORT_SHEET` in `Code.gs`; empty it to stop): marks the original's row
    Ported and fills its empty port link and credit, or adds a row. The **Port sheet** column says what happened, or why nothing was written
    (edit access removed, headings changed, sheet gone); a "Not written" row is tried again each run. Anyone with the link can edit that
    sheet, so no access needs granting; `setUp` must be run again once after this change so the script may open other sheets;
  - rewrites the **Approved ports** tab: each approved port's Workshop ID, original link and credit, nothing else.
- **Wiki:** the Approved ports tab is published to the web as CSV (**File → Share → Publish to web**, that tab only, **Comma-separated
  values**), and its link is `reportsUrl` in `scripts/meitou/reported.mjs` (the repository variable `PORT_REPORTS_CSV` overrides it). The
  daily **Update ported mods** job (`scripts/meitou/reported.mjs`) reads it, asks Steam for each port (gone or not Kenshi's: left out; Steam unreachable: last entry
  kept), names it after the original's Workshop title or else the port's, credits the report's name or else the port's Steam author, and writes
  `src/data/meitou-reported-ports.json`. The Meitou page merges it into the sheet's list (`mergePorts`): a report completes the row that
  already has its port or original, otherwise it is added. To list an approval at once, run the job from **Actions**.
- The two sources are read in separate steps: if the community sheet is taken down or its layout changes, the reported ports still update,
  and the run is marked failed so it is noticed.
