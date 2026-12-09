'use strict';
/* Anekdot — a vertical feed of bite-sized facts. No dependencies. Data: data/anecdotes.json, user state: localStorage. */
(() => {
// ---------------------------------------------------------------- helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dayStr = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.toLocaleDateString('sv'); };
const fmtDate = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const ago = ts => { const m = Math.round((Date.now() - ts) / 6e4); if (m < 1) return 'just now'; if (m < 60) return m + 'm'; const h = Math.round(m / 60); if (h < 24) return h + 'h'; return Math.round(h / 24) + 'd'; };
const nWords = t => String(t).split(/\s+/).filter(Boolean).length;
const estimate = t => Math.max(1.8, nWords(t) / 2.7) / (S.settings.rate || 1);
const cssId = id => (window.CSS && CSS.escape) ? CSS.escape(id) : id;
const rnd = (a, b) => a + Math.random() * (b - a);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Wraps each word in a span (for staggered reveal) and highlights numbers/years.
function wordsHTML(text, stepMs = 70) {
  return String(text).split(/\s+/).filter(Boolean).map((w, i) => {
    const num = /\d/.test(w) && !/^\d{1,2}(st|nd|rd|th)$/i.test(w);
    return `<span class="w${num ? ' num' : ''}" style="--d:${i * stepMs}ms">${esc(w)}</span>`;
  }).join(' ');
}

const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  home: ic('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  compass: ic('<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'),
  plus: ic('<path d="M12 5v14M5 12h14"/>'),
  bookmark: ic('<path d="M6 3.5h12v17l-6-4-6 4z"/>'),
  user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
  heart: ic('<path d="M12 20.5s-7.5-4.6-9.5-9.4A5.2 5.2 0 0 1 12 6.2a5.2 5.2 0 0 1 9.5 4.9c-2 4.8-9.5 9.4-9.5 9.4z"/>'),
  comment: ic('<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.1-4.4A8.5 8.5 0 1 1 20.5 12z"/>'),
  share: ic('<path d="M14 4.5 21 11l-7 6.5v-4C8.5 13.5 5.5 15 3 19c1-6 4.5-10 11-10.5z"/>'),
  volOn: ic('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  volOff: ic('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="m17 9.5 5 5m0-5-5 5"/>'),
  search: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  back: ic('<path d="M15 5l-7 7 7 7"/>'),
  close: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
  book: ic('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>'),
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  copy: ic('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  check: ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  send: ic('<path d="M4 12 20 4l-6 16-3-7z"/>'),
  edit: ic('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  image: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
  ext: ic('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  replay: ic('<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>'),
  next: ic('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  spark: ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  bolt: ic('<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>'),
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  prev: ic('<path d="M18 6v12L9 12zM6 6v12"/>'),
  skip: ic('<path d="M6 6v12l9-6zM18 6v12"/>'),
  clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  globe: ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'),
  download: ic('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
};

const CATS = {
  history:     { name: 'History',         ch: 'Chronos',  handle: 'chronos',  icon: '🏛️', color: '#E9B44C', bio: 'The small stories behind big history.' },
  geopolitics: { name: 'Geopolitics',     ch: 'Atlas',    handle: 'atlas',    icon: '🌍', color: '#4EA8DE', bio: 'Absurd borders, enclaves and the hidden workings of the world.' },
  science:     { name: 'Science',         ch: 'Eureka',   handle: 'eureka',   icon: '🧪', color: '#56C596', bio: 'Everyday physics and chemistry, no equations.' },
  space:       { name: 'Space',           ch: 'Orbit',    handle: 'orbit',    icon: '🪐', color: '#9B8CF2', bio: 'Planets, stars and space adventures.' },
  nature:      { name: 'Nature',          ch: 'Wild',     handle: 'wild',     icon: '🐙', color: '#F2895B', bio: 'The planet’s most astonishing animals and plants.' },
  body:        { name: 'Body & Medicine', ch: 'Pulse',    handle: 'pulse',    icon: '🫀', color: '#EF6461', bio: 'What’s going on under your skin.' },
  inventions:  { name: 'Inventions',      ch: 'Workshop', handle: 'workshop', icon: '⚙️', color: '#C3E15A', bio: 'Everyday objects and their strange origins.' },
  culture:     { name: 'Arts & Culture',  ch: 'Muse',     handle: 'muse',     icon: '🎭', color: '#E07BE0', bio: 'Art, words, sport and culture behind the scenes.' },
};
const cat = k => CATS[k] || CATS.culture;
const REGIONS = {
  europe: ['Europe', '🏰'], asia: ['Asia', '🏯'], africa: ['Africa', '🌍'], americas: ['Americas', '🗽'],
  oceania: ['Oceania', '🦘'], oceans: ['Seas & poles', '🌊'], space: ['Space', '🚀'], world: ['Everywhere', '🌐'],
};
const PUBLIC_URL = 'https://bibilamotte-hub.github.io/anekdot/';
const ISSUES_URL = 'https://github.com/bibilamotte-hub/anekdot/issues/new';
const VERSION = '2.1.0';
const fmtYear = y => y == null ? '' : y < 0 ? `${-y} BC` : String(y);

// tiny event bus + extension registry (features live in js/*.js)
const BUS = {};
const on = (ev, fn) => { (BUS[ev] = BUS[ev] || []).push(fn); };
const emit = (ev, ...args) => { (BUS[ev] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error(ev, e); } }); };
const EXT = { views: {}, slides: {}, share: [] };

// ---------------------------------------------------------------- local state
const LS = 'anekdot:en:v1';
const DEF = {
  liked: {}, saved: {}, seen: {}, hist: [], aff: {}, follows: {}, comments: {}, posts: [], learned: {},
  settings: { voice: true, rate: 1, voiceName: '', auto: false, textScale: 1, calm: false, haptics: true, music: true, reminder: '' },
  streak: { last: '', count: 0 }, name: 'Curious', handle: 'me',
  xp: 0, badges: {}, goal: 5, onboarded: false, daily: {}, knew: {}, muted: {},
  quiz: { played: 0, best: 0, answered: 0, correct: 0, perfect: 0 }, stats: { listened: 0, shared: 0, videos: 0, dailyDone: 0 },
};
const S = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(LS) || '{}');
    const d = structuredClone(DEF);
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, quiz: { ...d.quiz, ...(s.quiz || {}) }, stats: { ...d.stats, ...(s.stats || {}) } };
  } catch { return structuredClone(DEF); }
})();
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 300); };
function saveNow() {
  clearTimeout(saveT);
  try { localStorage.setItem(LS, JSON.stringify(S)); return true; }
  catch { toast('Storage full: delete a post with a photo'); return false; }
}
addEventListener('pagehide', saveNow);

const affinity = (c, d) => { S.aff[c] = Math.max(-10, Math.min(40, (S.aff[c] || 0) + d)); save(); };
function markSeen(a) {
  S.seen[a.id] = (S.seen[a.id] || 0) + 1;
  S.hist = [a.id, ...S.hist.filter(x => x !== a.id)].slice(0, 400);
  save();
  emit('seen', a);
}
function markLearned(a) {
  if (S.learned[a.id]) return false;
  S.learned[a.id] = Date.now();
  affinity(a.cat, 2);
  const t = dayStr(0), y = dayStr(-1);
  if (S.streak.last !== t) { S.streak.count = S.streak.last === y ? S.streak.count + 1 : 1; S.streak.last = t; }
  save();
  emit('learned', a);
  return true;
}

// ---------------------------------------------------------------- data
let META = {}, ITEMS = [], BYID = new Map();
const allItems = () => [...S.posts.map(p => ({ ...p, mine: true })), ...ITEMS];
const reindex = () => { BYID = new Map(allItems().map(a => [a.id, a])); };
const isNew = a => !a.mine && a.added > (META.firstBatch || '') && a.added >= dayStr(-7);

