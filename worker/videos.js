/**
 * worker/videos.js: keeps the YouTube videos current.
 *   refreshVideos()  the scheduled job: YouTube → D1
 *   videoPage()      puts the videos into the homepage and the Live page
 *   liveStatus()     /live-status.json, polled by an open Live page
 * If YouTube is down, the last good list in D1 stays. If D1 is down, the page goes out as built
 * (src/data/videos-fallback.json).
 */
import { buildFeeds, pickLiveVideo, renderFeed, renderLive } from '../src/lib/videos.js';
import { fetchChannel } from '../src/lib/youtube.js';

export async function readState(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM site_state').all();
  return Object.fromEntries(results.map((r) => [r.key, JSON.parse(r.value)]));
}

export const writeState = (env, key, value) =>
  env.DB.prepare(
    `INSERT INTO site_state (key, value, updated_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (key) DO UPDATE SET value = ?2, updated_at = ?3`,
  )
    .bind(key, JSON.stringify(value), Math.floor(Date.now() / 1000))
    .run();

export async function refreshVideos(env) {
  const state = await readState(env);
  try {
    if (!env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY is not set');
    const { videos, playlists } = await fetchChannel(env.YOUTUBE_API_KEY, state.manual?.id);
    const feeds = buildFeeds(videos, playlists);
    // An empty answer is a YouTube problem, not a channel with no services: keep the last good list.
    if (!feeds.latest) throw new Error('YouTube returned no replays');
    if (JSON.stringify(feeds) !== JSON.stringify(state.feeds)) await writeState(env, 'feeds', feeds);

    // Follow the saved link's status (scheduled → live → ended). Skipped if staff changed it during this check.
    const seen = state.manual && videos.find((v) => v.id === state.manual.id);
    if (seen && (seen.state !== state.manual.state || seen.title !== state.manual.title || seen.date !== state.manual.date)) {
      await env.DB.prepare("UPDATE site_state SET value = ?1 WHERE key = 'manual' AND json_extract(value, '$.savedAt') = ?2")
        .bind(JSON.stringify({ ...state.manual, title: seen.title, date: seen.date, state: seen.state }), state.manual.savedAt)
        .run();
    }
    await writeState(env, 'refresh', { ok: true, at: Date.now() });
  } catch (err) {
    console.error('[videos] Refresh failed:', err);
    await writeState(env, 'refresh', { ok: false, at: Date.now(), error: String(err.message || err), lastOk: state.refresh?.ok ? state.refresh.at : state.refresh?.lastOk });
  }
}

export async function videoPage(request, env) {
  const page = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: withoutConditions(request) }));
  if (!page.ok || request.method !== 'GET') return page;
  let state;
  try {
    state = await readState(env);
  } catch (err) {
    console.error('[videos] Could not read D1; sending the page as built:', err);
    return page;
  }
  if (!state.feeds) return page;
  const fill = (html) => ({ element: (el) => void el.setInnerContent(html, { html: true }) });
  const rewriter = new HTMLRewriter();
  for (const name of ['sunday', 'wednesday']) {
    if (state.feeds[name].length) rewriter.on(`[data-video-feed="${name}"]`, fill(renderFeed(state.feeds[name])));
  }
  const live = pickLiveVideo(state.feeds, state.manual);
  if (live) rewriter.on('[data-live-video]', fill(renderLive(live)));
  const res = new Response(page.body, page);
  res.headers.delete('ETag'); // the built page's ETag no longer matches the content
  res.headers.set('Cache-Control', 'no-cache');
  return rewriter.transform(res);
}

export async function liveStatus(env) {
  let video = null;
  try {
    const state = await readState(env);
    if (state.feeds) video = pickLiveVideo(state.feeds, state.manual);
  } catch (err) {
    console.error('[videos] live-status:', err);
  }
  return Response.json({ id: video?.id ?? null, mode: video?.mode ?? null, html: video ? renderLive(video) : null }, { headers: { 'Cache-Control': 'no-store' } });
}

function withoutConditions(request) {
  const headers = new Headers(request.headers);
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');
  return headers;
}
