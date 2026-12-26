# Contact forms: configuration and checks

Decisions behind the forms: [settled decisions](contact-forms-intent.md).

## Reader routes

- `/contact`: questions, corrections and proposed contributions.
- `/contact/copyright`: copyright, permission and removal concerns.
- `/contact/mod-request`: a Steam Workshop mod to cover on the mods site ([mod-requests.md](mod-requests.md)).
- All are utility pages with canonical URLs, title search and sitemap entries. Their prose is searchable; form controls and result messages are not.
- Footer Contact, copyright guidance and contribution guidance link to the forms. Direct email to `admin@kenshiwiki.com` and public GitHub corrections stay available, also with JavaScript or verification unavailable.

The editable prose is in `src/content/site/contact.md`, `contact-copyright.md` and `contact-mod-request.md`. The routes share `ContactForm.astro` and the utility frame.

## Setup

Cloudflare (dashboard, kenshiwiki.com):

- **Email Routing**: `admin@kenshiwiki.com` forwards to the maintainer's inbox. The forwarding destination never goes into the repo, reports or issues.
- **Email sending**: the Worker sends from `forms@kenshiwiki.com` through the `CONTACT_MAIL` binding, fixed to `admin@kenshiwiki.com` (`src/contact/policy.mjs`). Cloudflare's free plan sends only to verified destination addresses.
- **Turnstile**: a Managed widget for the hostname `kenshiwiki.com`.

GitHub (**Settings → Secrets and variables → Actions**):

| Name | Kind | Value |
| --- | --- | --- |
| `WIKI_CONTACT_ENABLED` | variable | `true` turns the form on; anything else leaves it off |
| `PUBLIC_TURNSTILE_SITE_KEY` | variable | the widget's site key (public) |
| `TURNSTILE_SECRET_KEY` | secret | the widget's secret key |

Deploy reads these for both `beta` and `main`. The handler accepts only `https://kenshiwiki.com` as origin and Turnstile hostname, so the beta site packages the form but refuses submissions. Only the upload step receives the secret: `scripts/contact/upload-secret.mjs` passes it to the upload in a temporary file outside the artifacts, deletes the file afterwards, and `scripts/release/deploy.mjs` redacts it from logs. The package declares the binding, never the value.

To turn the form off, set `WIKI_CONTACT_ENABLED` to `false` and rerun Deploy. The disabled Worker answers `/api/contact` with 503 and points to the email address.

## Runtime and privacy

Astro stays static. Cloudflare runs the Worker first only for `/api/contact` and serves every file and redirect without it. A request that names no file reaches the Worker too: it answers with the new address of an article that [shares a page](merged-pages.md) or with the 404 page.

- The handler accepts same-origin JSON POSTs, rejects unknown fields and uploads, and caps a request at 64 KiB. Field limits: reply email 254 characters, preferred credit 100, affected references 4,000, explanation 10,000, verification token 2,048. The copyright form requires affected references; the mod request form requires a Workshop link, and its reply email is optional.
- Turnstile Siteverify must succeed with the configured hostname and the form's action (`wiki_contact`, `wiki_copyright` or `wiki_mod_request`). A honeypot adds basic protection. A well-formed submission then passes the Worker's rate limiter (`CONTACT_LIMIT`, a Workers rate limiting binding): at most 3 a minute from one address (`CF-Connecting-IP`), counted per Cloudflare location, so it is a rough cap. More get 429 before Turnstile is asked or any email is sent. A Cloudflare rate limiting rule on `/api/contact` (Security → WAF; the free plan counts over 10 seconds) can stop bursts before they reach the Worker. There is no exactly-once guarantee. A name may not contain line breaks or invisible format characters, and text from Steam is put on one line without them.
- Recipient and sender are fixed; the submitter's validated address is only the Reply-To. Messages are plain text, with no acknowledgment email.
- The handler returns 202 once Cloudflare accepts the message for delivery. That does not prove arrival or a reply. If acceptance can't be confirmed, the page says the message may have been sent; nothing is retried automatically.
- The browser makes an opaque reference (a UUID) so it can show one even if the response is lost. It is a correspondence reference, not an idempotency key.
- Nothing is stored: no submission copy, draft or issue. Logs hold only the reference, outcome and a fixed error code. When a send fails, Cloudflare's own error code (such as `E_SENDER_NOT_VERIFIED`) is logged and shown on the page; the error's text never is.

## Local preview

After building:

```powershell
npm run preview:contact -- --host 127.0.0.1 --port 4396
```

The banner says **No email is sent.** A scenario control exercises acceptance, failed or unavailable verification and uncertain delivery through the real handler; only verification and delivery are simulated. The harness runs on loopback only and never enters the deployable bundle. A normal `npm run preview` leaves the form off.

## Checks

`tests/contact.test.mjs` covers the handler, privacy, limits, hostile input, origins, fixed recipients, verification and package guards. `tests/contact.spec.mjs` uses the local harness for both palettes and viewports, errors, focus, retries, duplicate clicks, no-JavaScript fallbacks, search scope and routing. `scripts/release/audit-package.mjs` checks that a package's contact settings match `WIKI_CONTACT_ENABLED`.

After the form is first enabled on kenshiwiki.com, send one message through each form and confirm it arrives.

References: [send bindings](https://developers.cloudflare.com/email-service/configuration/send-bindings/), [Workers email API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/), [Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
