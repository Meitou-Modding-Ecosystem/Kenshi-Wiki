# Articles that share a page

Closely related short articles are sections of one page: every version of a town on the town's page, every technology on `/technology`. Each
article keeps its own Markdown file, its translations, its record of sources and its title in the search; only its page is shared. This also
saves files: an article of its own costs about six of the hosting's 20,000 ([file limit](translations.md#file-limit)).

`src/data/merged-pages.json` lists the pages:

```json
{"path":"/bad-teeth","groups":[
 {"heading":"World states","members":{
  "/bad-teeth/destroyed":"Destroyed",
  "/bad-teeth/shek-kingdom":["Shek Kingdom","state-shek-kingdom"]
 }}
]}
```

| Key | Meaning |
| --- | --- |
| `path` | The page, an article of its own. Its text comes first. |
| `groups` | The sections after it. A group has a `heading`, or an `article` (`{"/core-tech":"Core"}`) whose text opens it, or neither. |
| `members` | Old address and section heading. The section's address is the heading's words; give another as the second value when the page already has that one. |
| `layout` | `research`: the technologies' facts and levels become tables, with one table of all research (`src/lib/research-page.mjs`). `weapons`: the [Weapons page](weapons.md). |

## What happens to a merged article

- Its old address, and links to it anywhere in the wiki, lead to its section. English redirects are added to the packaged `_redirects` (Cloudflare
  takes 2,000); the worker answers the translated ones (`src/worker/pages.mjs`).
- Ids inside it get the section's address in front, so `/bad-teeth/destroyed#buildings` becomes `/bad-teeth#destroyed-buildings`.
- Title search, categories and translated titles name it as before. Full-text search lists the page's matching sections.
- Its sources, credit, history and open work are under "Sources of the articles on this page"; "Edit this section" opens its own file.
- Its translations stay in `src/translations/<code>/pages/<old path>.json`. A new heading needs a translation in each language's `interface.json`.

## Adding one

1. Add the articles to `merged-pages.json`. Leave the Markdown and translation files where they are.
2. Run `npm run build` and `npm run preview`; `reports/translations/report.json` lists headings without a translation.
3. Tests that open an old address need the section's.
