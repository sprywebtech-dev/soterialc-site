/**
 * src/lib/youtube.js: reads the church's channel from the YouTube Data API.
 * One refresh costs 4 of the 10,000 free units a day. Used by the Worker's
 * scheduled job and by scripts/refresh-fallback.mjs.
 */
import { toVideo } from './videos.js';

export const CHANNEL_ID = 'UC2x13yT8SBiDQ5v-JX4d5pQ';
const UPLOADS = `UU${CHANNEL_ID.slice(2)}`; // every channel's uploads playlist
export const PLAYLISTS = {
  sunday: 'PLiQvUOM7l7DuUDETBphSNkRJcHM54WTmR', // SLC Sunday Live Replays
  wednesday: 'PLiQvUOM7l7Duh2heCWAnq_kzuoVu-xOXo', // SLC Wednesday Live Replays
};

async function api(key, path, params) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
    headers: { 'X-goog-api-key': key }, // in a header, so the key never appears in logged URLs
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`YouTube API ${path}: HTTP ${res.status}`);
  return res.json();
}

const playlistIds = async (key, playlistId) =>
  (await api(key, 'playlistItems', { part: 'contentDetails', playlistId, maxResults: '50' })).items.map((i) => i.contentDetails.videoId);

/** Details for up to 50 video IDs. Unlisted videos are included; private and deleted ones are missing. */
export async function fetchVideos(key, ids) {
  if (!ids.length) return [];
  const data = await api(key, 'videos', { part: 'snippet,liveStreamingDetails,status,contentDetails', id: ids.join(',') });
  return data.items.map(toVideo);
}

/** { videos, playlists } for buildFeeds(). `extraId` adds the video saved on the admin page. */
export async function fetchChannel(key, extraId) {
  const [uploads, sunday, wednesday] = await Promise.all([
    playlistIds(key, UPLOADS),
    playlistIds(key, PLAYLISTS.sunday),
    playlistIds(key, PLAYLISTS.wednesday),
  ]);
  const ids = new Set([...(extraId ? [extraId] : []), ...uploads.slice(0, 33), ...sunday.slice(0, 8), ...wednesday.slice(0, 8)]);
  return { videos: await fetchVideos(key, [...ids]), playlists: { sunday, wednesday } };
}