const isNativeShell = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
async function getJSON(u, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(u, { cache: 'no-cache', signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function loadData() {
  let j = null;
  if (isNativeShell()) { try { j = await getJSON(PUBLIC_URL + 'data/anecdotes.json', 4000); } catch {} }
  if (!j) j = await getJSON('data/anecdotes.json', 15000);
  META = j;
  ITEMS = (META.items || []).filter(a => a && a.id && a.title && Array.isArray(a.text));
  reindex();
}

// ---------------------------------------------------------------- images (Wikipedia)
const IMGK = 'anekdot:img:en:v1';
const IMG = (() => { try { return JSON.parse(localStorage.getItem(IMGK) || '{}'); } catch { return {}; } })();
let imgWait = Promise.resolve();
async function fetchImgBatch(titles) {
  const u = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=1080&titles='
    + encodeURIComponent(titles.join('|'));
  const j = await (await fetch(u)).json();
  const q = j.query || {};
  const fwd = {};
  [...(q.normalized || []), ...(q.redirects || [])].forEach(n => { fwd[n.from] = n.to; });
  const byT = {};
  Object.values(q.pages || {}).forEach(p => { byT[p.title] = p; });
  for (const t of titles) {
    let k = t; for (let i = 0; i < 3 && fwd[k]; i++) k = fwd[k];
    const p = byT[k];
    IMG[t] = p && !('missing' in p) ? { src: p.thumbnail?.source || '', url: p.fullurl || '', ts: Date.now() } : { src: '', url: '', ts: Date.now() };
  }
}
function prefetchImages() {
  const week = 7 * 864e5;
  const todo = [...new Set(ITEMS.map(a => a.wiki).filter(t => t && (!IMG[t] || (!IMG[t].src && Date.now() - (IMG[t].ts || 0) > week))))];
  if (!todo.length) return;
  const batches = [];
  for (let i = 0; i < todo.length; i += 50) batches.push(todo.slice(i, i + 50));
  imgWait = Promise.all(batches.map(b => fetchImgBatch(b).catch(() => {})))
    .then(() => { try { localStorage.setItem(IMGK, JSON.stringify(IMG)); } catch {} });
}
function imageFor(a) {
  if (a.image) return Promise.resolve(a.image);
  if (!a.wiki) return Promise.resolve('');
  if (IMG[a.wiki]) return Promise.resolve(IMG[a.wiki].src);
  return imgWait.then(() => IMG[a.wiki]?.src || '');
}
const sourceUrl = a => a.source || IMG[a.wiki]?.url || (a.wiki ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(a.wiki.replace(/ /g, '_')) : '');

// ---------------------------------------------------------------- narration (speech synthesis)
const TTS = 'speechSynthesis' in window;
let audioUnlocked = false;
const Narrator = {
  token: 0, voice: null,
  enabled() { return TTS && S.settings.voice && audioUnlocked; },
  speak(text, onend) {
    const tok = ++this.token;
    if (!TTS) return;
    speechSynthesis.cancel();
    let done = false;
    const fin = () => { if (done) return; done = true; clearTimeout(guard); if (tok === this.token && onend) onend(); };
    const guard = setTimeout(fin, (estimate(text) * 2.6 + 2.5) * 1000);
    setTimeout(() => {
      if (tok !== this.token) return;
      const u = new SpeechSynthesisUtterance(text.replace(/…/g, '...'));
      u.lang = this.voice?.lang || 'en-US';
      if (this.voice) u.voice = this.voice;
      u.rate = S.settings.rate || 1;
      u.onend = fin; u.onerror = fin;
      speechSynthesis.speak(u);
    }, 60);
  },
  stop() { this.token++; if (TTS) speechSynthesis.cancel(); },
  voices() { return TTS ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []; },
  pick() {
    const vs = this.voices();
    const good = /premium|enhanced|natural|neural|siri|samantha|daniel|google (us|uk)|ava|evan|serena|karen|moira/i;
    this.voice = vs.find(v => v.name === S.settings.voiceName)
      || vs.find(v => /^en-(US|GB)/i.test(v.lang) && good.test(v.name))
      || vs.find(v => /^en-(US|GB)/i.test(v.lang)) || vs[0] || null;
  },
};
if (TTS) { Narrator.pick(); speechSynthesis.onvoiceschanged = () => Narrator.pick(); }

function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  if (TTS) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }
  updateSoundUI();
  const p = activePlayer();
  if (p && p.playing && Narrator.enabled()) p.voiceOn();
}
function setVoice(on) {
  S.settings.voice = on; save();
  if (on) unlockAudio();
  updateSoundUI();
  const p = activePlayer();
  if (!p) return;
  if (on && Narrator.enabled() && p.playing) p.voiceOn();
  if (!on) p.voiceOff();
}
function updateSoundUI() {
  const on = TTS && S.settings.voice && audioUnlocked;
  const b = $('#btn-sound');
  b.innerHTML = on ? ICON.volOn : ICON.volOff;
  b.classList.toggle('hidden', !TTS);
  $('#sound-hint').classList.toggle('hidden', !(TTS && S.settings.voice && !audioUnlocked));
}

// ---------------------------------------------------------------- effects
function confetti(el) {
  const c = getComputedStyle(el).getPropertyValue('--c').trim() || '#E9B44C';
  const box = document.createElement('div');
  box.className = 'confetti';
  const cols = [c, '#f4efe6', '#f2895b', c];
  box.innerHTML = Array.from({ length: 26 }, (_, i) =>
    `<i style="--x:${rnd(-160, 160)}px;--y:${rnd(-260, -80)}px;--r:${rnd(-540, 540)}deg;--t:${rnd(0.9, 1.5)}s;background:${cols[i % 4]};${i % 3 ? '' : 'border-radius:50%;'}"></i>`).join('');
  el.append(box);
  setTimeout(() => box.remove(), 1700);
}
// Big numbers in the hook count up from zero (38 minutes, 100,000 beats…)
function countUp(els, delay = 0) {
  if (S.settings.calm) return;
  els.forEach(el => {
    const raw = el.dataset.raw || el.textContent; el.dataset.raw = raw;
    const m = raw.match(/^([^\d]*)(\d{1,3}(?:,\d{3})+|\d+)([^\d]*)$/);
    if (!m) return;
    const target = +m[2].replace(/,/g, ''), commas = m[2].includes(',');
    if (target < 10 || (target >= 1000 && target <= 2100 && !commas)) return; // skip tiny numbers and years
    const t0 = performance.now() + delay, dur = 1100;
    const f = n => commas ? n.toLocaleString('en-US') : String(n);
    el.textContent = m[1] + f(0) + m[3];
    const step = now => {
      const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
      el.textContent = m[1] + f(Math.round(target * e)) + m[3];
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
const motesHTML = () => Array.from({ length: 14 }, () =>
  `<i style="--x:${rnd(0, 100)}%;--s:${rnd(2, 6).toFixed(1)}px;--t:${rnd(7, 15).toFixed(1)}s;--del:-${rnd(0, 15).toFixed(1)}s;--dx:${rnd(-30, 30).toFixed(0)}px"></i>`).join('');
// Each scene nudges the photo towards a different area (a slow "camera move").
const FOCI = [['50%', '40%'], ['30%', '35%'], ['70%', '55%'], ['40%', '65%'], ['60%', '30%'], ['50%', '50%']];

// ---------------------------------------------------------------- players
class VideoPlayer {
  constructor(el, a) {
    this.el = el; this.a = a;
    this.stage = $('.stage', el); this.caps = $$('.cap', el); this.segs = $$('.progress i', el);
    this.stickers = $$('.sticker span', el); this.media = $('.media', el);
    this.scenes = [a.title, ...a.text];
    this.playing = false; this.scene = 0; this.t = 0; this.done = false;
  }
  dur(i) { return estimate(this.scenes[i]) + (i === 0 ? 0.9 : 0.6); }
  off(i) { let s = 0; for (let k = 0; k < i; k++) s += this.dur(k); return s; }
  start() { this.stop(); this.scene = 0; this.t = 0; this.done = false; this.el.classList.remove('ended'); this.show(); this.play(); countUp($$('.hook .w.num', this.el), 350); }
  play() {
    if (this.playing) return;
    if (this.done) { this.start(); return; }
    this.playing = true; this.el.classList.remove('paused');
    this.last = performance.now();
    this.raf = requestAnimationFrame(t => this.tick(t));
    if (Narrator.enabled()) this.say();
  }
  pause(user) {
    this.playing = false; cancelAnimationFrame(this.raf); clearTimeout(this.loopT);
    this.narrating = false; Narrator.stop();
    if (user) this.el.classList.add('paused');
  }
  stop() { this.pause(false); this.el.classList.remove('paused'); }
  toggle() { this.playing ? this.pause(true) : this.play(); }
  voiceOn() { if (!this.done) this.say(); }
  voiceOff() { this.narrating = false; Narrator.stop(); }
  say() {
    const i = this.scene;
    this.narrating = true;
    this.t = this.off(i);
    Narrator.speak(this.scenes[i], () => { this.narrating = false; if (this.playing && this.scene === i && !this.done) this.advance(); });
  }
  tick(now) {
    if (!this.playing) return;
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!this.done) {
      this.t += dt;
      const end = this.off(this.scene) + this.dur(this.scene);
      if (this.t >= end) { if (this.narrating) this.t = end - 0.01; else this.advance(); }
      this.paintBar();
    }
    this.raf = requestAnimationFrame(t => this.tick(t));
  }
  paintBar() {
    this.segs.forEach((s, k) => {
      const f = this.done ? 1 : Math.max(0, Math.min(1, (this.t - this.off(k)) / this.dur(k)));
      s.style.transform = `scaleX(${f})`;
    });
  }
  advance() {
    this.scene++;
    if (this.scene >= this.scenes.length) { this.finish(); return; }
    this.t = this.off(this.scene); this.show();
    if (Narrator.enabled()) this.say();
  }
  show() {
    const i = this.scene;
    this.stage.classList.toggle('docked', i > 0);
    this.caps.forEach((c, k) => {
      c.classList.toggle('on', k + 1 === i);
      c.classList.toggle('gone', k + 1 < i);
    });
    if (this.stickers.length) this.stickers.forEach((s, k) => s.classList.toggle('on', k === i % this.stickers.length));
    const [x, y] = FOCI[i % FOCI.length];
    this.media.style.setProperty('--fx', x); this.media.style.setProperty('--fy', y);
    this.media.style.setProperty('--zoom', (1.08 + i * 0.05).toFixed(2));
  }
  finish() {
    this.done = true; this.paintBar();
    this.el.classList.add('ended');
    this.caps.forEach(c => c.classList.remove('on'));
    if (markLearned(this.a)) confetti(this.el);
    this.loopT = setTimeout(() => {
      if (!this.playing || !this.done || !this.el.classList.contains('active')) return;
      if (S.settings.auto) this.el.feed?.next(); else this.start();
    }, S.settings.auto ? 1800 : 9000);
  }
}

class CarouselPlayer {
  constructor(el, a) {
    this.el = el; this.a = a; this.track = $('.carousel', el);
    this.cards = $$('.cs', el); this.dots = $$('.dots i', el); this.idx = 0; this.playing = false;
    this.track.addEventListener('scroll', () => {
      const i = Math.round(this.track.scrollLeft / Math.max(1, this.track.clientWidth));
      if (i !== this.idx) { this.idx = i; this.onCard(); }
    }, { passive: true });
  }
  start() { this.stop(); this.track.scrollLeft = 0; this.idx = 0; this.play(); }
  play() { this.playing = true; this.el.classList.remove('paused'); this.onCard(); }
  pause(user) { this.playing = false; clearTimeout(this.t); Narrator.stop(); if (user) this.el.classList.add('paused'); }
  stop() { this.pause(false); this.el.classList.remove('paused'); }
  toggle() { this.playing ? this.pause(true) : this.play(); }
  voiceOn() { this.onCard(); }
  voiceOff() { Narrator.stop(); this.onCard(); }
  text(i) { return i === 0 ? this.a.title : this.cards[i]?.dataset.text || ''; }
  onCard() {
    this.dots.forEach((d, j) => d.classList.toggle('on', j === this.idx));
    this.cards.forEach((c, j) => c.classList.toggle('on', j === this.idx));
    clearTimeout(this.t);
    if (!this.playing) return;
    const last = this.idx >= this.cards.length - 1;
    if (last && markLearned(this.a)) confetti(this.el);
    const i = this.idx;
    const go = () => {
      if (!this.playing || this.idx !== i) return;
      if (!last) this.goto(i + 1);
      else if (S.settings.auto) this.el.feed?.next();
    };
    if (Narrator.enabled()) Narrator.speak(this.text(i), () => { this.t = setTimeout(go, 900); });
    else { Narrator.stop(); this.t = setTimeout(go, (estimate(this.text(i)) + 1.6) * 1000); }
  }
  goto(i) { this.track.scrollTo({ left: i * this.track.clientWidth, behavior: 'smooth' }); }
}

// ---------------------------------------------------------------- slide rendering
function chOf(a) { return a.mine ? { ...cat(a.cat), ch: S.name, handle: S.handle, icon: (S.name || '?')[0].toUpperCase() } : cat(a.cat); }

function renderSlide(a) {
  if (a.kind && EXT.slides[a.kind]) return EXT.slides[a.kind](a);
  const c = cat(a.cat), who = chOf(a);
  const fmt = a.format === 'carrousel' ? 'carrousel' : 'video';
  const emoji = Array.isArray(a.emoji) && a.emoji.length ? a.emoji : [c.icon];
  const el = document.createElement('article');
  el.className = 'slide fmt-' + fmt;
  el.dataset.id = a.id; el.dataset.cat = a.cat;
  el.style.setProperty('--c', c.color);
  el.item = a;
  const kicker = `<div class="kicker"><span class="dot"></span>${esc(c.name)}${isNew(a) ? ' <b class="new">New</b>' : ''}</div>`;
  const stage = fmt === 'video' ? `
    <div class="sticker" aria-hidden="true">${emoji.map(e => `<span>${esc(e)}</span>`).join('')}</div>
    <div class="stage">
      ${kicker}
      <h2 class="hook">${wordsHTML(a.title, 60)}</h2>
      ${a.text.map((t, i) => `<p class="cap" data-i="${i + 1}">${wordsHTML(t, Math.min(110, Math.round(estimate(t) * 550 / Math.max(1, nWords(t)))))}</p>`).join('')}
      <div class="endcard">
        <span class="ok">${ICON.check} Fact unlocked</span>
        <h4>${esc(a.title)}</h4>
        <div class="row">
          <button class="pill solid" data-act="next">${ICON.next} Next</button>
          <button class="pill" data-act="read">${ICON.book} Read</button>
          <button class="pill" data-act="replay">${ICON.replay} Replay</button>
        </div>
      </div>
    </div>` : `
    <div class="carousel">
      <section class="cs cs-cover on" data-text="${esc(a.title)}">${kicker}<div class="cover-emoji">${esc(emoji[0])}</div><h2 class="hook">${wordsHTML(a.title, 60)}</h2><p class="swipe-hint">Swipe <i>→</i></p></section>
      ${a.text.map((t, i) => `<section class="cs" data-text="${esc(t)}"><div class="cs-card"><span class="cs-num">${emoji[(i + 1) % emoji.length] ? esc(emoji[(i + 1) % emoji.length]) + ' ' : ''}${i + 1} / ${a.text.length}</span><p>${wordsHTML(t, 45)}</p></div></section>`).join('')}
      ${a.more ? `<section class="cs" data-text="${esc(a.more)}"><div class="cs-card more"><span class="cs-num">💡 Did you know?</span><p>${wordsHTML(a.more, 35)}</p></div></section>` : ''}
    </div>
    <div class="dots">${'<i></i>'.repeat(1 + a.text.length + (a.more ? 1 : 0))}</div>`;
  const nC = (S.comments[a.id] || []).length;
  const src = sourceUrl(a);
  el.innerHTML = `
    <div class="media"><div class="fallback"><span>${esc(emoji[0])}</span></div><img class="photo" alt="" decoding="async" referrerpolicy="no-referrer"></div>
    <div class="motes" aria-hidden="true">${motesHTML()}</div>
    <div class="shade"></div>
    ${stage}
    <div class="pause-ind">${ICON.play}</div>
    <aside class="rail">
      <button class="r-av" data-act="channel" aria-label="Open ${esc(who.ch)}">
        <span class="av">${esc(who.icon)}</span>
        ${a.mine ? '' : `<i class="follow ${S.follows[a.cat] ? 'on' : ''}" data-act="follow" role="button" aria-label="Follow">${S.follows[a.cat] ? '✓' : '+'}</i>`}
      </button>
      <button class="r-btn ${S.liked[a.id] ? 'on' : ''}" data-act="like" aria-label="Like"><span class="ic">${ICON.heart}</span><span>Like</span></button>
      <button class="r-btn" data-act="comments" aria-label="Comments"><span class="ic">${ICON.comment}</span><span class="cc">${nC || 'Notes'}</span></button>
      <button class="r-btn ${S.saved[a.id] ? 'on' : ''}" data-act="save" aria-label="Save"><span class="ic">${ICON.bookmark}</span><span>Save</span></button>
      <button class="r-btn" data-act="share" aria-label="Share"><span class="ic">${ICON.share}</span><span>Share</span></button>
    </aside>
    <footer class="meta">
      <button class="handle" data-act="channel">@${esc(who.handle)} <small>· ${esc(fmtDate(a.added))}</small></button>
      <p class="m-title" data-act="read">${esc(a.text[0] || '')}</p>
      <div class="m-row">
        <button class="chip" data-act="read">${ICON.book} Read</button>
        ${src ? `<a class="chip" href="${esc(src)}" target="_blank" rel="noopener">${ICON.ext} Source</a>` : ''}
        ${(a.tags || []).slice(0, 3).map(t => `<span class="chip tag">#${esc(t.replace(/\s+/g, ''))}</span>`).join('')}
      </div>
    </footer>
    ${fmt === 'video' ? `<div class="progress">${'<b><i></i></b>'.repeat(1 + a.text.length)}</div>` : ''}`;
  el.player = fmt === 'video' ? new VideoPlayer(el, a) : new CarouselPlayer(el, a);
  bindSlide(el, a);
  return el;
}
function hydrate(el) {
  if (el.hydrated) return;
  el.hydrated = true;
  imageFor(el.item).then(src => {
    if (!src) { el.classList.add('noimg'); return; }
    const img = $('.photo', el);
    img.onload = () => img.classList.add('ok');
    img.onerror = () => el.classList.add('noimg');
    img.src = src;
  });
}

function bindSlide(el, a) {
  let lastTap = 0, tapT;
  el.addEventListener('click', e => {
    unlockAudio();
    const act = e.target.closest('[data-act]');
    if (act) { e.preventDefault(); doAction(act.dataset.act, a, el); return; }
    if (e.target.closest('a,input,textarea')) return;
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapT); lastTap = 0;
      burst(el, e.clientX, e.clientY);
      if (!S.liked[a.id]) setLike(a, true);
    } else {
      lastTap = now;
      tapT = setTimeout(() => { if (el.classList.contains('active')) el.player.toggle(); }, 300);
    }
  });
}
function burst(el, x, y) {
  const r = el.getBoundingClientRect();
  const b = document.createElement('div');
  b.className = 'burst'; b.innerHTML = ICON.heart;
  b.style.left = (x - r.left) + 'px'; b.style.top = (y - r.top) + 'px';
  el.append(b); setTimeout(() => b.remove(), 900);
}

function doAction(act, a, el) {
  switch (act) {
    case 'like': setLike(a, !S.liked[a.id]); break;
    case 'save': setSave(a, !S.saved[a.id]); break;
    case 'comments': openComments(a); break;
    case 'share': openShare(a); break;
    case 'read': openReader(a); break;
    case 'follow': setFollow(a.cat, !S.follows[a.cat]); break;
    case 'channel': if (a.mine) { closeViewer(); go('profile'); } else openChannel(a.cat); break;
    case 'replay': el.player.start(); break;
    case 'next': el.feed?.next(); break;
  }
}
const slidesOf = id => $$(`.slide[data-id="${cssId(id)}"]`);
function pop(b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
function setLike(a, on) {
  if (on) S.liked[a.id] = Date.now(); else delete S.liked[a.id];
  affinity(a.cat, on ? 3 : -3);
  slidesOf(a.id).forEach(s => { const b = $('[data-act=like]', s); b.classList.toggle('on', on); if (on) pop(b); });
}
function setSave(a, on) {
  if (on) S.saved[a.id] = Date.now(); else delete S.saved[a.id];
  affinity(a.cat, on ? 4 : -2);
  slidesOf(a.id).forEach(s => { const b = $('[data-act=save]', s); b.classList.toggle('on', on); if (on) pop(b); });
  toast(on ? 'Saved to your collection' : 'Removed from your collection');
}
function setFollow(k, on) {
  if (on) { S.follows[k] = Date.now(); delete S.muted[k]; } else delete S.follows[k];
  affinity(k, on ? 3 : -2);
  $$(`.slide[data-cat="${k}"] .follow`).forEach(f => { f.classList.toggle('on', on); f.textContent = on ? '✓' : '+'; });
  $$(`[data-follow="${k}"]`).forEach(b => { b.classList.toggle('on', on); if (b.dataset.label !== 'no') b.textContent = on ? 'Following ✓' : 'Follow'; });
  toast(on ? `Following ${cat(k).ch}` : `Unfollowed ${cat(k).ch}`);
  folSource.reset();
  if (currentFeedTab === 'fol') loadFollowFeed(); else folFeed.loaded = false;
}

// ---------------------------------------------------------------- recommendations (avoid repeats)
function score(a) {
  const seen = S.seen[a.id] || 0;
  let s = seen ? -5 - seen * 2 : 3;               // already seen sinks far down
  if (S.learned[a.id]) s -= 2;
  s += Math.tanh((S.aff[a.cat] || 0) / 12) * 2.4; // your tastes (likes, saves, finished facts)
  if (S.follows[a.cat]) s += 0.9;
  if (S.muted[a.cat]) s -= 4;
  if (isNew(a)) s += 2.5;                          // fresh drops rise to the top
  if (a.mine && !seen) s += 0.5;
  return s + Math.random() * 1.8;                   // a bit of randomness for discovery
}
function pick(pool, n, lastCat) {
  const ranked = pool.map(a => [score(a), a]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  const out = []; let prev = lastCat, prev2 = null;
  while (out.length < n && ranked.length) {
    let i = ranked.findIndex(a => a.cat !== prev && a.cat !== prev2);
    if (i < 0 || i > 6) i = ranked.findIndex(a => a.cat !== prev);
    if (i < 0 || i > 6) i = 0;
    const a = ranked.splice(i, 1)[0];
    out.push(a); prev2 = prev; prev = a.cat;
  }
  return out;
}
function makeSource(filter) {
  return {
    used: new Set(), lastCat: null,
    reset() { this.used = new Set(); this.lastCat = null; },
    more(n = 6) {
      const all = allItems().filter(filter);
      if (!all.length) return [];
      let pool = all.filter(a => !this.used.has(a.id));
      if (!pool.length) { // everything shown: start over, avoiding the most recent ones
        this.used = new Set(S.hist.slice(0, Math.min(25, Math.floor(all.length / 2))));
        pool = all.filter(a => !this.used.has(a.id));
      }
      const out = pick(pool, n, this.lastCat);
      out.forEach(a => this.used.add(a.id));
      if (out.length) this.lastCat = out[out.length - 1].cat;
      return out;
    },
  };
}
const fySource = makeSource(() => true);
{ const base = fySource.more.bind(fySource); fySource.more = n => { const out = base(n); return EXT.interleave ? EXT.interleave(out) : out; }; }
const folSource = makeSource(a => !!S.follows[a.cat]);

// ---------------------------------------------------------------- feed
class Feed {
  constructor(el, source) {
    this.el = el; this.source = source; this.active = null; this.suspended = false;
    this.io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) this.activate(e.target); }, { root: el, threshold: 0.66 });
    this.near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { hydrate(e.target); this.near.unobserve(e.target); } }, { root: el, rootMargin: '200% 0px' });
  }
  clear() {
    this.deactivate();
    $$('.slide', this.el).forEach(s => { this.io.unobserve(s); this.near.unobserve(s); s.player?.stop(); });
    this.el.innerHTML = '';
  }
  load(list, start = 0) {
    this.clear();
    this.append(list);
    this.el.scrollTop = start * this.el.clientHeight;
  }
  append(list) {
    for (const a of list) {
      const s = renderSlide(a); s.feed = this;
      this.el.append(s); this.io.observe(s); this.near.observe(s);
    }
  }
  deactivate() {
    if (!this.active) return;
    const s = this.active;
    s.player.stop(); s.classList.remove('active'); clearTimeout(this.seenT);
    if (!s.item.kind && Date.now() - this.since < 2000 && !S.liked[s.item.id]) affinity(s.item.cat, -0.5); // skipped quickly
    this.active = null;
  }
  activate(s) {
    if (s === this.active) return;
    this.deactivate();
    this.active = s; this.since = Date.now();
    s.classList.add('active');
    if (!this.suspended) this.begin();
    if (this.source) {
      const slides = this.el.children;
      const idx = [...slides].indexOf(s);
      if (idx >= slides.length - 3) this.append(this.source.more(6));
      // keep memory low on long sessions: drop slides far behind you
      if (idx > 30) {
        const drop = [...slides].slice(0, idx - 12), h = this.el.clientHeight;
        drop.forEach(d => { this.io.unobserve(d); this.near.unobserve(d); d.player?.stop(); d.remove(); });
        this.el.scrollTop -= drop.length * h;
      }
    }
  }
  begin() {
    const s = this.active; if (!s) return;
    s.player.start();
    clearTimeout(this.seenT);
    if (!s.item.kind) this.seenT = setTimeout(() => { if (this.active === s && !this.suspended) markSeen(s.item); }, 1500);
    emit('slide', s.item, s);
  }
  suspend() { this.suspended = true; if (this.active) { this.active.player.stop(); clearTimeout(this.seenT); } }
  resume() { this.suspended = false; if (this.active) this.begin(); }
  next() { this.el.scrollBy({ top: this.el.clientHeight, behavior: 'smooth' }); }
  prev() { this.el.scrollBy({ top: -this.el.clientHeight, behavior: 'smooth' }); }
}

let fyFeed, folFeed, viewerFeed, currentView = 'feed', currentFeedTab = 'fy', viewerOpen = false;
const mainFeed = () => currentFeedTab === 'fy' ? fyFeed : folFeed;
function activePlayer() {
  if (viewerOpen) return viewerFeed.active?.player;
  if (currentView === 'feed') return mainFeed().active?.player;
  return null;
}
function activeFeed() { return viewerOpen ? viewerFeed : currentView === 'feed' ? mainFeed() : null; }

function loadFollowFeed() {
  folFeed.loaded = true;
  const follows = Object.keys(S.follows).filter(k => CATS[k]);
  if (!follows.length) {
    folFeed.clear();
    folFeed.el.innerHTML = `<div class="empty"><div class="empty-emoji">🧭</div><h2>No channels yet</h2><p>Follow channels to see only their facts here.</p>
      <div class="follow-list">${Object.entries(CATS).map(([k, c]) => `<button class="chip-btn" style="--c:${c.color}" data-follow="${k}" data-label="no">${c.icon} ${esc(c.ch)}</button>`).join('')}</div></div>`;
    $$('[data-follow]', folFeed.el).forEach(b => b.onclick = () => setFollow(b.dataset.follow, true));
    return;
  }
  folSource.reset();
  folFeed.load(folSource.more(8));
  if (currentView !== 'feed' || viewerOpen || currentFeedTab !== 'fol') folFeed.suspend();
}
function setFeedTab(t) {
  if (t === currentFeedTab) return;
  mainFeed().suspend();
  currentFeedTab = t;
  $$('.feed-tabs button').forEach(b => b.classList.toggle('on', b.dataset.ft === t));
  $('#feed-fy').classList.toggle('hidden', t !== 'fy');
  $('#feed-fol').classList.toggle('hidden', t !== 'fol');
  if (t === 'fol' && !folFeed.loaded) loadFollowFeed();
  mainFeed().resume();
}

// ---------------------------------------------------------------- navigation
function go(view) {
  $$('.sheet-wrap').forEach(w => w.close?.());
  currentView = view;
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + view));
  $$('#tabbar [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
  if (view === 'feed' && !viewerOpen) mainFeed().resume(); else { fyFeed.suspend(); folFeed.suspend(); }
  if (view === 'explore') renderExplore();
  if (view === 'library') renderLibrary();
  if (view === 'profile') renderProfile();
  if (view === 'create') renderCreate();
  if (EXT.views[view]) EXT.views[view]($('#view-' + view));
  emit('view', view);
}

function openViewer(list, id) {
  closePage(false);
  const start = Math.max(0, list.findIndex(a => a.id === id));
  fyFeed.suspend(); folFeed.suspend();
  viewerOpen = true;
  $('#viewer').classList.add('open'); $('#viewer').setAttribute('aria-hidden', 'false');
  viewerFeed.load(list, start);
}
function closeViewer() {
  if (!viewerOpen) return;
  viewerOpen = false;
  viewerFeed.clear();
  $('#viewer').classList.remove('open'); $('#viewer').setAttribute('aria-hidden', 'true');
  if (location.hash.startsWith('#/a/')) history.replaceState(null, '', location.pathname + location.search);
  if (currentView === 'feed' && !$('#page').classList.contains('open')) mainFeed().resume();
  emit('progress');
}
function openPage(html) {
  const p = $('#page');
  p.innerHTML = html; p.scrollTop = 0;
  p.classList.add('open'); p.setAttribute('aria-hidden', 'false');
  fyFeed.suspend(); folFeed.suspend();
  $('[data-close-page]', p)?.addEventListener('click', () => closePage(true));
  return p;
}
function closePage(resume) {
  const p = $('#page');
  if (!p.classList.contains('open')) return;
  p.classList.remove('open'); p.setAttribute('aria-hidden', 'true');
  if (resume && currentView === 'feed' && !viewerOpen) mainFeed().resume();
}

// ---------------------------------------------------------------- tiles
function tile(a, i = 0) {
  const c = cat(a.cat);
  const e = Array.isArray(a.emoji) && a.emoji[0] ? a.emoji[0] : c.icon;
  return `<button class="tile" style="--c:${c.color};--i:${i}" data-open="${esc(a.id)}">
    <div class="tbg" data-item="${esc(a.id)}" data-emoji="${esc(e)}"></div><span class="tc">${esc(e)}</span>
    ${S.learned[a.id] ? `<span class="seen">${ICON.check}</span>` : ''}
    <span class="tt">${esc(a.title)}</span></button>`;
}
function wireTiles(root, list) {
  $$('.tbg[data-item]', root).forEach(d => {
    const a = BYID.get(d.dataset.item) || list.find(x => x.id === d.dataset.item); if (!a) return;
    imageFor(a).then(src => { if (src) d.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`; else { d.classList.add('noimg'); d.textContent = d.dataset.emoji; } });
  });
  $$('[data-open]', root).forEach(b => b.onclick = () => openViewer(list, b.dataset.open));
}
const gridHTML = list => list.length ? `<div class="grid">${list.map(tile).join('')}</div>` : '';

