# Workflow guide

| Workflow | When it runs | What it does |
| --- | --- | --- |
| [PR checks](restoration.yml) | Pull requests into `beta` or `main` | Builds the site and runs the checks the change needs. Its job reports as **Development readiness**, the check the org rules require on `beta` and `main`. Has no Cloudflare access. |
| [Deploy](release.yml) | Pushes to `beta` or `main`, or by hand | Builds once, checks both packages, publishes the wiki and then the mods site ([docs/mods-site.md](../../docs/mods-site.md)), and checks the deployed addresses. |
| [Update ported mods](meitou-ports.yml) | Daily, or by hand | Copies the community port sheet and the approved port reports (docs/mod-requests.md "Port reports", variable `PORT_REPORTS_CSV`) into a pull request to `beta`, which merges itself when the checks pass. The live site gets the list with the next promotion to `main`. |
| [Exhaustive audits](audits.yml) | By hand | Compares every article with its frozen source. Publishes nothing. |

## One-time setup

In **Settings → Secrets and variables → Actions**:

- Secret `CLOUDFLARE_API_TOKEN`: a token made from Cloudflare's **Edit Cloudflare Workers** template, limited to this account and kenshiwiki.com.
- Variable `CLOUDFLARE_ACCOUNT_ID`: the account ID from the Cloudflare dashboard.

Until the secret exists, Deploy builds and checks the package but publishes nothing. The first `main` deployment connects kenshiwiki.com and www.kenshiwiki.com to the Worker.

Update ported mods opens its pull request as the organization's bot. It needs the organization secrets `MEITOU_BOT_APP_ID` and `MEITOU_BOT_KEY` shared with this repository, and the bot's app installed on it.

The contact form stays off until the variable `WIKI_CONTACT_ENABLED` is `true`. It also needs the variable `PUBLIC_TURNSTILE_SITE_KEY`, the secret `TURNSTILE_SECRET_KEY`, and admin@kenshiwiki.com verified in Cloudflare Email Routing.

## Undoing a bad release

In the Cloudflare dashboard, open the `kenshi-wiki` Worker, then **Deployments**, and roll back to the previous version. Then revert the change in Git, so the next deployment doesn't bring it back.
