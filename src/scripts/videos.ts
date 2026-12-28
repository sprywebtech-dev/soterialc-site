/** Plays YouTube thumbnails in place, and keeps an open Live page current. */
document.addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[data-video-id]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const box = document.createElement('div');
  box.className = link.className;
  const player = document.createElement('iframe');
  player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.videoId}?autoplay=1&rel=0&playsinline=1`;
  player.title = link.dataset.videoTitle || 'YouTube video';
  player.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture; web-share';
  player.allowFullscreen = true;
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  box.append(player);
  link.replaceWith(box);
  player.focus();
});

// People often open the Live page before the service starts: check every minute whether the stream is on.
const live = document.querySelector<HTMLElement>('[data-live-video]');
if (live && !import.meta.env.DEV) {
  let current = live.querySelector<HTMLElement>('[data-video-id]')?.dataset.videoId ?? null;
  let mode: string | null = null;
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const now = await (await fetch('/live-status.json')).json();
      const changed = now.id && (now.id !== current || (mode !== null && now.mode !== mode));
      mode = now.mode;
      if (!changed) return;
      if (live.querySelector('iframe')) {
        // Something is playing: never interrupt it, just offer the live stream.
        if (now.mode === 'live' && now.id !== current && !live.querySelector('.live__switch')) {
          const button = Object.assign(document.createElement('button'), { type: 'button', className: 'btn live__switch', textContent: 'We are live now. Watch the service' });
          button.style.marginBottom = '15px';
          button.addEventListener('click', () => { live.innerHTML = now.html; current = now.id; });
          live.prepend(button);
        }
        return;
      }
      live.innerHTML = now.html;
      current = now.id;
    } catch { /* offline: try again in a minute */ }
  }, 60_000);
}