// ---------------------------------------------------------------- Explore
let exploreQuery = '';
function renderExplore() {
  const v = $('#view-explore');
  if (!$('.search', v)) {
    v.innerHTML = `<div class="pad"><h1 class="title">Explore</h1>
      <label class="search">${ICON.search}<input type="search" placeholder="Country, era, animal, invention…" autocomplete="off" enterkeyhint="search"></label>
      <div id="ex-body"></div></div>`;
    let t;
    $('input', v).addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { exploreQuery = e.target.value; renderExploreBody(); }, 160); });
  }
  renderExploreBody();
}
function searchItems(q) {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  return allItems().filter(a => {
    const hay = norm([a.title, ...a.text, a.more, ...(a.tags || []), cat(a.cat).name, cat(a.cat).ch, a.wiki].join(' '));
    return terms.every(t => hay.includes(t));
  });
}
function renderExploreBody() {
  const body = $('#ex-body'); const q = exploreQuery.trim();
  if (q) {
    const res = searchItems(q);
    body.innerHTML = `<p class="results-info">${plural(res.length, 'result')} for “${esc(q)}”</p>${gridHTML(res) || '<div class="no-cmt">Nothing found. Try another word.</div>'}`;
    wireTiles(body, res); return;
  }
  const all = allItems();
  const fresh = [...all].filter(a => !a.mine).sort((x, y) => (y.added || '').localeCompare(x.added || '') || Math.random() - 0.5).slice(0, 12);
  const unseen = all.filter(a => !S.seen[a.id]).sort(() => Math.random() - 0.5).slice(0, 18);
  const tagCount = {};
  all.forEach(a => (a.tags || []).forEach(t => { tagCount[t] = (tagCount[t] || 0) + 1; }));
  const sugg = Object.entries(tagCount).sort((x, y) => y[1] - x[1]).slice(0, 28).map(x => x[0]).sort(() => Math.random() - 0.5).slice(0, 9);
  body.innerHTML = `
    <div class="suggest">${sugg.map(t => `<button class="chip-btn" data-q="${esc(t)}">#${esc(t)}</button>`).join('')}</div>
    <h3 class="sec">Channels</h3>
    <div class="cats">${Object.entries(CATS).map(([k, c], i) => {
      const n = all.filter(a => a.cat === k).length, seen = all.filter(a => a.cat === k && S.seen[a.id]).length;
      return `<button class="cat" style="--c:${c.color};--i:${i}" data-cat="${k}"><span class="e">${c.icon}</span><b>${esc(c.name)}</b><span>@${c.handle}</span>
        <small>${seen}/${n} seen</small><span class="bar"><i style="width:${n ? Math.round(seen / n * 100) : 0}%"></i></span></button>`;
    }).join('')}</div>
    <h3 class="sec">Latest facts</h3>
    <div class="hrow" id="ex-new">${fresh.map(tile).join('')}</div>
    <h3 class="sec">Not seen yet</h3>
    <div id="ex-unseen">${gridHTML(unseen) || '<div class="no-cmt">You’ve seen everything! New facts drop every 2–3 days.</div>'}</div>`;
  $$('.cat', body).forEach(b => b.onclick = () => openChannel(b.dataset.cat));
  $$('[data-q]', body).forEach(b => b.onclick = () => { const inp = $('#view-explore input'); inp.value = b.dataset.q; exploreQuery = b.dataset.q; renderExploreBody(); });
  wireTiles($('#ex-new', body), fresh);
  wireTiles($('#ex-unseen', body), unseen);
  emit('explore', body);
}

// ---------------------------------------------------------------- Channel page
function openChannel(k) {
  const c = cat(k);
  const list = allItems().filter(a => a.cat === k && !a.mine);
  const seen = list.filter(a => S.seen[a.id]).length;
  const p = openPage(`
    <div class="page-head"><button class="icon-btn" data-close-page aria-label="Back">${ICON.back}</button><b>${esc(c.ch)}</b></div>
    <div style="--c:${c.color}">
      <div class="ch-banner"><div class="motes" aria-hidden="true">${motesHTML()}</div></div>
      <div class="ch-info">
        <span class="av">${c.icon}</span>
        <h2>${esc(c.ch)}</h2><div class="h">@${c.handle} · ${esc(c.name)}</div>
        <div class="stats"><div><b>${list.length}</b><span>facts</span></div><div><b>${seen}</b><span>seen</span></div><div><b>${list.filter(a => S.learned[a.id]).length}</b><span>learned</span></div></div>
        <p class="bio">${esc(c.bio)}</p>
        <button class="btn ${S.follows[k] ? 'ghost' : 'accent'}" data-follow="${k}">${S.follows[k] ? 'Following ✓' : 'Follow'}</button>
      </div>
      <div class="pad" style="padding-top:20px">${gridHTML(list)}</div>
    </div>`);
  const fb = $('[data-follow]', p);
  fb.onclick = () => { setFollow(k, !S.follows[k]); fb.classList.toggle('accent', !S.follows[k]); fb.classList.toggle('ghost', !!S.follows[k]); };
  wireTiles(p, list);
}

// ---------------------------------------------------------------- Collection
let libTab = 'saved';
function renderLibrary() {
  const v = $('#view-library');
  const sorted = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([id]) => BYID.get(id)).filter(Boolean);
  const lists = { saved: sorted(S.saved), liked: sorted(S.liked), hist: S.hist.map(id => BYID.get(id)).filter(Boolean) };
  const empty = { saved: ['🔖', 'Tap “Save” on a fact to keep it here.'], liked: ['❤️', 'Facts you like will show up here.'], hist: ['🕰️', 'Your history is empty for now.'] };
  const list = lists[libTab];
  v.innerHTML = `<div class="pad"><h1 class="title">Collection</h1>
    <div class="seg">${[['saved', 'Saved', lists.saved.length], ['liked', 'Liked', lists.liked.length], ['hist', 'History', lists.hist.length]]
      .map(([k, l, n]) => `<button data-lt="${k}" class="${libTab === k ? 'on' : ''}">${l} · ${n}</button>`).join('')}</div>
    ${gridHTML(list) || `<div class="empty" style="height:auto;padding-top:50px"><div class="empty-emoji">${empty[libTab][0]}</div><p>${empty[libTab][1]}</p></div>`}</div>`;
  $$('[data-lt]', v).forEach(b => b.onclick = () => { libTab = b.dataset.lt; renderLibrary(); });
  wireTiles(v, list);
}

// ---------------------------------------------------------------- Profile
function isStandalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function applyPrefs() {
  const r = $('#app');
  r.style.setProperty('--ts', S.settings.textScale || 1);
  r.classList.toggle('calm', !!S.settings.calm);
}
function setRow(label, sub, ctl, id = '') { return `<div class="set"><label ${id ? `for="${id}"` : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</label>${ctl}</div>`; }
const sw = (id, on) => `<span class="switch"><input id="${id}" type="checkbox" ${on ? 'checked' : ''}><i></i></span>`;
function renderProfile() {
  const v = $('#view-profile');
  const learned = Object.keys(S.learned).length, seen = Object.keys(S.seen).length;
  const streak = (S.streak.last === dayStr(0) || S.streak.last === dayStr(-1)) ? S.streak.count : 0;
  const voices = Narrator.voices();
  const lastUpdate = META.updated ? fmtDate(META.updated) : '—';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const native = isNativeShell();
  const ts = S.settings.textScale || 1;
  v.innerHTML = `<div class="pad">
    <div class="me"><div class="avatar">${esc((S.name || '?')[0].toUpperCase())}</div>
      <div style="flex:1;min-width:0"><h2>${esc(S.name)} <button id="edit-name" aria-label="Edit name">${ICON.edit}</button></h2><div class="h">@${esc(S.handle)}</div></div>
      <button class="btn ghost sm" id="new-post">${ICON.plus} Post</button></div>
    <div id="pf-game"></div>
    <div class="kpis">
      <div class="kpi"><b>${seen}</b><span>seen</span></div>
      <div class="kpi"><b>${learned}</b><span>learned</span></div>
      <div class="kpi fire"><b>${streak}🔥</b><span>day streak</span></div>
      <div class="kpi"><b>${S.quiz.correct}</b><span>quiz right</span></div>
    </div>
    ${ios && !isStandalone() && !native ? `<div class="install"><b>📲 Install on your iPhone</b><span>In Safari, tap <em>Share</em> <span class="ios-share">⬆︎</span> then <em>Add to Home Screen</em>. Anekdot will open full-screen like a real app.</span></div>` : ''}
    <div id="pf-badges"></div>
    <h3 class="sec">Following</h3>
    <div class="chips">${Object.entries(CATS).map(([k, c]) => `<button class="chip-btn ${S.follows[k] ? 'on' : ''}" style="--c:${c.color}" data-follow="${k}" data-label="no">${c.icon} ${esc(c.ch)}</button>`).join('')}</div>
    <h3 class="sec">My posts · ${S.posts.length}</h3>
    ${gridHTML(S.posts.map(p => ({ ...p, mine: true }))) || '<div class="no-cmt" style="text-align:left;padding:0">Post your own fact with the Post button.</div>'}
    <h3 class="sec">Narration</h3>
    <div class="settings">
      ${TTS ? setRow('Narration', 'A voice reads each fact aloud', sw('s-voice', S.settings.voice), 's-voice')
        + setRow('Voice', '', `<select id="s-vname">${voices.length ? voices.map(vo => `<option ${Narrator.voice && vo.name === Narrator.voice.name ? 'selected' : ''}>${esc(vo.name)}</option>`).join('') : '<option>Default voice</option>'}</select>`, 's-vname')
        + setRow('Speed', `<span id="rate-v">×${S.settings.rate.toFixed(1)}</span>`, `<input id="s-rate" type="range" min="0.8" max="1.5" step="0.1" value="${S.settings.rate}">`, 's-rate')
        : setRow('Narration', 'Not available on this device', '')}
    </div>
    <h3 class="sec">Reading</h3>
    <div class="settings">
      ${setRow('Text size', '', `<div class="seg mini">${[[0.9, 'A'], [1, 'A'], [1.15, 'A']].map(([k, l], i) => `<button data-ts="${k}" class="${ts === k ? 'on' : ''}" style="font-size:${12 + i * 3}px">${l}</button>`).join('')}</div>`)}
      ${setRow('Auto-scroll', 'Move to the next fact when one ends', sw('s-auto', S.settings.auto), 's-auto')}
      ${setRow('Reduce motion', 'Calmer animations', sw('s-calm', S.settings.calm), 's-calm')}
      ${setRow('Haptics', 'Little vibrations on answers and rewards', sw('s-hap', S.settings.haptics), 's-hap')}
    </div>
    <h3 class="sec">Daily habit</h3>
    <div class="settings">
      ${setRow('Daily goal', 'Facts to learn each day', `<select id="s-goal">${[3, 5, 10, 15].map(n => `<option value="${n}" ${S.goal === n ? 'selected' : ''}>${n} facts</option>`).join('')}</select>`, 's-goal')}
      ${EXT.native?.canNotify ? setRow('Daily reminder', 'A gentle nudge for your Daily 5', `<select id="s-rem"><option value="">Off</option>${['08:00', '09:00', '12:30', '18:00', '20:00', '21:30'].map(t => `<option ${S.settings.reminder === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`, 's-rem') : ''}
      ${setRow('Music in videos', 'Soft background music in exported videos', sw('s-music', S.settings.music), 's-music')}
    </div>
    <h3 class="sec">Your data</h3>
    <div class="settings">
      ${setRow('Export', 'Download your likes, notes and progress', '<button class="btn ghost sm" id="s-export">Export</button>')}
      ${setRow('Import', 'Restore from an export file', '<label class="btn ghost sm">Import<input id="s-import" type="file" accept="application/json,.json" hidden></label>')}
      ${setRow('History', 'See already-viewed facts again', '<button class="btn ghost sm" id="s-reset">Clear</button>')}
      ${setRow('Reset everything', 'Start over from scratch', '<button class="btn danger sm" id="s-wipe">Reset</button>')}
    </div>
    <h3 class="sec">About</h3>
    <div class="settings links">
      <a class="set" href="${PUBLIC_URL}privacy.html" target="_blank" rel="noopener"><label>Privacy policy<small>No account, no tracking, everything stays on your device</small></label>${ICON.ext}</a>
      <a class="set" href="${PUBLIC_URL}support.html" target="_blank" rel="noopener"><label>Help &amp; support</label>${ICON.ext}</a>
      <button class="set" id="s-credits"><label>Credits &amp; licences<small>Images and texts from Wikipedia / Wikimedia Commons</small></label>${ICON.next}</button>
      <a class="set" href="${ISSUES_URL}?title=${encodeURIComponent('Feedback')}" target="_blank" rel="noopener"><label>Send feedback</label>${ICON.ext}</a>
    </div>
    <p class="about">Anekdot ${VERSION} · ${ITEMS.length} facts · last update: ${esc(lastUpdate)}<br>New facts every 2–3 days</p>
  </div>`;
  $('#edit-name').onclick = () => {
    const n = prompt('Your display name', S.name); if (n === null) return;
    const name = n.trim().slice(0, 24) || S.name;
    S.name = name; S.handle = norm(name).replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'me'; save(); renderProfile();
  };
  $('#new-post').onclick = () => go('create');
  $$('[data-follow]', v).forEach(b => b.onclick = () => setFollow(b.dataset.follow, !S.follows[b.dataset.follow]));
  wireTiles(v, S.posts.map(p => ({ ...p, mine: true })));
  if (TTS) {
    $('#s-voice').onchange = e => setVoice(e.target.checked);
    $('#s-vname').onchange = e => { S.settings.voiceName = e.target.value; save(); Narrator.pick(); unlockAudio(); Narrator.speak('This is my voice.'); };
    $('#s-rate').oninput = e => { S.settings.rate = +e.target.value; $('#rate-v').textContent = '×' + S.settings.rate.toFixed(1); save(); };
  }
  $$('[data-ts]', v).forEach(b => b.onclick = () => { S.settings.textScale = +b.dataset.ts; save(); applyPrefs(); $$('[data-ts]', v).forEach(x => x.classList.toggle('on', x === b)); });
  $('#s-auto').onchange = e => { S.settings.auto = e.target.checked; save(); };
  $('#s-calm').onchange = e => { S.settings.calm = e.target.checked; save(); applyPrefs(); };
  $('#s-hap').onchange = e => { S.settings.haptics = e.target.checked; save(); };
  $('#s-music').onchange = e => { S.settings.music = e.target.checked; save(); };
  $('#s-goal').onchange = e => { S.goal = +e.target.value; save(); emit('goal'); renderProfile(); };
  const rem = $('#s-rem'); if (rem) rem.onchange = async e => { S.settings.reminder = e.target.value; save(); const ok = await EXT.native.setReminder(S.settings.reminder); if (!ok && S.settings.reminder) { toast('Allow notifications in Settings'); } else toast(S.settings.reminder ? `Reminder set for ${S.settings.reminder}` : 'Reminder off'); };
  $('#s-export').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'anekdot', v: 1, exported: new Date().toISOString(), state: S }, null, 1)], { type: 'application/json' });
    (EXT.native?.shareFile || downloadBlob)(blob, `anekdot-backup-${dayStr(0)}.json`, 'Anekdot backup');
  };
  $('#s-import').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'anekdot' || !j.state) throw 0;
      if (!confirm('Replace your current progress with this backup?')) return;
      localStorage.setItem(LS, JSON.stringify(j.state)); location.reload();
    } catch { toast('That file is not an Anekdot backup'); }
  };
  $('#s-reset').onclick = () => {
    if (!confirm('Clear your history? Facts you’ve already seen can show up first again. Your likes and saved facts are kept.')) return;
    S.seen = {}; S.hist = []; S.aff = {}; save(); fySource.reset(); toast('History cleared'); renderProfile();
  };
  $('#s-wipe').onclick = () => {
    if (!confirm('Erase everything on this device: likes, saved facts, notes, posts, XP and badges? This cannot be undone.')) return;
    localStorage.removeItem(LS); location.reload();
  };
  $('#s-credits').onclick = openCredits;
  emit('profile', v);
}
function downloadBlob(blob, name) {
  const u = URL.createObjectURL(blob), l = document.createElement('a');
  l.href = u; l.download = name; document.body.append(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
function openCredits() {
  openSheet('Credits &amp; licences', `<div class="reader credits">
    <p><b>Facts</b> are written for Anekdot and checked against their sources. Every fact links to the Wikipedia article it’s based on.</p>
    <p><b>Photos</b> come from Wikipedia articles and Wikimedia Commons. Only freely licensed images are used (public domain or Creative Commons). The author and licence of each photo are shown under “Read” on every fact, with a link to the original file.</p>
    <p><b>“Go deeper” texts</b> are extracts from Wikipedia, available under the <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> licence.</p>
    <p><b>Fonts</b>: Fraunces and Inter (SIL Open Font License).</p>
    <p><b>Narration</b> uses your device’s built-in voices. Nothing is recorded or sent anywhere.</p>
    <p>Anekdot is not affiliated with the Wikimedia Foundation.</p></div>`);
}

// ---------------------------------------------------------------- Create
let draftImage = '';
function renderCreate() {
  const v = $('#view-create');
  if ($('.form', v)) return;
  v.innerHTML = `<div class="pad"><h1 class="title">New fact</h1>
    <form class="form" autocomplete="off">
      <div class="field"><label>Channel</label><div class="catpick">${Object.entries(CATS).map(([k, c], i) =>
        `<button type="button" class="chip-btn ${i === 0 ? 'on' : ''}" style="--c:${c.color}" data-pick="${k}">${c.icon} ${esc(c.name)}</button>`).join('')}</div></div>
      <div class="field"><label for="c-title">Hook</label><input id="c-title" type="text" maxlength="110" placeholder="e.g. Big Ben isn't the name of the tower" required></div>
      <div class="field"><label for="c-text">The fact</label><textarea id="c-text" maxlength="900" placeholder="Write 2 to 4 short sentences. Each sentence becomes a caption (or a card in a carousel)." required></textarea><div class="hint" id="c-count">0 sentences</div></div>
      <div class="field"><label for="c-more">Did you know? <span class="opt">(optional)</span></label><input id="c-more" type="text" maxlength="300" placeholder="A bonus detail, pinned in the notes"></div>
      <div class="field"><label for="c-emoji">Emojis <span class="opt">(optional)</span></label><input id="c-emoji" type="text" maxlength="20" placeholder="🦈 🌲 ⏳"></div>
      <div class="field"><label>Photo <span class="opt">(optional)</span></label>
        <label class="drop"><div class="thumb" id="c-thumb">${ICON.image}</div><span id="c-imgl">Pick a photo from your device</span><input id="c-img" type="file" accept="image/*" hidden></label></div>
      <div class="field"><label for="c-src">Source <span class="opt">(link, optional)</span></label><input id="c-src" type="url" placeholder="https://…"></div>
      <div class="field"><label>Format</label><div class="seg" style="margin:0"><button type="button" class="on" data-fmt="video">Narrated video</button><button type="button" data-fmt="carrousel">Photo carousel</button></div></div>
      <button class="btn accent wide" type="submit">Post</button>
      <p class="preview-note">Your post stays on this device and appears in your feed and profile.</p>
    </form></div>`;
  const f = $('.form', v);
  let pickedCat = 'history', fmt = 'video';
  $$('[data-pick]', f).forEach(b => b.onclick = () => { pickedCat = b.dataset.pick; $$('[data-pick]', f).forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-fmt]', f).forEach(b => b.onclick = () => { fmt = b.dataset.fmt; $$('[data-fmt]', f).forEach(x => x.classList.toggle('on', x === b)); });
  const split = t => t.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+(?=[A-Z"'‘“0-9])/).map(s => s.trim()).filter(Boolean);
  $('#c-text', f).oninput = e => { const n = split(e.target.value).length; $('#c-count').textContent = `${plural(n, 'sentence')}${n > 5 ? ' — 5 max recommended' : ''}`; };
  $('#c-img', f).onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { draftImage = await resizeImage(file, 1080, 0.8); $('#c-thumb').style.backgroundImage = `url(${draftImage})`; $('#c-thumb').innerHTML = ''; $('#c-imgl').textContent = file.name; }
    catch { toast('Couldn’t read that image'); }
  };
  f.onsubmit = e => {
    e.preventDefault();
    const title = $('#c-title', f).value.trim();
    const text = split($('#c-text', f).value);
    if (!title || !text.length) { toast('Add a hook and some text'); return; }
    let src = $('#c-src', f).value.trim();
    if (src && !/^https?:\/\//i.test(src)) src = '';
    const emoji = [...($('#c-emoji', f).value.match(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu) || [])].slice(0, 4);
    const post = { id: 'me-' + Date.now().toString(36), cat: pickedCat, format: fmt, emoji, title, text: text.slice(0, 6), more: $('#c-more', f).value.trim(), image: draftImage, source: src, tags: [], added: dayStr(0) };
    S.posts.unshift(post);
    if (!saveNow()) { S.posts.shift(); return; }
    reindex();
    draftImage = ''; v.innerHTML = '';
    toast('Posted!');
    go('profile');
    openViewer([{ ...post, mine: true }], post.id);
  };
}
function resizeImage(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(); };
    img.src = url;
  });
}
function deletePost(id) {
  S.posts = S.posts.filter(p => p.id !== id);
  delete S.liked[id]; delete S.saved[id]; delete S.comments[id];
  saveNow(); reindex();
  $$('.sheet-wrap').forEach(w => w.close?.());
  closeViewer();
  slidesOf(id).forEach(s => { s.player?.stop(); s.remove(); });
  toast('Post deleted');
  if (currentView === 'profile') renderProfile();
}

// ---------------------------------------------------------------- sheets (notes, reader, share)
function openSheet(title, body, foot = '', color) {
  const w = document.createElement('div');
  w.className = 'sheet-wrap';
  if (color) w.style.setProperty('--c', color);
  w.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="grab"></div>
    <div class="sh-head"><h3>${title}</h3><button class="icon-btn" data-x aria-label="Close">${ICON.close}</button></div>
    <div class="sh-body">${body}</div>${foot ? `<div class="sh-foot">${foot}</div>` : ''}</div>`;
  $('#sheets').append(w);
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('open')));
  w.close = () => { w.classList.remove('open'); setTimeout(() => w.remove(), 300); };
  $('.sheet-bg', w).onclick = w.close; $('[data-x]', w).onclick = w.close;
  // swipe down to close
  const sh = $('.sheet', w); let y0 = null;
  sh.addEventListener('touchstart', e => { if (e.target.closest('.sh-body') && $('.sh-body', w).scrollTop > 0) return; if (e.target.closest('input,textarea')) return; y0 = e.touches[0].clientY; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (d > 0) sh.style.transform = `translateY(${d}px)`; }, { passive: true });
  sh.addEventListener('touchend', e => { if (y0 === null) return; const d = e.changedTouches[0].clientY - y0; y0 = null; sh.style.transform = ''; if (d > 90) w.close(); });
  return w;
}

function openComments(a) {
  const who = chOf(a);
  const render = () => {
    const list = S.comments[a.id] || [];
    return `${a.more ? `<div class="cmt pinned"><span class="av" style="--c:${cat(a.cat).color}">${esc(who.icon)}</span><div style="flex:1">
        <div class="who"><b>@${esc(who.handle)}</b><span class="pin-tag">📌 Pinned · Did you know?</span></div><p>${esc(a.more)}</p></div></div>` : ''}
      ${list.length ? list.map((c, i) => `<div class="cmt"><span class="me-av">${esc((c.name || '?')[0].toUpperCase())}</span><div style="flex:1">
        <div class="who"><b>${esc(c.name)}</b><span>${ago(c.ts)}</span><button class="del" data-del="${i}">Delete</button></div><p>${esc(c.text)}</p></div></div>`).join('')
        : '<div class="no-cmt">No notes yet. Did you already know this one?</div>'}`;
  };
  const n = () => (S.comments[a.id] || []).length;
  const w = openSheet(`Notes · ${n()}`, render(),
    `<input type="text" maxlength="400" placeholder="Add a note…" aria-label="Your note"><button class="send" aria-label="Send">${ICON.send}</button>`, cat(a.cat).color);
  const body = $('.sh-body', w), input = $('.sh-foot input', w);
  const refresh = () => {
    body.innerHTML = render(); $('.sh-head h3', w).textContent = `Notes · ${n()}`;
    slidesOf(a.id).forEach(s => { $('.cc', s).textContent = n() || 'Notes'; });
    $$('[data-del]', body).forEach(b => b.onclick = () => { S.comments[a.id].splice(+b.dataset.del, 1); save(); refresh(); });
  };
  const send = () => {
    const t = input.value.trim(); if (!t) return;
    (S.comments[a.id] = S.comments[a.id] || []).push({ text: t, ts: Date.now(), name: S.name });
    affinity(a.cat, 2); save(); input.value = ''; refresh(); body.scrollTop = body.scrollHeight;
  };
  $('.send', w).onclick = send;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  refresh();
}

function openReader(a) {
  const c = cat(a.cat), src = sourceUrl(a);
  const e = Array.isArray(a.emoji) ? a.emoji.join(' ') : c.icon;
  const reg = REGIONS[a.region];
  const w = openSheet(`${c.icon} ${esc(c.name)}`, `<div class="reader">
      <div class="r-hero"><div class="r-img"></div><div class="reader-emoji">${esc(e)}</div></div>
      <div class="r-credit"></div>
      <div class="r-tags">${a.year != null ? `<span>🕰️ ${esc(fmtYear(a.year))}</span>` : ''}${reg ? `<span>${reg[1]} ${esc(reg[0])}</span>` : ''}<span>⏱️ ${Math.max(1, Math.round(nWords([a.title, ...a.text, a.more].join(' ')) / 3.3))} s read</span></div>
      <h2>${esc(a.title)}</h2>
      ${a.text.map(t => `<p>${wordsHTML(t, 0)}</p>`).join('')}
      ${a.more ? `<blockquote><b>💡 Did you know?</b><br>${esc(a.more)}</blockquote>` : ''}
      <div class="src">
        ${TTS ? `<button class="pill" data-listen>${ICON.volOn} Listen</button>` : ''}
        ${src ? `<a class="pill" href="${esc(src)}" target="_blank" rel="noopener">${ICON.ext} ${a.source ? 'Source' : 'Wikipedia'}</a>` : ''}
        <button class="pill" data-share>${ICON.share} Share</button>
        ${a.mine ? `<button class="pill" data-delpost style="color:#ff8a87">Delete</button>` : ''}
      </div>
      ${a.wiki && !a.mine ? `<div class="deeper"><button class="btn ghost wide" data-deeper>🔎 Go deeper</button></div>` : ''}
      <div class="related"></div>
      <p class="r-foot">Posted ${esc(fmtDate(a.added))}${(a.tags || []).length ? ' · ' + a.tags.map(t => '#' + esc(t.replace(/\s+/g, ''))).join(' ') : ''}
        ${a.mine ? '' : `<br><a href="${reportUrl(a)}" target="_blank" rel="noopener">Spotted a mistake? Tell us</a>`}</p>
    </div>`, '', c.color);
  $('[data-share]', w).onclick = () => { w.close(); openShare(a); };
  const d = $('[data-delpost]', w); if (d) d.onclick = () => { if (confirm('Delete this post?')) deletePost(a.id); };
  const li = $('[data-listen]', w);
  if (li) li.onclick = () => { unlockAudio(); const p = activePlayer(); p?.pause(true); Narrator.speak([a.title, ...a.text, a.more].filter(Boolean).join('. ')); li.innerHTML = `${ICON.volOn} Playing…`; };
  const close0 = w.close; w.close = () => { Narrator.stop(); close0(); };
  imageFor(a).then(u => { if (u) { const im = $('.r-img', w); im.style.backgroundImage = `url("${u.replace(/"/g, '%22')}")`; im.parentElement.classList.add('has'); } });
  if (a.wiki && !a.mine) imageCredit(a.wiki).then(cr => { if (cr) $('.r-credit', w).innerHTML = `Photo: ${esc(cr.artist || 'Unknown')} · ${esc(cr.license || 'see file')} · <a href="${esc(cr.url)}" target="_blank" rel="noopener">Wikimedia Commons</a>`; });
  const dp = $('[data-deeper]', w);
  if (dp) dp.onclick = async () => {
    dp.disabled = true; dp.textContent = 'Loading…';
    const x = await wikiSummary(a.wiki);
    $('.deeper', w).innerHTML = x ? `<h4>From Wikipedia · ${esc(x.title)}</h4><p>${esc(x.extract)}</p><p class="lic">Text from <a href="${esc(src)}" target="_blank" rel="noopener">Wikipedia</a>, CC BY-SA 4.0 · <a href="${esc(src)}" target="_blank" rel="noopener">Continue reading →</a></p>`
      : '<p class="lic">Couldn’t reach Wikipedia. Check your connection.</p>';
  };
  const rel = related(a, 6);
  if (rel.length) { const r = $('.related', w); r.innerHTML = `<h3 class="sec">More like this</h3><div class="hrow">${rel.map(tile).join('')}</div>`; wireTiles(r, rel); $$('[data-open]', r).forEach(b => b.addEventListener('click', () => w.close())); }
}
const reportUrl = a => `${ISSUES_URL}?title=${encodeURIComponent(`Mistake in ${a.id}`)}&body=${encodeURIComponent(`Fact: ${a.id} — ${a.title}\n\nWhat's wrong:\n\nSource (if you have one):\n`)}`;
function related(a, n) {
  const tags = new Set(a.tags || []);
  return allItems().filter(x => x.id !== a.id && !x.mine)
    .map(x => [(x.tags || []).filter(t => tags.has(t)).length * 3 + (x.cat === a.cat ? 2 : 0) + (x.region && x.region === a.region ? 1 : 0) + (a.year != null && x.year != null && Math.abs(a.year - x.year) < 40 ? 1 : 0) + Math.random(), x])
    .sort((p, q) => q[0] - p[0]).slice(0, n).map(p => p[1]);
}
const WCACHE = {};
async function wikiSummary(title) {
  if (WCACHE['s:' + title]) return WCACHE['s:' + title];
  try {
    const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')) + '?redirect=true');
    if (!r.ok) return null; const j = await r.json();
    return (WCACHE['s:' + title] = { title: j.title, extract: j.extract });
  } catch { return null; }
}
async function imageCredit(title) {
  if (WCACHE['c:' + title] !== undefined) return WCACHE['c:' + title];
  try {
    const api = 'https://en.wikipedia.org/w/api.php?format=json&origin=*&action=query&redirects=1&';
    const j = await (await fetch(api + 'prop=pageimages&piprop=name&titles=' + encodeURIComponent(title))).json();
    const name = Object.values(j.query?.pages || {})[0]?.pageimage; if (!name) return (WCACHE['c:' + title] = null);
    const k = await (await fetch(api + 'prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName&titles=' + encodeURIComponent('File:' + name))).json();
    const md = Object.values(k.query?.pages || {})[0]?.imageinfo?.[0]?.extmetadata || {};
    const strip = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return d.textContent.replace(/\s+/g, ' ').trim().slice(0, 80); };
    return (WCACHE['c:' + title] = { artist: strip(md.Artist?.value), license: strip(md.LicenseShortName?.value), url: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(name) });
  } catch { return null; }
}

