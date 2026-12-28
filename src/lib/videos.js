/**
 * src/lib/videos.js
 * ---------------------------------------------------------------------------
 * Rules and HTML for the church's YouTube videos. Plain JavaScript with no
 * dependencies, because three things share it:
 *   - the Astro pages (build-time fallback from src/data/videos-fallback.json)
 *   - the Worker (worker/index.js), which fills in the current videos
 *   - the tests (tests/videos.test.js)
 * ---------------------------------------------------------------------------
 */

export const TIMEZONE = 'America/New_York';
export const VIDEOS_PER_FEED = 4;
/** Shorter videos (Shorts, promos) are never listed as replays. */
export const MIN_REPLAY_SECONDS = 180;
/** A scheduled stream takes over the Live page this long before it starts. */
export const UPCOMING_WINDOW_MS = 2 * 60 * 60 * 1000;

/**
 * Video ID from anything staff might paste: watch, share, live, embed and YouTube Studio links, or a bare ID.
 * Returns null when it is not a YouTube video link.
 */
export function parseVideoId(input) {
  const text = String(input ?? '').trim();
  const ID = /^[\w-]{11}$/;
  if (ID.test(text)) return text;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = parts[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = parts[0] === 'watch' ? url.searchParams.get('v') : ['live', 'embed', 'shorts', 'v'].includes(parts[0]) ? parts[1] : null;
  } else if (host === 'studio.youtube.com' && parts[0] === 'video') id = parts[1];
  return id && ID.test(id) ? id : null;
}

/** ISO 8601 duration (PT1H9M25S) in seconds. */
export function durationSeconds(iso) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || '');
  if (!m) return 0;
  const [d, h, min, s] = m.slice(1).map((n) => Number(n) || 0);
  return d * 86400 + h * 3600 + min * 60 + s;
}

/** The parts of a YouTube API `videos` item that the site uses. */
export function toVideo(item) {
  const live = item.liveStreamingDetails || {};
  return {
    id: item.id,
    title: item.snippet.title,
    // When the service happened: the stream's start, not the publish time (often the next morning).
    date: live.actualStartTime || live.scheduledStartTime || item.snippet.publishedAt,
    state: item.snippet.liveBroadcastContent || 'none', // 'live' | 'upcoming' | 'none'
    public: item.status?.privacyStatus === 'public',
    embeddable: item.status?.embeddable !== false,
    seconds: durationSeconds(item.contentDetails?.duration),
  };
}

/** Which replay section a date belongs to. Monday and Thursday count too: services are sometimes re-uploaded the next day. */
export function serviceForDate(iso) {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, weekday: 'short' }).format(new Date(iso));
  if (day === 'Sun' || day === 'Mon') return 'sunday';
  if (day === 'Wed' || day === 'Thu') return 'wednesday';
  return null;
}

const byNewest = (a, b) => Date.parse(b.date) - Date.parse(a.date);
const slim = ({ id, title, date }) => ({ id, title, date });

/**
 * Sort the channel's videos into what the site shows.
 * `playlists` = { sunday: [ids], wednesday: [ids] }: a video in a playlist always goes in that section, whatever its day.
 */
export function buildFeeds(videos, playlists) {
  const inSunday = new Set(playlists.sunday);
  const inWednesday = new Set(playlists.wednesday);
  const usable = videos.filter((v) => v.public && v.embeddable).sort(byNewest);
  const replays = usable.filter((v) => v.state === 'none' && v.seconds >= MIN_REPLAY_SECONDS);
  const service = (v) => (inSunday.has(v.id) ? 'sunday' : inWednesday.has(v.id) ? 'wednesday' : serviceForDate(v.date));
  const pick = (name) => replays.filter((v) => service(v) === name).slice(0, VIDEOS_PER_FEED).map(slim);
  return {
    sunday: pick('sunday'),
    wednesday: pick('wednesday'),
    live: usable.filter((v) => v.state === 'live').map(slim)[0] || null,
    upcoming: usable.filter((v) => v.state === 'upcoming').map(slim).at(-1) || null, // the soonest
    latest: replays.map(slim)[0] || null,
  };
}

