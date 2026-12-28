// Updates src/data/videos-fallback.json, the videos shown if the Worker cannot read D1.
// Usage: npm run videos:refresh   (reads YOUTUBE_API_KEY from .dev.vars)
import fs from 'node:fs';
import { buildFeeds } from '../src/lib/videos.js';
import { fetchChannel } from '../src/lib/youtube.js';

const root = new URL('../', import.meta.url);
const key = fs.readFileSync(new URL('.dev.vars', root), 'utf8').match(/^YOUTUBE_API_KEY=(.+)$/m)?.[1].trim();
if (!key) throw new Error('YOUTUBE_API_KEY is missing from .dev.vars');
const { videos, playlists } = await fetchChannel(key);
const feeds = { ...buildFeeds(videos, playlists), live: null, upcoming: null };
fs.writeFileSync(new URL('src/data/videos-fallback.json', root), JSON.stringify(feeds, null, 2) + '\n');
for (const name of ['sunday', 'wednesday']) console.log(name, feeds[name].map((v) => `${v.date.slice(0, 10)} ${v.title}`));