function shareText(a) { return `${a.title}\n\n${a.text.join(' ')}\n\n— via Anekdot`; }
function shareLink(a) { return a.mine ? '' : PUBLIC_URL + '#/a/' + encodeURIComponent(a.id); }
async function copy(t, msg) {
  try { await navigator.clipboard.writeText(t); toast(msg); }
  catch { const ta = document.createElement('textarea'); ta.value = t; document.body.append(ta); ta.select(); try { document.execCommand('copy'); toast(msg); } catch { toast('Couldn’t copy'); } ta.remove(); }
}
function openShare(a) {
  const link = shareLink(a);
  const studio = EXT.studio && !a.kind;
  const w = openSheet('Share', `<div class="share-grid">
      ${studio ? `<button data-s="video"><span class="ic grad">🎬</span>Video</button><button data-s="story"><span class="ic grad">🖼️</span>Story image</button>` : ''}
      ${navigator.share || EXT.native?.isNative ? `<button data-s="native"><span class="ic">${ICON.share}</span>Share…</button>` : ''}
      ${link ? `<button data-s="link"><span class="ic">${ICON.link}</span>Copy link</button>` : ''}
      <button data-s="text"><span class="ic">${ICON.copy}</span>Copy text</button>
      ${studio ? `<button data-s="square"><span class="ic grad">◻️</span>Square post</button>` : ''}
    </div>
    ${a.mine ? '' : `<div class="share-more">
      <button data-s="mute">🙈 Show less ${esc(cat(a.cat).name)}</button>
      <a href="${reportUrl(a)}" target="_blank" rel="noopener" data-s="report">🚩 Report a mistake</a></div>`}`);
  $$('[data-s]', w).forEach(b => b.onclick = async e => {
    const s = b.dataset.s; if (s !== 'report') e.preventDefault(); w.close();
    if (['native', 'link', 'text', 'video', 'story', 'square'].includes(s)) { S.stats.shared++; save(); emit('shared', a, s); }
    if (s === 'native') {
      const data = { title: a.title, text: shareText(a), ...(link ? { url: link } : {}) };
      if (EXT.native?.isNative) EXT.native.shareText(data); else { try { await navigator.share(data); } catch {} }
    }
    if (s === 'link') copy(link, 'Link copied');
    if (s === 'text') copy(shareText(a) + (link ? '\n' + link : ''), 'Fact copied');
    if (s === 'video') EXT.studio.video(a);
    if (s === 'story') EXT.studio.image(a, 'story');
    if (s === 'square') EXT.studio.image(a, 'square');
    if (s === 'mute') { S.muted[a.cat] = Date.now(); affinity(a.cat, -8); toast(`You’ll see less ${cat(a.cat).name}`); }
  });
}