/**
 * The video for the Live page.
 *   1. The link saved on the admin page, until a newer service starts on the channel.
 *   2. A stream that is live now.
 *   3. A scheduled stream starting within two hours.
 *   4. The latest replay.
 * `manual` = { id, title, date, state, savedAt } or null. Returns { id, title, date, mode, source } or null.
 */
export function pickLiveVideo(feeds, manual, now = Date.now()) {
  const { live, upcoming, latest } = feeds;
  const started = (v) => Date.parse(v.date);
  if (manual) {
    // A link saved ahead of time counts from its own scheduled start, so an earlier service does not cancel it.
    const start = manual.state === 'live' || manual.state === 'upcoming' ? started(manual) || 0 : 0;
    const since = Math.max(manual.savedAt, start);
    const newerReplay = latest && latest.id !== manual.id && started(latest) > since;
    // Anything that went live after the link was saved wins, unless the saved link is itself live.
    const newerLive = live && live.id !== manual.id && started(live) > manual.savedAt && manual.state !== 'live';
    if (!newerReplay && !newerLive) return { ...slim(manual), mode: manual.state || 'none', source: 'manual' };
  }
  if (live) return { ...live, mode: 'live', source: 'automatic' };
  if (upcoming && started(upcoming) - now <= UPCOMING_WINDOW_MS) return { ...upcoming, mode: 'upcoming', source: 'automatic' };
  if (latest) return { ...latest, mode: 'none', source: 'automatic' };
  return null;
}

// --- HTML -------------------------------------------------------------------

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function formatDate(iso) {
  return new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, dateStyle: 'long' }).format(new Date(iso));
}

const PLAY_ICON =
  '<svg viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M549.655 124.083c-6.281-23.65-24.787-42.276-48.284-48.597C458.781 64 288 64 288 64S117.22 64 74.629 75.486c-23.497 6.322-42.003 24.947-48.284 48.597-11.412 42.867-11.412 132.305-11.412 132.305s0 89.438 11.412 132.305c6.281 23.65 24.787 41.5 48.284 47.821C117.22 448 288 448 288 448s170.78 0 213.371-11.486c23.497-6.321 42.003-24.171 48.284-47.821 11.412-42.867 11.412-132.305 11.412-132.305s0-89.438-11.412-132.305zm-317.51 213.508V175.185l142.739 81.205-142.739 81.201z"/></svg>';

/** Thumbnail that src/scripts/videos.ts turns into the YouTube player on click. Without JavaScript it links to YouTube. */
function playerLink(video, className, image, size) {
  const id = escapeHtml(video.id);
  return (
    `<a class="${className}" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener" data-video-id="${id}" data-video-title="${escapeHtml(video.title)}">` +
    `<img src="https://i.ytimg.com/vi/${id}/${image}.jpg" alt="" ${size} loading="lazy" decoding="async">` +
    `<span class="video-play">${PLAY_ICON}</span><span class="sr-only">Play video: ${escapeHtml(video.title)}</span></a>`
  );
}

/** The cards of one replay section on the homepage. */
export function renderFeed(videos) {
  return videos
    .map(
      (v) =>
        `<li class="replay">${playerLink(v, 'replay__video', 'mqdefault', 'width="320" height="180"')}` +
        `<p class="replay__title">${escapeHtml(v.title)}</p>` +
        `<p class="replay__date"><time datetime="${escapeHtml(v.date)}">${formatDate(v.date)}</time></p></li>`,
    )
    .join('');
}

/** The player on the Live page. */
export function renderLive(video) {
  if (!video) {
    return '<p>Watch our services on the <a href="https://www.youtube.com/channel/UC2x13yT8SBiDQ5v-JX4d5pQ/">Soteria Life Center YouTube channel</a>.</p>';
  }
  const label = { live: 'Live now', upcoming: 'Starting soon', none: 'Latest service' }[video.mode] || 'Latest service';
  return (
    `<p class="live__label live__label--${video.mode === 'live' ? 'on' : 'off'}">${label}</p>` +
    playerLink(video, 'live__video', 'hqdefault', 'width="480" height="360"') +
    `<p class="live__title">${escapeHtml(video.title)}</p>`
  );
}
