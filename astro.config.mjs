// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fs from 'node:fs';

// Old WordPress pages that no longer exist (301 on Cloudflare, meta refresh in `astro dev`).
// Moved files, feeds and wp-admin are covered by public/_redirects.
const redirects = {
  '/homepage/': '/', // an empty duplicate of the homepage
  '/listen-declarations-2024/': '/', // its audio file was already missing on the WordPress site
  // Staff request pages that were no longer in use (dropped 2026-12-27)
  '/form-downloads/': '/contact-us/',
  '/slc-constant-contact-request-form/': '/contact-us/',
  '/slc-website-calendar-request-form/': '/contact-us/',
  '/announcement-request-form/': '/contact-us/',
};

/** Writes `redirects` into dist/_redirects as real 301s for Cloudflare, after the rules from public/_redirects. */
function cloudflareRedirects() {
  return {
    name: 'cloudflare-redirects',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const file = new URL('_redirects', dir);
        const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trimEnd() : '';
        const lines = ['', '# Generated at build time from `redirects` in astro.config.mjs'];
        for (const [from, to] of Object.entries(redirects)) lines.push(`${from}  ${to}  301`, `${from.slice(0, -1)}  ${to}  301`);
        fs.writeFileSync(file, `${existing}\n${lines.join('\n')}\n`);
      },
    },
  };
}

const NOINDEX = ['/thank-you/', '/404', ...Object.keys(redirects)];

export default defineConfig({
  site: 'https://soterialc.org',
  // 'ignore' so `astro dev` serves /donate as well as /donate/ (Cloudflare redirects to the slash URL in production).
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  vite: { build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4'] } },
  redirects,
  integrations: [cloudflareRedirects(), sitemap({ filter: (page) => !NOINDEX.some((p) => page.includes(p)) })],
});