let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2000); }

// ---------------------------------------------------------------- boot
function wireChrome() {
  $$('[data-icon]').forEach(e => { e.innerHTML = ICON[e.dataset.icon] || ''; });
  $$('#tabbar [data-view]').forEach(b => b.onclick = () => { unlockAudio(); closeViewer(); closePage(false); go(b.dataset.view); });
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $$('.feed-tabs button').forEach(b => b.onclick = () => setFeedTab(b.dataset.ft));
  $('#btn-sound').onclick = () => { if (!audioUnlocked) { S.settings.voice = true; unlockAudio(); save(); } else setVoice(!S.settings.voice); };
  $('#sound-hint').onclick = () => unlockAudio();
  $('#viewer-back').onclick = closeViewer;
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select')) return;
    const f = activeFeed();
    if (e.key === 'Escape') { if ($('.sheet-wrap.open')) $$('.sheet-wrap').forEach(w => w.close?.()); else if (viewerOpen) closeViewer(); else closePage(true); return; }
    if ($('.sheet-wrap.open') || !f) return;
    unlockAudio();
    const a = f.active?.item, p = f.active?.player;
    if (['ArrowDown', 'j', 'PageDown'].includes(e.key)) { e.preventDefault(); f.next(); }
    else if (['ArrowUp', 'k', 'PageUp'].includes(e.key)) { e.preventDefault(); f.prev(); }
    else if (e.key === ' ') { e.preventDefault(); p?.toggle(); }
    else if (e.key === 'l' && a && !a.kind) setLike(a, !S.liked[a.id]);
    else if (e.key === 's' && a && !a.kind) setSave(a, !S.saved[a.id]);
    else if (e.key === 'm') setVoice(!S.settings.voice);
    else if (e.key === 'ArrowRight' && p instanceof CarouselPlayer) p.goto(p.idx + 1);
    else if (e.key === 'ArrowLeft' && p instanceof CarouselPlayer) p.goto(Math.max(0, p.idx - 1));
  });
  document.addEventListener('visibilitychange', () => {
    const f = activeFeed(); if (!f) return;
    if (document.hidden) f.suspend(); else f.resume();
  });
}

