# Translations

The wiki is written in English. `scripts/translations/build.mjs` runs after `astro build` and writes a translated copy of every page
that has a translation file: `dist/catun.html` + `src/translations/ru/pages/catun.json` -> `dist/ru/catun.html`. Everything that is not
text (tables, pictures, links, ids) comes from the English page, so a correction to a fact or a number is made once, in English.

| File in `src/translations/<code>/` | What it holds |
| --- | --- |
| `pages/<path>.json` | The page's own text: `{"English text": "translation"}`. An empty `{}` is enough when the shared files cover the page. |
| `interface.json` | `text`: menus, titles and labels many pages share. `patterns`: `"(.+) table"` -> `"Таблица: $1"`. `scripts`: what scripts show. |
| `names.json` | The game's own translations, made by `scripts/translations/names.mjs` from an installed Kenshi. Not edited by hand. Kenshi has no Ukrainian, so `uk/names.json` is translated by hand from the same English names. |

- Languages are listed in `src/lib/languages.mjs`. A language appears in the header's menu once it has `pages/index.json`.
- `marks` in that file gives a language's own punctuation for lists the build joins itself (Chinese `、` and `：`).
- `stops` gives its form of a full stop, comma or colon that follows a translated text, so a translation leaves out a mark its source does not have.
- A text is one paragraph, heading, table cell or label. Links and bold text are numbered: `<1>Beak Things</1> are fast.` A translation
  may move the numbered marks but must keep all of them; the build stops on one that does not. `{#}` stands for any number.
- A text is looked up in the page's file, then `interface.json`, then `names.json`, then the patterns. The first one found is used.
- When the English text changes, its translation no longer matches and the page shows the new English text until it is translated again.
  `reports/translations/report.json` lists every text still in English.
- Links go to the translated page where there is one, otherwise to the English page.
- Each language has its own search index (`/ru/search`), title list and sitemap (`sitemap-ru.xml`).
- Pages say they are machine translated and link to the English page. Corrections are edits to the page's JSON file.

## Translating pages

```
npx astro build
node scripts/translations/work.mjs list ru /catun /hub > texts.txt
node scripts/translations/work.mjs save ru answers.txt
node scripts/translations/work.mjs status ru
```

`answers.txt` repeats the `== /catun` lines of the list, with `number|translation` lines under them (`=` keeps the English text).
`work.mjs shared ru 3` and `work.mjs titles ru` list texts for `interface.json`.

## File limit

Cloudflare's free plan allows 20,000 files a site; `scripts/package.mjs` prints the count and fails above it. Each language, English included, has its search
entries bundled into at most 200 files (`scripts/search.mjs`). A complete translation is about 2,650 files: a page each, its categories and its
search. English and the shared files are about 4,700, with the data viewer's pictures in packs ([data viewer](fcs-viewer.md#what-loads)), so
five languages besides English fit with room to spare.
