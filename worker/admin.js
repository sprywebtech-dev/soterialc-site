/**
 * worker/admin.js: /admin/, where church staff set the video on the Live page.
 * One shared password (ADMIN_PASSWORD secret). Signing in sets a signed cookie for 30 days; changing the
 * password signs everyone out. Ten wrong passwords from one address lock it out for 15 minutes.
 */
import { escapeHtml, formatDate, parseVideoId, pickLiveVideo, TIMEZONE } from '../src/lib/videos.js';
import { fetchVideos } from '../src/lib/youtube.js';
import { readState, writeState } from './videos.js';

const COOKIE = 'slc_admin';
const SESSION_SECONDS = 30 * 86400;
const MAX_FAILURES = 10;
const FAILURE_WINDOW = 900;

export async function handleAdmin(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/admin') return redirect('/admin/');
  if (!env.ADMIN_PASSWORD) return page('Admin', '<p>The admin page is not set up yet.</p>', 503);

  if (request.method === 'GET' || request.method === 'HEAD') {
    if (url.pathname !== '/admin/') return redirect('/admin/');
    return (await signedIn(request, env)) ? dashboard(env, url.searchParams.get('done')) : loginPage();
  }
  if (request.method !== 'POST') return new Response('Method not allowed.', { status: 405, headers: { Allow: 'GET, POST' } });
  // Forms on other websites cannot post here.
  if (request.headers.get('Origin') !== url.origin) return page('Admin', '<p>Please reload the page and try again.</p>', 403);

  let form;
  try {
    form = await request.formData();
  } catch {
    return redirect('/admin/');
  }
  if (url.pathname === '/admin/login') return login(request, env, String(form.get('password') || ''));
  if (!(await signedIn(request, env))) return loginPage('Please sign in again.', 401);

  if (url.pathname === '/admin/live-link') return saveLink(env, String(form.get('url') || ''));
  if (url.pathname === '/admin/automatic') {
    await env.DB.prepare("DELETE FROM site_state WHERE key = 'manual'").run();
    return redirect('/admin/?done=automatic');
  }
  if (url.pathname === '/admin/logout') return redirect('/admin/', cookie('', 0));
  return redirect('/admin/');
}

async function saveLink(env, input) {
  const id = parseVideoId(input);
  if (!id) return dashboard(env, null, 'That is not a YouTube video link. Copy the link from the video or live stream and paste it here.', input);
  let video;
  try {
    [video] = await fetchVideos(env.YOUTUBE_API_KEY, [id]);
    if (!video) return dashboard(env, null, 'YouTube cannot find that video. Check the link, and that the video is Public or Unlisted, not Private.', input);
    if (!video.embeddable) return dashboard(env, null, 'YouTube does not allow that video on other websites. Turn on "Allow embedding" for it in YouTube Studio, then save again.', input);
  } catch (err) {
    // YouTube's API is unavailable: staff still need their link to work, so trust it.
    console.error('[admin] Could not check the video:', err);
    video = { id, title: 'Soteria Life Center Live', date: new Date().toISOString(), state: 'none' };
  }
  await writeState(env, 'manual', { id, title: video.title, date: video.date, state: video.state, savedAt: Date.now() });
  return redirect('/admin/?done=saved');
}