// ---------------------------------------------------------------- public API for js/*.js features
const AK = window.AK = {
  $, $$, esc, norm, dayStr, fmtDate, fmtYear, plural, rnd, wordsHTML, estimate, ICON, CATS, REGIONS, cat, S, save, saveNow,
  on, emit, EXT, PUBLIC_URL, VERSION,
  get META() { return META; }, get ITEMS() { return ITEMS; }, get BYID() { return BYID; },
  allItems, imageFor, sourceUrl, Narrator, unlockAudio, markLearned, markSeen, affinity, confetti, motesHTML, countUp,
  openSheet, openPage, closePage, openViewer, closeViewer, openReader, openShare, openChannel, toast, tile, wireTiles, gridHTML,
  go, setFollow, renderProfile, related, downloadBlob, isNativeShell, activePlayer, activeFeed,
  get viewerOpen() { return viewerOpen; }, get currentView() { return currentView; },
  haptic(kind = 'light') { if (!S.settings.haptics) return; if (EXT.native?.haptic) EXT.native.haptic(kind); else if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(kind === 'success' ? [12, 40, 18] : kind === 'error' ? [30, 30, 30] : 8); },
};
(window.AKP || []).forEach(fn => { try { fn(AK); } catch (e) { console.error('feature failed', e); } });

