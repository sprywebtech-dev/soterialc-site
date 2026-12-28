# soterialc.org

Website of Soteria Life Center, Smithfield, VA. Astro (static) on Cloudflare Workers.

| Command | What it does |
| --- | --- |
| `npm run dev` | Local site. Forms are simulated; videos come from `src/data/videos-fallback.json` |
| `npm run db:migrate:local` then `npm run preview:worker` | The real Worker on http://localhost:8788 (forms, `/admin/`, videos). Needs `.dev.vars` |
| `npm test` | Tests for the video sorting and live-link rules |
| `npm run videos:refresh` | Updates the fallback video list from YouTube |
| `npm run leads` | Latest form messages in D1 |

## Where things are
- Pages: `src/pages/`. Books: `src/data/books.ts`. Ministers: `src/data/ministers.ts`. Phone, email, links, menu: `src/data/site.ts`. Service times: `src/components/sections/ServiceTimes.astro` (the Live page has its own broadcast times).
- Forms: `src/components/ui/Form.astro` → `worker/index.js` (Brevo email + D1).
- Yearly items: decrees PDF in `public/downloads/` and its button in `src/pages/index.astro`; the Gideon project title in `Header.astro` and its page.

## YouTube videos
- Every 2 minutes the Worker asks the YouTube Data API for the channel's videos and stores them in D1. No rebuild is needed.
- **Replays** are sorted by the day the service was streamed (Eastern): Sunday or Wednesday, newest four. Adding a video to the "Sunday" or "Wednesday" playlist overrides the day. Unlisted or private videos never show.
- **Live page**: a live public stream, else one starting within 2 hours, else the latest replay.
- **Admin page** `/admin/`: one shared password, one field. A link saved there wins until the next service starts. Ten wrong passwords in 15 minutes locks that address out for a while.
- The rules are in `src/lib/videos.js`; settings such as the channel and playlist IDs are in `src/lib/youtube.js`.

Deployment: `docs/DEPLOYMENT.md`.
