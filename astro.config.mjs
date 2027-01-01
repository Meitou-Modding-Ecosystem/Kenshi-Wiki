import { defineConfig } from 'astro/config';
import {isIndexablePath} from './src/lib/utility-routes.mjs';
import {isModsPath,isMovedPath} from './src/lib/sites.mjs';
import sitemap from '@astrojs/sitemap';
import {headingLinks} from './src/lib/heading-links.mjs';

export default defineConfig({
  site: 'https://kenshiwiki.com',
  output: 'static',
  prerenderConflictBehavior: 'error',
  markdown: { syntaxHighlight: false },
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap({filter:page=>isIndexablePath(new URL(page).pathname)&&!isModsPath(new URL(page).pathname)&&!isMovedPath(new URL(page).pathname)}), headingLinks()],
});
