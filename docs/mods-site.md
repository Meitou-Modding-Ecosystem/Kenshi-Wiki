# The mods site

mods.kenshiwiki.com has the mod pages (`/mods/<mod>`), the list of mods (its home page, built at `/mod-list`) and the data viewer with every
mod's data. kenshiwiki.com keeps the base game's viewer and its own `/mods` article about mods in general.

## How it is built

- One Astro build makes both. `scripts/package.mjs` splits a published build (`WIKI_RELEASE_TARGET` `staging` or `production`) with
  `scripts/mods-site.mjs`; a local build stays one site, which the tests use.
- The mods site's package is `.mods-site/.cloudflare/output`: its pages, `fcs-viewer.html`, all of `fcs-viewer/` (the base game's data, which
  mods are compared with, and each mod's), and the files any page needs (`_astro`, fonts, icons). Each site packs its own pictures.
- Both sites come from the same commit, so the mods site never reads the wiki's files and the two cannot drift apart.
- The wiki's package leaves out the mod pages, `fcs-viewer/mods/` and the pictures only mods use, and redirects `/mods/*` and `/mod-list` to the
  mods site. Its viewer opens a mod's entries (`?mod=`) on the mods site.
- The mods site's worker (`src/worker/mods.mjs`) runs only for addresses it has no file for, and sends them to the wiki: its pages link to
  articles, categories and search by plain paths. Its "Kenshi Wiki" home link is rewritten to the wiki.
- Wiki pages whose content moved to the mods site are listed in `movedToMods` (`src/lib/sites.mjs`): the community mods page
  (`/modding/meitou`) is now the mods site's home. A local build keeps the page, which the conversion checks read; the wiki's package drops it
  and its translations and redirects them there, and the sitemaps leave it out.
- A mod page's canonical address is on the mods site (`canonicalUrl` in `src/lib/sites.mjs`), and the wiki's sitemap leaves it out; the mods
  site writes its own `sitemap.xml`.

## Addresses

| Target | Wiki | Mods site |
| --- | --- | --- |
| `production` (`main`) | kenshiwiki.com | mods.kenshiwiki.com (Worker `kenshi-wiki-mods`) |
| `staging` (`beta`) | kenshi-wiki-beta.kenshiwiki.workers.dev | kenshi-wiki-mods-beta.kenshiwiki.workers.dev (noindex) |

Deploy (`.github/workflows/release.yml`) publishes the wiki, then the mods site (`release:deploy-mods`, `release:smoke-mods`). The first
production deployment creates the Worker and connects mods.kenshiwiki.com, which needs `CLOUDFLARE_API_TOKEN` to manage Workers on
kenshiwiki.com, as the wiki's own deployment does.

## Tests

A local build is one site, so every test runs against it. On a published build, the PR check's browser phase (`scripts/ci/check.mjs`) also
serves the mods site's package and passes its address as `WIKI_MODS_PREVIEW_URL`: `tests/mods.spec.mjs` runs there, and `tests/reader.spec.mjs`
expects the wiki to send each mod page there. The mods site's redirects are added after the wiki's, because Cloudflare stops applying the
external redirects that follow a splat rule.

## Adding a mod

Nothing here changes: register it as docs/fcs-viewer.md "Mods" says. Its page and data go to the mods site, and the list of mods is made from
`src/lib/fcs-mods.mjs`.
