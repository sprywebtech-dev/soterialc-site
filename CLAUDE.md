# soterialc.org: site notes

Converted from WordPress (Breakdance) in December 2026. How it works: `README.md`. Go-live steps: `docs/DEPLOYMENT.md`.

- No analytics or Search Console, by the owner's choice: no `Analytics.astro`, no Zaraz.
- `src/lib/videos.js` is shared by the Astro build, the Worker and the tests: keep it free of Node and Astro imports. The HTML it returns is styled in `src/styles/global.css` (scoped styles would not reach it).
- `/` and `/soteria-life-center-live/` go through the Worker (`run_worker_first`), which fills `[data-video-feed]` and `[data-live-video]`. Keep those attributes.
- The YouTube key is a Worker secret (`YOUTUBE_API_KEY`); it must never reach the browser code.
- Local scheduled run: `curl "http://localhost:8788/cdn-cgi/handler/scheduled?cron=*/2+*+*+*+*"` (`/__scheduled` hits the 404 page).
- `exports/` holds form submissions and keys: never copy from it into the repo.