async function boot() {
  applyPrefs();
  wireChrome();
  fyFeed = new Feed($('#feed-fy'), fySource);
  folFeed = new Feed($('#feed-fol'), folSource);
  viewerFeed = new Feed($('#viewer-feed'), null);
  updateSoundUI();
  try { await loadData(); }
  catch (e) {
    $('#splash').innerHTML = `<div class="logo">Anek<span>dot</span></div><p style="max-width:280px;text-align:center">Couldn’t load the facts.<br>Check your internet connection and try again.</p><button class="btn accent" id="retry" style="margin-top:14px">Try again</button>`;
    $('#retry').onclick = () => location.reload();
    return;
  }
  prefetchImages();
  emit('data');
  const first = !S.onboarded && EXT.onboard;
  if (first) fyFeed.suspended = true;
  fyFeed.load(fySource.more(8));
  setTimeout(() => $('#splash').classList.add('out'), 500);
  if (first) EXT.onboard(() => { fySource.reset(); fyFeed.suspended = false; fyFeed.load(fySource.more(8)); });
  const m = location.hash.match(/^#\/a\/(.+)$/);
  if (m) {
    const a = BYID.get(decodeURIComponent(m[1]));
    if (a) openViewer([a, ...fySource.more(6).filter(x => x.id !== a.id)], a.id);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isNativeShell()) navigator.serviceWorker.register('sw.js').catch(() => {});
  emit('ready');
}
boot();
})();
