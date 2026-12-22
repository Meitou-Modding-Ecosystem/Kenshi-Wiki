# Meitou settings page

`/meitouclient/settings` lists every row of MeitouClient's settings window. Its text is `src/content/site/meitouclient/settings.md`; each
`<div data-meitou-settings="Audio"></div>` in it becomes that page's table (`src/lib/meitou-settings.mjs`) from `src/data/meitou-settings.json`.

## Updating it for a new Meitou version

This needs the .NET SDK MeitouClient uses and a MeitouClient checkout at that version, but no Kenshi install.

```
dotnet build scripts/settings-export -c Release -p:MeitouEngine=<MeitouClient> -o <build>
<build>/meitou-tools v0.43.3 src/data/meitou-settings.json
```

Then change the version named in the page's text; `tests/meitou-settings.test.mjs` fails while they differ. A setting that shows only while another is
on is found through `MenuRows.Parents` in the exporter: add a new one there.

## AI goals page

`/meitouclient/ai-goals` (`src/content/site/meitouclient/ai-goals.md`) shows the settings that change behaviour, grouped in
`src/lib/meitou-ai-goals.mjs`, with the words and defaults of the settings data. Add a new one to a group there; a name MeitouClient no longer
has stops the build. Its goals table is `src/data/ai-goals.json`, made from the [data viewer's records](fcs-viewer.md):
`node scripts/fcs-export/ai-goals.mjs <out>/records.jsonl <MeitouClient>/docs/game/ai-tasks.md`.
