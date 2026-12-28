# Deploying soterialc.org

Accounts: see `../CLAUDE.md` (GitHub `sprywebtech-dev`, the Sprywebtech Cloudflare account).

1. Repo: `sprywebtech-dev/soterialc-site`. Pushing to `main` deploys.
2. `npx wrangler d1 create soterialc-leads`, put the ID in `wrangler.jsonc`, then `npm run db:migrate`.
3. Dashboard → Workers & Pages → Import repository. Worker name `soterialc`, build `npm run build`, deploy `npx wrangler deploy`.
4. Secrets (dashboard → Worker → Settings → Variables and Secrets):
   `YOUTUBE_API_KEY`, `ADMIN_PASSWORD` (long; shared with church staff), `BREVO_API_KEY`. (Form messages go to `FORM_RECIPIENTS` in `wrangler.jsonc`: info@soterialc.org.)
5. Google Cloud: restrict the YouTube key to "YouTube Data API v3". (Do not restrict it by website: the Worker sends no referrer.)
6. Brevo: authenticate soterialc.org for `noreply@soterialc.org`.
7. Test on https://soterialc.sprywebtech.workers.dev/: both forms (`email_sent = 1`), `/admin/`, and "Last YouTube check" on the admin page.
8. Go live: custom domains, www → root redirect, Always Use HTTPS.
9. Turnstile: site key in `src/data/site.ts`, hostnames in `wrangler.jsonc`, `TURNSTILE_SECRET` as a secret; then test both forms in a browser.
10. Watch one Sunday service: the Live page should switch by itself.