async function dashboard(env, done, error = '', value = '') {
  const state = await readState(env);
  const now = state.feeds ? pickLiveVideo(state.feeds, state.manual) : null;
  const manual = now?.source === 'manual';
  const messages = {
    saved: 'Saved. The Live page now shows this video.',
    automatic: 'Done. The Live page now updates by itself.',
  };
  const status = { live: 'Live now', upcoming: 'Scheduled', none: 'Replay' };
  const refresh = state.refresh;
  const time = (ms) => new Intl.DateTimeFormat('en-US', { timeZone: TIMEZONE, dateStyle: 'medium', timeStyle: 'short' }).format(ms);
  return page(
    'YouTube Live Link',
    `${done && messages[done] ? `<p class="ok" role="status">${messages[done]}</p>` : ''}
${error ? `<p class="err" role="alert">${escapeHtml(error)}</p>` : ''}
<section><h2>On the Live page now</h2>
${
  now
    ? `<div class="now"><img src="https://i.ytimg.com/vi/${escapeHtml(now.id)}/mqdefault.jpg" alt="" width="160" height="90">
<div><strong>${escapeHtml(now.title)}</strong><br>${status[now.mode] || 'Replay'}, ${formatDate(now.date)}<br>${manual ? 'Set by the link below' : 'Chosen automatically'}</div></div>`
    : '<p>No video yet. The first YouTube check runs within two minutes.</p>'
}
<p><a href="/soteria-life-center-live/" target="_blank" rel="noopener">Open the Live page</a></p></section>
<section><h2>Set the link yourself</h2>
<p>The Live page finds public live streams on the church's channel by itself, usually within a few minutes. Use this if a stream does not show up, or to show a different video. The website goes back to automatic when the next service starts.</p>
<form method="post" action="/admin/live-link"><label for="url">YouTube Live URL</label>
<input id="url" name="url" type="text" inputmode="url" placeholder="https://www.youtube.com/watch?v=..." value="${escapeHtml(value || (manual ? `https://www.youtube.com/watch?v=${now.id}` : ''))}" required autocomplete="off">
<button type="submit">Update</button></form>
${manual ? '<form method="post" action="/admin/automatic"><button class="plain" type="submit">Go back to automatic</button></form>' : ''}</section>
<footer>${
      refresh
        ? refresh.ok
          ? `Last YouTube check: ${time(refresh.at)}.`
          : `<span class="err">The last YouTube check failed (${time(refresh.at)}).</span> The website keeps showing the videos it already has. If this continues, contact Sprywebtech.`
        : 'YouTube has not been checked yet.'
    }
<form method="post" action="/admin/logout"><button class="plain" type="submit">Sign out</button></form></footer>`,
    error ? 422 : 200,
  );
}

// --- Sign-in ----------------------------------------------------------------

async function login(request, env, password) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM admin_failures WHERE ip = ? AND created_at > ?').bind(ip, now - FAILURE_WINDOW).first();
  if (row.n >= MAX_FAILURES) return loginPage('Too many wrong passwords. Please wait 15 minutes and try again.', 429);
  if (!(await safeEqual(password, env.ADMIN_PASSWORD))) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO admin_failures (ip, created_at) VALUES (?, ?)').bind(ip, now),
      env.DB.prepare('DELETE FROM admin_failures WHERE created_at < ?').bind(now - 86400),
    ]);
    return loginPage('That password is not correct.', 401);
  }
  const expires = now + SESSION_SECONDS;
  return redirect('/admin/', cookie(`${expires}.${await sign(env, expires)}`, SESSION_SECONDS));
}

async function signedIn(request, env) {
  const value = (request.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [expires, signature] = (value || '').split('.');
  if (!signature || !(Number(expires) > Date.now() / 1000)) return false;
  return safeEqual(signature, await sign(env, expires));
}

const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/admin; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function sign(env, expires) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ADMIN_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`soterialc-admin:${expires}`)));
}

/** Constant-time comparison (of hashes, so the length is not revealed either). */
async function safeEqual(a, b) {
  const digest = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return crypto.subtle.timingSafeEqual(...(await Promise.all([digest(a), digest(b)])));
}

// --- HTML -------------------------------------------------------------------

const loginPage = (error = '', status = 200) =>
  page(
    'Church staff sign-in',
    `${error ? `<p class="err" role="alert">${escapeHtml(error)}</p>` : ''}
<form method="post" action="/admin/login"><label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Sign in</button></form>`,
    status,
  );

function redirect(location, setCookie) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store' });
  if (setCookie) headers.set('Set-Cookie', setCookie);
  return new Response(null, { status: 303, headers });
}

function page(title, body, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${escapeHtml(title)} – Soteria Life Center</title><link rel="icon" href="/favicon-32.png">
<style>
@font-face{font-family:Roboto;src:url(/fonts/roboto-latin.woff2) format("woff2");font-weight:300 700}
@font-face{font-family:Montserrat;src:url(/fonts/montserrat-latin.woff2) format("woff2");font-weight:300 700}
*{box-sizing:border-box}body{margin:0;font:18px/1.4 Roboto,Arial,sans-serif;color:#333;background:#f4f7f9;padding:40px 15px}
main{background:#fff;max-width:640px;margin:auto;padding:30px;border-top:6px solid #66040b;border-radius:4px;box-shadow:0 0 20px 6px rgb(74 87 99/.15)}
h1,h2{font-family:Montserrat,Arial,sans-serif;color:#000;line-height:1.2;margin:0 0 15px}h1{font-size:28px}h2{font-size:20px}
section{border-top:1px solid #d0deeb;padding-top:25px;margin-top:25px}p{margin:0 0 15px}a{color:#1476bd}
.now{display:flex;gap:15px;margin-bottom:15px}.now img{flex:none;border-radius:3px;object-fit:cover}
label{display:block;font-weight:500;color:#000;margin-bottom:8px}
input{width:100%;padding:12px 16px;font:inherit;border:1px solid #d1d5db;border-radius:3px}
button{margin-top:15px;padding:12px 24px;font:500 18px Roboto,Arial,sans-serif;color:#fff;background:#1a202c;border:1px solid #1a202c;border-radius:3px;cursor:pointer}
button:hover{background:#374151}.plain{color:#000;background:#fff}.plain:hover{background:#f4f7f9}
.ok{background:#e7f6ec;color:#14532d;padding:12px 16px;border-radius:3px}.err{color:#b91c1c}
footer{border-top:1px solid #d0deeb;margin-top:25px;padding-top:20px;font-size:15px}footer .plain{font-size:15px;padding:8px 16px}
@media(max-width:479px){.now{flex-direction:column}main{padding:25px 20px}}
</style></head><body><main><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://i.ytimg.com; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
