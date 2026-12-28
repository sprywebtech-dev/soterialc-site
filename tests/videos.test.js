import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFeeds, durationSeconds, parseVideoId, pickLiveVideo, renderFeed, serviceForDate } from '../src/lib/videos.js';

const ID = 'XVXCT9TU_tU';
const T = (s) => Date.parse(s);
const video = (id, date, extra = {}) => ({ id, title: id, date, state: 'none', public: true, embeddable: true, seconds: 4000, ...extra });
const none = { sunday: [], wednesday: [] };

test('parseVideoId accepts every link staff might copy', () => {
  for (const url of [
    ID, `https://www.youtube.com/watch?v=${ID}`, `https://www.youtube.com/watch?app=desktop&v=${ID}&t=5s`, `https://youtu.be/${ID}?si=abc`,
    `https://youtube.com/live/${ID}?feature=share`, `https://m.youtube.com/watch?v=${ID}`, `youtube.com/watch?v=${ID}`,
    `https://studio.youtube.com/video/${ID}/livestreaming`, `https://www.youtube.com/embed/${ID}`, `  https://youtu.be/${ID}  `,
  ]) assert.equal(parseVideoId(url), ID, url);
});

test('parseVideoId rejects everything else', () => {
  for (const url of ['', null, 'hello', 'https://vimeo.com/12345678901', `https://evil.com/watch?v=${ID}`, `https://youtube.com.evil.com/watch?v=${ID}`,
    'https://www.youtube.com/@soterialifecenter', 'https://www.youtube.com/watch?v=short', `javascript:alert(1)//${ID}`, `https://youtu.be/${ID}"><script>`])
    assert.equal(parseVideoId(url), null, String(url));
});

test('durations', () => {
  assert.equal(durationSeconds('PT1H9M25S'), 4165);
  assert.equal(durationSeconds('PT52M'), 3120);
  assert.equal(durationSeconds('P0D'), 0);
});

test('services are sorted by Eastern time, not UTC', () => {
  assert.equal(serviceForDate('2026-12-17T00:09:49Z'), 'wednesday'); // Wednesday 7:09 pm Eastern
  assert.equal(serviceForDate('2026-12-13T15:57:38Z'), 'sunday');
  assert.equal(serviceForDate('2026-07-29T23:15:06Z'), 'wednesday'); // daylight time
  assert.equal(serviceForDate('2026-10-29T14:00:09Z'), 'wednesday'); // Thursday re-upload
  assert.equal(serviceForDate('2026-12-26T15:00:00Z'), null); // Saturday
});

test('buildFeeds: newest four, playlists override the day, unusable videos left out', () => {
  const sundays = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29'].map((d, i) => video(`sun${i}`, `${d}T15:45:00Z`));
  const feeds = buildFeeds(
    [
      ...sundays,
      video('special', '2026-12-04T23:00:00Z'), // Friday, in the Sunday playlist
      video('friday', '2026-12-11T23:00:00Z'), // Friday, in no playlist
      video('moved', '2026-12-06T15:00:00Z'), // Sunday, in the Wednesday playlist
      video('short', '2026-12-13T15:00:00Z', { seconds: 45 }),
      video('unlisted', '2026-12-13T15:00:00Z', { public: false }),
      video('processing', '2026-12-13T15:00:00Z', { seconds: 0 }),
      video('onair', '2026-12-13T15:00:00Z', { state: 'live', seconds: 0 }),
    ],
    { sunday: ['special'], wednesday: ['moved'] },
  );
  assert.deepEqual(feeds.sunday.map((v) => v.id), ['special', 'sun4', 'sun3', 'sun2']);
  assert.deepEqual(feeds.wednesday.map((v) => v.id), ['moved']);
  assert.equal(feeds.live.id, 'onair');
  assert.equal(feeds.latest.id, 'friday');
});

test('buildFeeds: the soonest scheduled stream is the upcoming one', () => {
  const up = (id, date) => video(id, date, { state: 'upcoming', seconds: 0 });
  assert.equal(buildFeeds([up('later', '2026-12-30T00:15:00Z'), up('soon', '2026-12-27T15:45:00Z')], none).upcoming.id, 'soon');
});

const latest = { id: 'replay', title: 'r', date: '2026-12-23T00:15:00Z' };
const live = { id: 'live', title: 'l', date: '2026-12-27T15:45:00Z' };
const feeds = (o = {}) => ({ sunday: [], wednesday: [], live: null, upcoming: null, latest, ...o });
const manual = (o = {}) => ({ id: 'manual', title: 'm', date: '2026-12-27T15:45:00Z', state: 'none', savedAt: T('2026-12-27T15:00:00Z'), ...o });
const at = T('2026-12-27T15:50:00Z');
const chosen = (f, m, now = at) => pickLiveVideo(f, m, now)?.id;

test('Live page, automatic: live, then starting soon, then latest replay', () => {
  assert.equal(chosen(feeds({ live }), null), 'live');
  assert.equal(chosen(feeds(), null), 'replay');
  const upcoming = { id: 'up', title: 'u', date: '2026-12-27T17:00:00Z' };
  assert.equal(chosen(feeds({ upcoming }), null), 'up');
  assert.equal(chosen(feeds({ upcoming }), null, T('2026-12-27T10:00:00Z')), 'replay');
  assert.equal(pickLiveVideo(feeds({ latest: null }), null, at), null);
});

test('Live page, saved link: wins when saved, then steps aside for the next service', () => {
  assert.equal(chosen(feeds(), manual()), 'manual');
  // Saved while another stream is already on air: staff chose it on purpose.
  assert.equal(chosen(feeds({ live }), manual({ savedAt: T('2026-12-27T15:48:00Z') })), 'manual');
  // The next service goes live, or its replay appears: back to automatic.
  const next = { id: 'next', title: 'n', date: '2026-12-31T00:15:00Z' };
  assert.equal(chosen(feeds({ live: next }), manual()), 'next');
  assert.equal(chosen(feeds({ latest: next }), manual()), 'next');
  // The saved video itself becoming the latest replay changes nothing.
  assert.equal(chosen(feeds({ latest: { ...next, id: 'manual' } }), manual()), 'manual');
});

test('Live page, link saved days ahead: survives an earlier replay but not an earlier live service', () => {
  const ahead = manual({ state: 'upcoming', date: '2027-01-03T15:45:00Z' });
  const wednesday = { id: 'wed', title: 'w', date: '2026-12-31T00:15:00Z' };
  assert.equal(chosen(feeds({ live: wednesday }), ahead), 'wed');
  assert.equal(chosen(feeds({ latest: wednesday }), ahead), 'manual');
});

test('titles are escaped', () => {
  const html = renderFeed([{ id: ID, title: '"><script>alert(1)</script>', date: '2026-12-24T00:15:30Z' }]);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('December 23, 2026'));
});
