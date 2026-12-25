# Links to headings

Every section heading on every page can be linked to as `<page>#<heading>`: `/game-starts#the-holy-sword`. The address is the heading's words in
lower case with hyphens; a repeated heading gets `-1`, `-2` and so on. Clicking a heading puts its address in the address bar.

- `src/lib/heading-links.mjs` runs at the end of `astro build` over every page, so a new page or layout needs nothing of its own.
- An id a heading already has stays, so published links keep working. Where it is not the heading's own words (`See_also`), the usual address works too.
- Translated pages use the English addresses, so a link works in every language.
- The build stops on a heading that cannot be linked to, in English and in every translation.
- Headings a script draws in the browser (the data viewer) are not covered: give those an id in the script.
- `astro dev` does not run the step: use `npm run build` and `npm run preview` to try the links.
