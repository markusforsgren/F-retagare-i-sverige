import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://foretagareisverige.se',
  trailingSlash: 'ignore',
  vite: { build: { assetsInlineLimit: 0 } }, // inga inline-skript (CSP)
  integrations: [sitemap({ filter: (p) => !/\/(admin|konto|logga-in|aterstall)\/?$/.test(p) })],
});
