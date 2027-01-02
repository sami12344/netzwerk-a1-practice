import {
  resolveRange, blocks, nextRange, evaluate, headword, pad, MODE_LABEL, TOTAL_ENTRIES, LANGS, availableLangs, meaning, isRtl, whyWrong,
} from './engine.js';
import { BOOKS, partOfPage, partLabel } from './layout.js';
import { pickVoice, spokenUrl } from './voice.js';

// ================================================================== basics
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const local = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const typing = (ev) => !!(ev.target && ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable="true"]'));
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const fmtDate = (s) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const loading = (t = 'Loading…') => `<div class="loading"><span class="spinner"></span>${esc(t)}</div>`;

function guessLang() {
  for (const tag of navigator.languages || [navigator.language || 'en']) {
    const c = String(tag).slice(0, 2).toLowerCase();
    if (LANGS.some((l) => l.code === c)) return c;
  }
  return 'en';
}
const saved = local.get('nw.prefs', {});
const app = {
  config: null, user: null, vocab: null, byId: new Map(), chapters: [], dash: null, today: null, gsiReady: false, keys: null,
  langCodes: ['en', 'bn'],
  prefs: { lang: saved.lang || guessLang(), theme: saved.theme || 'system', goal: Number(saved.goal) || 20 },
};
const lang = () => (app.langCodes.includes(app.prefs.lang) ? app.prefs.lang : 'en');
const langInfo = (c) => LANGS.find((l) => l.code === c) || LANGS[0];

// ================================================================== icons
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  learn: '<rect x="3" y="6" width="14" height="15" rx="2.5"/><path d="M7 3h11.5A2.5 2.5 0 0 1 21 5.5V17"/>',
  test: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  library: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  vol: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  flame: '<path d="M12 22c4 0 7-2.7 7-7 0-3.5-2.2-5.6-4-7.5-.4 2-1.4 3.2-2.6 3.7C12.8 8.6 12 5.4 9.5 2.5 9.3 6 5 8.6 5 14.5 5 19 8 22 12 22z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  type: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2"/><path d="M21 3v6h-6M3 21v-6h6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  ext: '<path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  brain: '<path d="M9 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 1 5 3 3 0 0 0 4 4 3 3 0 0 0 3-1V4a3 3 0 0 0-3-1z"/><path d="M15 3a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-1 5 3 3 0 0 1-4 4 3 3 0 0 1-3-1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  marker: '<path d="m9 11 6-7 5 5-7 6z"/><path d="m9 11-3 3 4 4 3-3M6 14l-3 6 7-2"/>', eraser: '<path d="m7 21-4.3-4.3a1.5 1.5 0 0 1 0-2.1L13.6 3.7a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L10 21z"/><path d="M21 21H7M8 9l7 7"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M19 16v5M16.5 18.5h5"/>', timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>', cup: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3 4.5v14c4 0 7 .5 9 2 2-1.5 5-2 9-2v-14c-4 0-7 .5-9 2z"/><path d="M12 6.5v14"/>', ear: '<path d="M7 9a5 5 0 0 1 10 0c0 4-4 4.5-4 8a3 3 0 0 1-5.5 1.7"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1.5-1.5 2-1.5 3"/>', loop: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const icon = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;

// ================================================================== API
async function api(method, url, body) {
  const payload = body ? JSON.stringify(body) : undefined;
  const res = await fetch(url, {
    method, credentials: 'same-origin', keepalive: method !== 'GET' && (payload || '').length < 60000,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: payload,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) { const err = new Error((data && data.error) || res.statusText); err.status = res.status; err.until = data?.until; throw err; }
  return data;
}
async function ensureDash(force = false) {
  if (!app.dash || force) {
    app.dash = await api('GET', `/api/dashboard?tz=${new Date().getTimezoneOffset()}`);
    app.today = app.dash.days[dayKey(new Date())] || 0;
  }
  return app.dash;
}

// ================================================================== preferences (device + account)
function applyTheme() {
  const t = app.prefs.theme, root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
}
function setPrefs(patch) {
  Object.assign(app.prefs, patch);
  local.set('nw.prefs', app.prefs);
  applyTheme();
  if (app.user) api('PUT', '/api/prefs', patch).catch(() => {});
  renderTop();
}

// ================================================================== audio
let speakAudio = null;
function stopSpeaking() { try { speechSynthesis.cancel(); } catch { /* unsupported */ } if (speakAudio) { speakAudio.pause(); speakAudio = null; } }
/** German speech: a German voice of this device if there is one, otherwise spoken audio from Google Translate. */
function speak(text, rate = 0.92) {
  document.dispatchEvent(new Event('nw:sound')); // the reading voice of the book makes room
  stopSpeaking();
  const voice = pickVoice();
  const own = () => { if (!('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = rate; if (voice) u.voice = voice; speechSynthesis.speak(u); };
  if (voice || text.length > 190) { own(); return; }
  const a = new Audio(spokenUrl(text)); speakAudio = a; a.playbackRate = rate < 0.8 ? 0.75 : 1; a.preservesPitch = true;
  let fell = false; const fb = () => { if (!fell && speakAudio === a) { fell = true; own(); } }; a.addEventListener('error', fb); a.play().catch(fb);
}
function listen(entry) {
  if (!entry.audio) { speak(entry.spoken); return; }
  document.dispatchEvent(new Event('nw:sound'));
  const a = new Audio(entry.audio);
  let fell = false;
  const fallback = () => { if (!fell) { fell = true; speak(entry.spoken); } };
  a.addEventListener('error', fallback);
  a.play().catch(fallback);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-listen]');
  if (b) {
    ev.preventDefault(); ev.stopPropagation();
    const e = app.byId.get(Number(b.dataset.listen));
    if (e) listen(e);
    b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 600);
    return;
  }
  if (ev.target.closest('[data-reload]')) { location.reload(); return; }
  const s = ev.target.closest('[data-say]');
  if (s) { ev.preventDefault(); ev.stopPropagation(); speak(s.dataset.say); s.classList.add('pulse'); setTimeout(() => s.classList.remove('pulse'), 600); }
}, true);

// ================================================================== little delights (all respect reduced motion)
function toast(html, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.innerHTML = html;
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400); return t;
}
function xpPop(text, anchor) {
  if (calm()) return;
  const r = (anchor || $('#qcard') || view).getBoundingClientRect();
  const p = document.createElement('div');
  p.className = 'xp-pop'; p.textContent = text;
  p.style.left = `${r.left + r.width / 2}px`; p.style.top = `${Math.max(70, r.top + 10)}px`;
  document.body.append(p);
  setTimeout(() => p.remove(), 1000);
}
function confetti() {
  if (calm()) return;
  const c = document.createElement('canvas');
  c.id = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  c.style.width = '100%'; c.style.height = '100%';
  document.body.append(c);
  const ctx = c.getContext('2d');
  const cols = ['#1b1a18', '#c8102e', '#ffc61a'];
  const ps = Array.from({ length: 170 }, () => ({
    x: c.width * (0.3 + Math.random() * 0.4), y: c.height * 0.38, vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 15 - 5) * dpr,
    w: (5 + Math.random() * 6) * dpr, h: (8 + Math.random() * 8) * dpr, col: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35,
  }));
  const t0 = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of ps) {
      p.vy += 0.42 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (t - t0 < 2800) requestAnimationFrame(frame); else c.remove();
  })(t0);
}
function buzz(ms = 12) { try { if (navigator.vibrate && !calm()) navigator.vibrate(ms); } catch { /* unsupported */ } }
function animateIn(root = view) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('[data-p]', root).forEach((el) => el.style.setProperty('--p', el.dataset.p));
    $$('[data-w]', root).forEach((el) => { el.style.width = `${el.dataset.w}%`; });
    $$('[data-count]', root).forEach((el) => {
      const to = Number(el.dataset.count);
      if (calm() || to < 3) { el.textContent = to.toLocaleString(); return; }
      const t0 = performance.now(), dur = 900;
      (function step(t) {
        const k = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - (1 - k) ** 3));
        el.textContent = v.toLocaleString();
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }));
}

// ================================================================== rendering helpers
const artWrap = (t) => t.replace(/^(der|die|das)((?:\/(?:der|die|das))*)(?=\s)/, (m, a) => `<b class="art-${a}">${m}</b>`);
const deHtml = (line) => artWrap(esc(line));
const langOf = (e, code) => (code === 'en' || code === 'bn' || (e.m && e.m[code]) ? code : 'en');
const textIn = (code, text, cls = '') => `<span${cls ? ` class="${cls}"` : ''} lang="${code}"${isRtl(code) ? ' dir="rtl"' : ''}>${esc(text)}</span>`;
const mean = (e, code = lang(), cls = '') => textIn(langOf(e, code), meaning(e, langOf(e, code)), cls);
/** Study status of a card. Studied means: the learner pressed "I know this", or answered it right in a test without peeking. The newest of both counts. */
function cardState(id) {
  const c = app.cards; if (!c) return 'new';
  const custom = String(id).startsWith('c:'), m = c.manual[custom ? id : `v:${id}`], a = custom ? null : c.auto[id];
  const x = m && (!a || m.at >= a.at) ? m : a;
  return x ? x.status : 'new';
}
async function loadCards(force) { if (!app.cards || force) app.cards = await api('GET', '/api/cards'); return app.cards; }
/** The reason under a wrong answer, in English and for Bengali learners in Bengali too. */
export const whyHtml = (w) => (w ? ` ${esc(w.en)}${lang() === 'bn' ? `<br><span lang="bn">${esc(w.bn)}</span>` : ''}` : '');
const STATE = { new: ['', 'not studied'], studied: ['good', 'studied'], revise: ['warn', 'needs revision'] };
const statePill = (id) => { const k = cardState(id), [c, t] = STATE[k]; return `<span class="pill ${c}" data-state="${k}">${k === 'studied' ? icon('check', 12) : k === 'revise' ? icon('loop', 12) : ''} ${t}</span>`; };
/** A word saved from a book, in the shape of a course card. */
const wordCard = (w) => ({ custom: true, id: `c:${w.id}`, chapter: 0, page: '', de: `${w.article ? `${w.article} ` : ''}${w.lemma.replace(/\|/g, '')}${w.plural ? `\nPlural · ${w.plural}` : w.number ? `\n${w.number}` : ''}`, pron: w.pron, bn: w.bn, en: w.en, ctx: w.from ? `Saved from ${w.from}` : 'Saved word', ex: w.ex || '', spoken: `${w.article ? `${w.article} ` : ''}${w.lemma.replace(/\|/g, '')}`, audio: null });
const listenBtn = (e, cls = '') => (e.custom ? `<button class="listen ${cls}" data-say="${esc(e.spoken)}" aria-label="Listen: ${esc(e.spoken)}">${icon('vol')}</button>` : `<button class="listen ${cls}" data-listen="${e.id}" aria-label="Listen: ${esc(e.spoken)}">${icon('vol')}</button>`);
const refText = (e) => (e.custom ? 'My words' : `Kapitel ${e.chapter}, S. ${e.page}`);
/** Which books are attached to this account: { kb: { attached, pages, version }, ub: … }. Asked once per visit. */
async function loadBooks() { if (!app.books) app.books = await api('GET', '/api/books'); return app.books; }
const chapterOf = (id) => app.chapters.find((c) => id >= c.first && id <= c.last) || app.chapters[0];

// Labelled, boxed rows (SAY · PLURAL · meaning · ENGLISH · USE · EXAMPLE), one line between each, like the printed cards.
const fieldsHtml = (rows) => `<dl class="fields">${rows.map(([k, v, cls = '']) => `<div class="f ${cls}"><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function plRows(e) {
  return e.de.split('\n').slice(1).map((line) => {
    const [k, ...rest] = line.split(' · ');
    const val = rest.join(' · ');
    return ['Plural', `<span lang="de">${k === 'Plural' && val ? `<b class="art-pl">${esc(val)}</b>` : val ? `${esc(k)}: <b class="art-pl">${esc(val)}</b>` : esc(k)}</span>`];
  });
}
const sayRow = (e) => ['Say', esc(e.pron)];
const meanRow = (e, L) => [langInfo(langOf(e, L)).native, mean(e, L), 'is-mean'];
const exRow = (e) => ['Example', `<span lang="de">${esc(e.ex)}</span><button class="listen small" data-say="${esc(e.ex)}" aria-label="Listen to the example">${icon('vol')}</button>`, 'is-ex'];
function vcard(e) {
  const L = lang();
  const rows = [sayRow(e), ...plRows(e), meanRow(e, L)];
  if (L !== 'en') rows.push(['English', esc(e.en)]);
  rows.push(['Use', esc(e.ctx), 'is-use']); if (e.ex) rows.push(exRow(e));
  return `<article class="vcard">
    <div class="top"><span class="num">${e.custom ? 'My word' : pad(e.id)}</span><span class="ref">${refText(e)}${e.exercise ? `, ${esc(e.exercise)}` : ''}</span>
      ${app.cards ? statePill(e.id) : ''}
      ${listenBtn(e, 'small')}</div>
    <div class="de" lang="de">${deHtml(headword(e))}</div>
    ${fieldsHtml(rows)}
    ${app.cards ? `<div class="row vst"><button class="link small" data-setst="studied" data-card="${esc(e.id)}">I know this</button><button class="link small" data-setst="revise" data-card="${esc(e.id)}">Needs revision</button>${cardState(e.id) !== 'new' ? `<button class="link small" data-setst="new" data-card="${esc(e.id)}">Not studied</button>` : ''}${e.custom ? `<span class="grow"></span><button class="link small" data-delword="${esc(e.id)}">Remove</button>` : ''}</div>` : ''}
  </article>`;
}

// ================================================================== shell: top bar, tabs, settings
function setActiveNav() {
  const path = (location.hash || '#/').slice(1).split('?')[0];
  const sect = path.startsWith('/attempt') || path.startsWith('/result') ? '/test' : path.startsWith('/study') ? '/learn' : path || '/';
  $$('[data-nav]').forEach((a) => { const on = a.dataset.nav.split(' ').includes(sect); a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
/** Tabs inside one area. */
const subnav = (label, items, on, cls = '') => `<nav class="subnav ${cls}" aria-label="${label}">${items.map(([k, href, t]) => `<a href="${href}" data-sub="${k}" class="${k === on ? 'on' : ''}" ${k === on ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const glossarTabs = (on) => subnav('Glossar', [['cards', '#/learn?v=cards', 'Cards'], ['list', '#/learn?v=list', 'Word list'], ['pdf', '#/library', 'Printable PDFs']], on, 'n-gl');
const practiceTabs = (on) => subnav('Practice', [['all', '#/practice', 'Overview'], ['test', '#/test', 'Tests'], ['hoeren', '#/hoeren', 'Hören'], ['mistakes', '#/mistakes', 'Mistakes']], on);
function renderTop() {
  document.body.classList.toggle('authed', !!app.user);
  const L = langInfo(lang()), initials = app.user ? esc((app.user.name || app.user.email || '?').trim().charAt(0).toUpperCase()) : '';
  $('#topright').innerHTML = `
    <button class="chip-btn" id="langbtn" aria-label="Meaning language: ${esc(L.name)}" title="Meaning language">${icon('globe', 17)}<span lang="${L.code}">${esc(L.native)}</span></button>
    ${app.user ? `<button class="chip-btn icon-only avatar-btn" id="mebtn" aria-label="Account and settings" title="Account and settings">${app.user.picture ? `<img class="avatar" src="${esc(app.user.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar initials">${initials}</span>`}</button>` : '<button class="btn small" id="gosign">Sign in</button>'}`;
  $('#langbtn').onclick = () => openSettings();
  const me = $('#mebtn'), go = $('#gosign');
  if (me) me.onclick = () => openSettings();
  if (go) go.onclick = () => { window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); $('.lp-side .cta')?.classList.add('call'); setTimeout(() => $('.lp-side .cta')?.classList.remove('call'), 1600); };
  setActiveNav();
}

function settingsHtml() {
  const L = lang();
  const langBtns = LANGS.map((l) => {
    const ok = app.langCodes.includes(l.code);
    return `<button class="lang ${l.code === L ? 'on' : ''}" data-lang="${l.code}" ${ok ? '' : 'disabled'} aria-pressed="${l.code === L}">
      <b lang="${l.code}"${l.rtl ? ' dir="rtl"' : ''}>${esc(l.native)}</b><span>${esc(l.name)}${ok ? '' : ' (coming soon)'}</span></button>`;
  }).join('');
  const themes = [['system', 'monitor', 'Device'], ['light', 'sun', 'Light'], ['dark', 'moon', 'Dark']];
  return `<div class="set-group"><b>Meaning language</b>
      <p class="muted small">Cards, tests and explanations use this language. English always stays beside it.</p>
      <div class="langs">${langBtns}</div></div>
    <div class="set-group"><b>Appearance</b>
      <div class="seg">${themes.map(([v, ic, n]) => `<button data-theme-set="${v}" class="${app.prefs.theme === v ? 'on' : ''}" aria-pressed="${app.prefs.theme === v}">${icon(ic, 15)} ${n}</button>`).join('')}</div>
      <p class="muted small">“Device” follows your phone or computer’s light or dark mode automatically.</p></div>
    <div class="set-group"><b>Daily goal</b>
      <div class="seg">${[10, 20, 30, 50, 100].map((g) => `<button data-goal="${g}" class="${app.prefs.goal === g ? 'on' : ''}" aria-pressed="${app.prefs.goal === g}">${g}</button>`).join('')}</div>
      <p class="muted small">Words answered per day. A small goal you hit every day beats a big one you skip.</p></div>
    ${app.user ? '<div class="set-group" data-mybooks hidden></div>' : ''}
    ${app.user ? `<div class="set-group"><b>Account</b>
      <div class="row">${app.user.picture ? `<img class="avatar" src="${esc(app.user.picture)}" alt="" referrerpolicy="no-referrer">` : ''}<div><div>${esc(app.user.name || 'Learner')}</div><div class="muted small">${esc(app.user.email || '')}</div></div></div>
      <div class="row" style="margin-top:12px">${app.user.admin ? `<a class="btn soft small" href="#/admin">${icon('settings', 15)} Owner tools</a>` : ''}<button class="btn ghost small" data-signout>${icon('out', 15)} Sign out</button></div></div>` : ''}
    <p class="muted small">Saved on this device${app.user ? ' and in your account, so they follow you everywhere' : ''}.</p>`;
}
function wireSettings(root, redraw) {
  $$('[data-lang]', root).forEach((b) => { b.onclick = () => { setPrefs({ lang: b.dataset.lang }); redraw(); refreshView(); }; });
  $$('[data-theme-set]', root).forEach((b) => { b.onclick = () => { setPrefs({ theme: b.dataset.themeSet }); redraw(); }; });
  $$('[data-goal]', root).forEach((b) => { b.onclick = () => { setPrefs({ goal: Number(b.dataset.goal) }); redraw(); refreshView(); }; });
  const mine = $('[data-mybooks]', root); if (mine) myBooks(mine).catch(() => {});
  const so = $('[data-signout]', root);
  if (so) so.onclick = signOut;
}
/** Which PDF each book uses here, with the way to change it. */
async function myBooks(box) {
  const { idb } = await import('./db.js'), at = await loadBooks().catch(() => ({})), rows = [];
  for (const [id, path] of [['kb', 'kursbuch'], ['ub', 'uebungsbuch']]) {
    const f = at[id]?.attached ? null : await idb.get('books', id).catch(() => null);
    rows.push(`<div class="mybook"><div><b lang="de">${NAMES[id]}</b><div class="muted small fname">${at[id]?.attached ? 'Attached, opens by itself' : f ? esc(f.name) : 'No PDF chosen on this device'}</div></div>${at[id]?.attached ? `<a class="btn ghost small" href="#/${path}">Open</a>` : `<a class="btn ghost small" href="#/${path}?change=1">${f ? 'Change PDF' : 'Choose PDF'}</a>`}</div>`);
  }
  box.innerHTML = `<b>Your books</b>${rows.join('')}`; box.hidden = false;
}
function openSettings() {
  closeSheet();
  const bd = document.createElement('div');
  bd.className = 'sheet-backdrop'; bd.id = 'sheet';
  const draw = () => {
    bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="set-h">
      <div class="row" style="justify-content:space-between"><h2 id="set-h">Settings</h2><button class="chip-btn icon-only" data-close aria-label="Close">${icon('x', 18)}</button></div>
      ${settingsHtml()}</div>`;
    wireSettings(bd, draw);
    $('[data-close]', bd).onclick = closeSheet;
  };
  draw();
  bd.addEventListener('click', (ev) => { if (ev.target === bd) closeSheet(); });
  document.body.append(bd);
  const f = $('.lang.on', bd) || $('button', bd);
  if (f) f.focus();
}
function closeSheet() { const s = $('#sheet'); if (s) s.remove(); }
function refreshView() {
  const path = (location.hash || '#/').slice(1).split('?')[0];
  if (path.startsWith('/attempt/') && T.a) drawAttempt();
  else route({ keepScroll: true });
}

// ================================================================== auth
async function signOut() {
  closeSheet();
  await api('POST', '/api/auth/logout').catch(() => {});
  try { if (window.google) google.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
  app.user = null; app.vocab = null; app.byId.clear(); app.dash = null; app.cards = null; app.plan = null; app.books = null;
  try { localStorage.removeItem('nw.in'); } catch { /* private mode */ }
  document.documentElement.classList.remove('was-in');
  location.hash = '#/';
  route();
}
function setVocab(v) {
  app.vocab = v;
  app.byId = new Map(v.map((x) => [x.id, x]));
  app.vocabMissing = false;
  app.langCodes = availableLangs(v).map((l) => l.code);
  const ch = new Map();
  for (const e of v) {
    const c = ch.get(e.chapter) || { chapter: e.chapter, title: e.chapter_title, first: e.id, last: e.id, total: 0 };
    c.last = e.id; c.total++;
    ch.set(e.chapter, c);
  }
  app.chapters = [...ch.values()];
}
async function afterSignIn(user) {
  app.user = user; app.books = null;
  try { localStorage.setItem('nw.in', '1'); } catch { /* private mode */ }
  try {
    const sp = await api('GET', '/api/prefs');
    if (sp && Object.keys(sp).length) { Object.assign(app.prefs, sp); local.set('nw.prefs', app.prefs); applyTheme(); }
    else api('PUT', '/api/prefs', app.prefs).catch(() => {});
  } catch { /* keep device settings */ }
  renderTop();
  if (!app.vocab) {
    view.innerHTML = loading('Loading your 1,976 words…');
    try { setVocab(await api('GET', '/api/vocab')); }
    catch (e) { if (e.status === 503) app.vocabMissing = true; else throw e; }
  }
  route();
}
function mountGoogleButtons(tries = 0) {
  const slots = $$('.gsi-slot');
  if (!slots.length) return;
  const msg = (t) => $$('.gsi-msg').forEach((m) => { m.textContent = t; });
  document.body.classList.toggle('no-gsi', !app.config.googleClientId);
  if (!app.config.googleClientId) { msg('Google sign-in is not configured on this server yet.'); return; }
  if (!window.google || !google.accounts || !google.accounts.id) {
    if (tries < 50) setTimeout(() => mountGoogleButtons(tries + 1), 200);
    else msg('Could not load Google sign-in. Check your connection or content blocker.');
    return;
  }
  if (!app.gsiReady) {
    google.accounts.id.initialize({
      client_id: app.config.googleClientId, auto_select: false, cancel_on_tap_outside: true,
      callback: async (resp) => {
        try { const r = await api('POST', '/api/auth/google', { credential: resp.credential }); afterSignIn(r.user); }
        catch (e) { msg(e.message); }
      },
    });
    app.gsiReady = true;
  }
  slots.forEach((el) => google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left' }));
}

// ================================================================== landing
// The start page is plain HTML in index.html, so search engines and slow connections get it without this script.
const LANDING = view.innerHTML;
const DEMO = [
  { de: 'der Bahnhof', pl: 'die Bahnhöfe', pron: 'dair BAHN-hohf', m: { en: 'train station', bn: 'রেলস্টেশন', hi: 'रेलवे स्टेशन', ur: 'ریلوے اسٹیشن', ar: 'محطة القطار', zh: '火车站', tr: 'tren istasyonu', es: 'la estación de tren' } },
  { de: 'die Freundin', pl: 'die Freundinnen', pron: 'dee FROYN-din', m: { en: 'friend (female)', bn: 'বান্ধবী', hi: 'सहेली', ur: 'سہیلی', ar: 'صديقة', zh: '女性朋友', tr: 'kız arkadaş', es: 'la amiga' } },
  { de: 'das Fahrrad', pl: 'die Fahrräder', pron: 'dahs FAHR-raht', m: { en: 'bicycle', bn: 'সাইকেল', hi: 'साइकिल', ur: 'سائیکل', ar: 'دراجة', zh: '自行车', tr: 'bisiklet', es: 'la bicicleta' } },
  { de: 'die Wohnung', pl: 'die Wohnungen', pron: 'dee VOH-noong', m: { en: 'flat, apartment', bn: 'ফ্ল্যাট, বাসা', hi: 'फ़्लैट', ur: 'فلیٹ', ar: 'شقة', zh: '公寓', tr: 'daire', es: 'el piso' } },
];
const READ = [['Am', 'an + dem', 'on (the)', 'এ, -তে (দিনে)'], ['Samstag', 'der Samstag', 'Saturday; plural: die Samstage', 'শনিবার'], ['frühstücke', 'frühstücken', 'to have breakfast; ich form', 'সকালের নাস্তা করা'], ['ich', 'ich', 'I', 'আমি'], ['mit', 'mit', 'with; always takes the dative', 'সাথে'], ['meiner', 'mein', 'my; feminine, dative', 'আমার'], ['Schwester', 'die Schwester', 'sister; plural: die Schwestern', 'বোন'], ['im', 'in + dem', 'in the', '-তে, ভেতরে'], ['Café.', 'das Café', 'café; plural: die Cafés', 'ক্যাফে']];
function demoAnswer(v) {
  const t = v.trim().toLowerCase().replace(/[.!]+$/, '');
  if (!t) return ['', 'Type your answer and check it.'];
  if (t === 'trinkt') return ['good', 'Right. “Mein Bruder” is er, so the verb ends in -t.'];
  if (t === 'trinken') return ['bad', 'Almost. That is the basic form. “Mein Bruder” is one person (er): -t, not -en.'];
  if (t === 'trinke') return ['bad', 'Almost. That is the ich form. For er the ending is -t.'];
  if (t === 'trinkst') return ['bad', 'Almost. That is the du form. For er the ending is -t.'];
  return ['bad', 'Not yet. Take trink- and add the ending for er, sie, es.'];
}
function renderLanding() {
  document.body.classList.add('landing');
  if (!$('[data-landing]')) view.innerHTML = LANDING;
  document.documentElement.classList.remove('was-in');
  let n = 0, code = lang();
  const card = () => {
    const w = DEMO[n % DEMO.length], c = w.m[code] ? code : 'en';
    $('#demo-de').innerHTML = artWrap(esc(w.de)); $('#demo-pl').textContent = w.pl; $('#demo-pron').textContent = w.pron; $('#demo-lang').textContent = langInfo(c).native;
    $('#demo-text').innerHTML = textIn(c, w.m[c]); $('#demo-en').parentElement.hidden = c === 'en'; $('#demo-en').textContent = w.m.en; $('#demo-say').dataset.say = w.de;
    $('#demo-langs').innerHTML = `${LANGS.map((l) => `<button type="button" data-l="${l.code}" lang="${l.code}" class="${l.code === c ? 'on' : ''}" aria-pressed="${l.code === c}">${esc(l.native)}</button>`).join('')}<button type="button" class="nx" id="demo-next">Next word ${icon('right', 14)}</button>`;
  };
  card();
  $('#demo-langs').onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.l) code = b.dataset.l; else n++; card(); };
  const s = $('#demo-read'); s.innerHTML = READ.map(([w], i) => `<button type="button" data-r="${i}" class="${i === 6 ? 'on' : ''}">${esc(w)}</button>`).join(' ');
  s.onclick = (ev) => {
    const b = ev.target.closest('[data-r]'); if (!b) return;
    const [, de, en, bn] = READ[Number(b.dataset.r)]; $$('button', s).forEach((x) => x.classList.toggle('on', x === b));
    $('#demo-word').innerHTML = `<b lang="de">${artWrap(esc(de))}</b><span lang="bn">${esc(bn)}</span><span>${esc(en)}</span>`;
  };
  $('#demo-ex').onsubmit = (ev) => { ev.preventDefault(); const [c, t] = demoAnswer($('#demo-in').value), o = $('#demo-out'); o.className = c; o.textContent = t; };
  if (app.config && app.config.devLogin && !$('#devgo')) {
    $('#devlogin').innerHTML = '<div class="dev-login"><b>Local test mode</b><div class="row"><input type="text" id="devname" value="learner1" aria-label="Test learner name"><button class="btn soft small" id="devgo">Sign in for testing</button></div></div>';
    $('#devgo').onclick = async () => {
      try { const r = await api('POST', '/api/auth/dev-login', { name: $('#devname').value }); await afterSignIn(r.user); } catch (e) { $$('.gsi-msg').forEach((m) => { m.textContent = e.message; }); }
    };
  }
  if (app.config) mountGoogleButtons();
}

// ================================================================== home
function streakInfo(days) {
  const d = new Date();
  const todayDone = (days[dayKey(d)] || 0) > 0;
  if (!todayDone) d.setDate(d.getDate() - 1);
  let n = 0;
  while ((days[dayKey(d)] || 0) > 0) { n++; d.setDate(d.getDate() - 1); }
  return { n, todayDone };
}
function levelInfo(xp) {
  let L = 1;
  while (50 * (L + 1) * L <= xp) L++;
  const base = 50 * L * (L - 1), next = 50 * (L + 1) * L;
  return { L, into: xp - base, need: next - base };
}
function wordOfDay() {
  let h = 7;
  for (const ch of dayKey(new Date())) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return app.vocab[h % app.vocab.length];
}
const pctColor = (p) => (p >= 80 ? 'var(--good)' : p >= 50 ? 'var(--warn)' : 'var(--bad)');

function histRow(h) {
  const o = h.objective, w = h.writing;
  const p = o && o.total ? Math.round(o.pct) : w && w.possible ? Math.round((100 * w.points) / w.possible) : 0;
  return `<a href="#/result/${h.id}"><span class="score-dot" style="background:${pctColor(p)}">${p}%</span>
    <span><b>Words ${h.from}–${h.to}</b>, ${MODE_LABEL[h.mode]}${h.retryOf ? ' <span class="pill">retry</span>' : ''}<br><span class="muted small">${fmtDate(h.finishedAt)}${o && o.total ? ` · ${o.earned}/${o.total} correct` : ''}${w && w.count ? ` · writing ${w.points}/${w.possible} self-rated` : ''}</span></span>
    <span class="muted">${icon('right', 18)}</span></a>`;
}

/** One of the three big book cards. */
function bookCard(b, plan) {
  const B = BOOKS[b], at = local.get(`nw.page.${b}`, 0), done = plan ? plan.pages.filter((p) => p.book === b && p.page >= B.first && p.page <= B.last).length : 0, all = B.last - B.first + 1, part = partOfPage(b, at || B.first);
  const ch = typeof part === 'number' ? app.chapters.find((c) => c.chapter === part) : null, href = `#/${b === 'kb' ? 'kursbuch' : 'uebungsbuch'}`;
  return `<article class="bk ${b}"><h2 lang="de"><a href="${href}">${B.name}</a></h2><p>${ch ? `Kapitel ${ch.chapter}: <span lang="de">${esc(ch.title)}</span>` : partLabel(part) || 'Netzwerk neu A1'}</p>
    <div class="bar" role="img" aria-label="${done} of ${all} pages finished"><i data-w="${((100 * done) / all).toFixed(1)}" style="width:0"></i></div><p class="bk-n">${done} of ${all} pages finished</p>
    <a class="btn" href="${href}">${at ? `Continue on page ${at}` : 'Open the book'}</a></article>`;
}
let course = null; // the list of grammar lessons, for the links on this page
const loadGrammar = () => (course ? null : import('./grammar-course.js').then((m) => { course = m; }, () => null));
const gramNext = () => course && course.LESSONS.find((l) => !(app.prefs.gram?.[l.id] >= 75));
async function renderHome() {
  view.innerHTML = loading('Loading your progress…');
  const [d, plan] = await Promise.all([ensureDash(true), import('./plan.js').then((m) => m.planCard()).catch(() => ({ html: '', wire: () => {}, pages: [], next: null })), loadCards(true).catch(() => null), loadGrammar()]);
  const goal = app.prefs.goal, today = app.today, st = streakInfo(d.days), lv = levelInfo(d.xp), nx = d.next, nxCh = nx ? chapterOf(nx.from) : null, L = lang(), wotd = wordOfDay();
  const first = (app.user.name || '').trim().split(/\s+/)[0] || 'there', hr = new Date().getHours(), greet = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend';
  const week = Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - (6 - i)); return { n: d.days[dayKey(x)] || 0, label: x.toLocaleDateString(undefined, { weekday: 'narrow' }), today: i === 6 }; });
  const studied = app.cards ? app.vocab.filter((e) => cardState(e.id) === 'studied') : [], inCh = (c) => studied.filter((e) => e.chapter === c).length;
  const pageDone = (b, a, z) => { let n = 0; for (const p of plan.pages) if (p.book === b && p.page >= a && p.page <= z) n++; return n; };
  const tri = (name, cls, href, n, all, unit) => `<a class="${cls}" href="${href}" title="${n} of ${all} ${unit}"><span lang="de">${name}</span><span class="bar"><i data-w="${((100 * n) / all).toFixed(1)}" style="width:0"></i></span><span class="sr">${n} of ${all} ${unit}</span></a>`;
  const weekCard = `<div class="card"><h2 class="h-sm">This week</h2><div class="week" role="img" aria-label="Words answered in the last 7 days: ${week.map((w) => w.n).join(', ')}">${week.map((w) => `<div class="wk ${w.today ? 'today' : ''}" title="${w.n} words"><i class="${w.n >= goal ? 'full' : w.n ? 'some' : ''}" style="height:${w.n ? Math.max(12, Math.min(100, (100 * w.n) / goal)) : 6}%"></i><span>${esc(w.label)}</span></div>`).join('')}</div>
          <p class="small muted" style="margin:12px 0 0">Level ${lv.L}, ${(lv.need - lv.into).toLocaleString()} XP to level ${lv.L + 1}</p></div>`;
  view.innerHTML = `
    <div class="greet"><div><h1><span lang="de">${greet}</span>, ${esc(first)}.</h1>
      <p>${plan.next ? `Next in your plan: <a href="${plan.next.href}">${esc(plan.next.title)}</a>, about ${plan.next.minutes} minutes.` : today >= goal ? 'You reached your word goal for today.' : 'Open a book and carry on where you stopped.'}</p></div>
      <div class="facts"><div><b data-count="${st.n}">0</b><span>day streak</span></div><div><b><span data-count="${today}">0</span>/${goal}</b><span>words today</span></div></div></div>
    ${d.inProgress.length ? `<div class="stack">${d.inProgress.map((a) => `<div class="note warn row"><span class="grow">Unfinished test: words <b>${a.from}–${a.to}</b>, ${MODE_LABEL[a.mode]}, saved ${fmtDate(a.updatedAt)}</span><a class="btn small" href="#/attempt/${a.id}">Resume</a></div>`).join('')}</div>` : ''}
    <div class="three-books">${bookCard('kb', plan)}${bookCard('ub', plan)}
      <article class="bk gl"><h2 lang="de"><a href="#/learn">Glossar</a></h2><p>${nxCh ? `Kapitel ${nxCh.chapter}: <span lang="de">${esc(nxCh.title)}</span>` : 'All 12 chapters'}</p>
        <div class="bar" role="img" aria-label="${studied.length} of ${d.total} words studied"><i data-w="${((100 * studied.length) / d.total).toFixed(2)}" style="width:0"></i></div><p class="bk-n">${studied.length.toLocaleString()} of ${d.total.toLocaleString()} words studied</p>
        <a class="btn" href="#/learn${nx ? `?from=${nx.from}&to=${nx.to}` : ''}">${nx ? `Learn words ${nx.from}–${nx.to}` : 'Review the cards'}</a></article></div>
    <div class="today-grid"><div class="stack side">${plan.html}${plan.empty ? weekCard : ''}</div>
      <div class="stack side">
        <div class="card"><h2 class="h-sm">Practice</h2><div class="plist">
          ${nx ? `<button data-go-next><span class="grow"><b>Test words ${nx.from}–${nx.to}</b><small>One question per word, about 5 minutes</small></span>${icon('right', 18)}</button>` : `<a href="#/test"><span class="grow"><b>Test a chapter again</b><small>You have practised every word</small></span>${icon('right', 18)}</a>`}
          <a href="#/grammar"><span class="grow"><b>Grammar</b><small>${gramNext() ? `Next lesson: <span lang="de">${esc(gramNext().de)}</span>` : 'All lessons done. Take a mixed test.'}</small></span>${icon('right', 18)}</a>
          <a href="#/hoeren"><span class="grow"><b lang="de">Hören</b><small>Listening sets and dictation</small></span>${icon('right', 18)}</a>
          <a href="#/mistakes"><span class="grow"><b>Mistakes</b><small>What went wrong, and why</small></span>${icon('right', 18)}</a></div></div>
        ${plan.empty ? '' : weekCard}
      </div></div>

    <div class="section-head"><h2>12 chapters, three books</h2></div>
    <div class="chapters">${d.chapters.map((c) => {
      const range = (b) => { const own = BOOKS[b].parts.find((x) => x[0] === c.chapter); return [own[1], own[2]]; }, [ka, kz] = range('kb'), [ua, uz] = range('ub');
      return `<section class="chap"><div class="k">${c.chapter}</div><h3 class="t" lang="de">${esc(c.title)}</h3><div class="tri">${tri('Kursbuch', 'b-kb', `#/kursbuch?p=${ka}`, pageDone('kb', ka, kz), kz - ka + 1, 'pages finished')}${tri('Übungsbuch', 'b-ub', `#/uebungsbuch?p=${ua}`, pageDone('ub', ua, uz), uz - ua + 1, 'pages finished')}${tri('Glossar', 'b-gl', `#/learn?ch=${c.chapter}`, inCh(c.chapter), c.total, 'words studied')}</div>${course ? `<p class="chap-g"><b>Grammar</b> ${course.ofChapter(c.chapter).map((l) => `<a href="#/grammar?l=${l.id}" lang="de">${esc(course.TAG[l.id])}</a>`).join('')}</p>` : ''}</section>`;
    }).join('')}</div>

    <div class="two" style="margin-top:44px"><div><div class="section-head" style="margin-top:0"><h2>Recent tests</h2>${d.testsCompleted ? `<span class="muted">${d.testsCompleted} finished</span>` : ''}</div>
      ${d.history.length ? `<div class="hist">${d.history.slice(0, 5).map(histRow).join('')}</div>${d.history.length > 5 ? `<details class="custom"><summary>Show all ${d.history.length}</summary><div class="hist" style="margin-top:8px">${d.history.slice(5).map(histRow).join('')}</div></details>` : ''}` : '<p class="muted">No tests yet. The first round takes about five minutes.</p>'}</div>
      <div><div class="section-head" style="margin-top:0"><h2>Word of the day</h2></div><div class="card wotd"><div><div class="wd" lang="de">${deHtml(headword(wotd))}</div><div class="muted">${esc(wotd.pron)}</div></div>${listenBtn(wotd)}
        <div style="grid-column:1/-1">${fieldsHtml([...plRows(wotd), meanRow(wotd, L), ...(L !== 'en' ? [['English', esc(wotd.en)]] : []), exRow(wotd)])}</div></div></div></div>`;
  plan.wire(() => route({ keepScroll: true }));
  $$('[data-go-next]').forEach((b) => { b.onclick = () => startTest(nx, local.get('nw.mode', 'mc'), b); });
  animateIn();
}

// ================================================================== practice: tests, listening and mistakes side by side
async function renderPractice() {
  view.innerHTML = loading('Loading…');
  const [d, p, m] = await Promise.all([ensureDash(true), api('GET', '/api/plan').catch(() => ({ tasks: [] })), api('GET', '/api/mistakes').catch(() => ({ open: 0, total: 0 }))]);
  const nx = d.next, sets = p.tasks.filter((t) => t.id.startsWith('ho:') && t.status === 'done').length, all = app.chapters.length * 3;
  view.innerHTML = `${practiceTabs('all')}<div class="section-head" style="margin-top:0"><h1>Practice</h1></div>
    <div class="panels">
      <section class="panel"><h2>Tests</h2><p>Any range of words, four formats. Your first answer counts.</p><div class="big">${d.testsCompleted}</div><small>${d.testsCompleted === 1 ? 'test finished' : 'tests finished'}</small>
        ${nx ? `<button class="btn" data-go-next>Test words ${nx.from}–${nx.to}</button>` : ''}<a class="link" href="#/test">Choose words and format</a></section>
      <section class="panel"><h2 lang="de">Hören</h2><p>Listening sets for every chapter, dictation, and your own book recordings.</p><div class="big">${sets}<span class="of">/${all}</span></div><small>sets finished</small>
        <a class="btn" href="#/hoeren">Start listening</a><a class="link" href="#/hoeren?own=1">Add book recordings</a></section>
      <section class="panel"><h2>Mistakes</h2><p>Every wrong answer from tests, books and listening, until you say you understand it.</p><div class="big">${m.open}</div><small>still open${m.total ? `, ${m.total} answers in the log` : ''}</small>
        ${m.open ? '<a class="btn" href="#/mistakes?practise=open">Practise them</a><a class="link" href="#/mistakes">Open the log</a>' : '<a class="btn soft" href="#/mistakes">Open the log</a>'}</section>
    </div>`;
  $$('[data-go-next]').forEach((b) => { b.onclick = () => startTest(nx, local.get('nw.mode', 'mc'), b); });
}

async function startTest(range, mode, btn) {
  if (!range) return;
  if (btn) btn.disabled = true;
  try {
    const a = await api('POST', '/api/attempts', { range: { from: range.from, to: range.to }, mode, lang: lang() });
    location.hash = `#/attempt/${a.id}`;
  } catch (e) { toast(esc(e.message)); if (btn) btn.disabled = false; }
}

// ================================================================== learn (flip cards + list)
const LS = { all: [], list: [], i: 0, flipped: false, shown: 60, filter: 'all', query: '' };
const FILTERS = [['all', 'All'], ['new', 'Not studied'], ['studied', 'Studied'], ['revise', 'Needs revision'], ['mistakes', 'From my mistakes'], ['words', 'My words']];
const fits = (e, f) => f === 'all' || (f === 'mistakes' ? !e.custom && app.cards.mistakes.includes(e.id) : cardState(e.id) === f);
async function setCard(id, st) {
  const key = String(id).startsWith('c:') ? id : `v:${id}`, at = new Date().toISOString();
  app.cards.manual[key] = { status: st, at }; app.plan = null;
  try { const r = await api('PUT', '/api/cards', { cards: [key], status: st }); app.cards.manual[key].at = r.at; } catch (e) { app.cards = null; toast(`Not saved: ${esc(e.message)}`); }
}
async function renderLearn(params) {
  if (!app.cards) { view.innerHTML = loading('Loading your cards…'); }
  await loadCards(true);
  const whole = params.get('ch') === 'all', words = params.get('f') === 'words';
  let ch = whole ? null : Number(params.get('ch')) || null;
  let from = Number(params.get('from')), to = Number(params.get('to'));
  if (ch) { const c = app.chapters.find((x) => x.chapter === ch); if (c) { from = c.first; to = c.last; } }
  if (whole || words) { from = 1; to = app.vocab.length; }
  if (!from || !to) { const c = app.dash && app.dash.next ? chapterOf(app.dash.next.from) : app.chapters[0]; ch = c.chapter; from = c.first; to = c.last; }
  const r = resolveRange({ from, to }, app.vocab.length);
  if (!r.ok) { view.innerHTML = `<div class="note bad">${esc(r.error)}</div>`; return; }
  const c0 = chapterOf(r.from);
  const isChapter = !whole && !words && c0 && r.from === c0.first && r.to === c0.last;
  if (['cards', 'list'].includes(params.get('v'))) local.set('nw.learnView', params.get('v'));
  const mode = local.get('nw.learnView', 'cards');
  const native = langInfo(lang()).native;
  LS.filter = FILTERS.some(([k]) => k === params.get('f')) ? params.get('f') : 'all';
  LS.all = words ? app.cards.words.map(wordCard) : app.vocab.filter((v) => v.id >= r.from && v.id <= r.to);
  const base = whole ? 'ch=all' : isChapter ? `ch=${c0.chapter}` : `from=${r.from}&to=${r.to}`, count = (f) => (f === 'words' ? app.cards.words.length : words ? (f === 'all' ? '' : '') : LS.all.filter((e) => fits(e, f)).length);
  view.innerHTML = `
    ${glossarTabs(mode)}
    <div class="section-head" style="margin-top:0"><div><h1>${words ? 'My words' : whole ? 'All chapters' : isChapter ? `<span lang="de">${esc(c0.title)}</span>` : `Words ${r.from}–${r.to}`}</h1><p class="muted" style="margin:6px 0 0">${words ? 'Words you saved from your books' : `${isChapter ? `Kapitel ${c0.chapter}, words` : whole ? 'Words' : `Kapitel ${c0.chapter}, words`} ${r.from.toLocaleString()} to ${r.to.toLocaleString()}`}</p></div>
      ${whole || words ? '' : `<a class="btn" href="#/test?${isChapter ? `ch=${c0.chapter}` : `from=${r.from}&to=${r.to}`}">Test these words</a>`}</div>
    <div class="gl-tools"><div class="scroller" role="group" aria-label="Chapters"><a class="tabchip ${whole ? 'on' : ''}" href="#/learn?ch=all${LS.filter !== 'all' && !words ? `&f=${LS.filter}` : ''}">All</a>${app.chapters.map((c) => `<a class="tabchip ${isChapter && c.chapter === c0.chapter ? 'on' : ''}" title="${esc(c.title)}" aria-label="Kapitel ${c.chapter}: ${esc(c.title)}" href="#/learn?ch=${c.chapter}${LS.filter !== 'all' && !words ? `&f=${LS.filter}` : ''}">${c.chapter}</a>`).join('')}</div>
      <div class="search">${icon('search', 18)}<input type="search" id="lq" placeholder="Search ${app.vocab.length.toLocaleString()} words" aria-label="Search all words in German, English or ${esc(native)}"></div></div>
    <div class="fbar" role="group" aria-label="Show cards">${FILTERS.map(([f, t]) => `<a class="fchip ${LS.filter === f ? 'on' : ''} f-${f}" ${LS.filter === f ? 'aria-current="true"' : ''} href="#/learn?${f === 'words' ? 'f=words' : `${base}${f === 'all' ? '' : `&f=${f}`}`}">${t} <b data-n="${f}">${count(f)}</b></a>`).join('')}</div>
    <div id="lbody"></div>`;
  LS.list = LS.filter === 'all' || words ? LS.all : LS.all.filter((e) => fits(e, LS.filter)); // the session keeps its cards while their status changes
  LS.i = Math.max(0, Math.min(Number(params.get('i')) || 0, LS.list.length - 1));
  LS.flipped = false; LS.shown = 60; LS.query = '';
  LS.counts = () => { $$('[data-n]').forEach((b) => { if (!words || b.dataset.n === 'words') b.textContent = count(b.dataset.n); }); };
  const draw = LS.draw = () => (local.get('nw.learnView', 'cards') === 'cards' && !LS.query ? drawDeck() : drawList());
  $$('.subnav [data-sub="cards"], .subnav [data-sub="list"]').forEach((b) => { b.onclick = (ev) => { ev.preventDefault(); local.set('nw.learnView', b.dataset.sub); $$('.subnav a').forEach((x) => x.classList.toggle('on', x === b)); draw(); }; });
  $('#lq').oninput = (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    LS.query = q.length >= 2 ? q : '';
    LS.shown = 60;
    draw();
  };
  $('#lbody').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-setst]'), d = ev.target.closest('[data-delword]');
    if (b && b.closest('.vcard')) { const y = scrollY; await Promise.resolve(setCard(b.dataset.card, b.dataset.setst)); drawList(); LS.counts(); window.scrollTo({ top: y, behavior: 'instant' }); }
    if (d && confirm('Remove this word from your cards?')) { await api('DELETE', `/api/words/${encodeURIComponent(d.dataset.delword.slice(2))}`); app.cards = null; route({ keepScroll: true }); }
  });
  draw();
  app.keys = (ev) => {
    if (typing(ev) || LS.query || local.get('nw.learnView', 'cards') !== 'cards') return;
    if (ev.key === ' ' || ev.key === 'Enter') { if (ev.target.closest && ev.target.closest('button, a') && ev.target.id !== 'flip') return; ev.preventDefault(); flip(); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); move(1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); move(-1); }
    else if (ev.key === '1' || ev.key === '2') { ev.preventDefault(); rate(ev.key === '1' ? 'studied' : 'revise'); }
    else if (ev.key.toLowerCase() === 'l') { const e = LS.list[LS.i]; if (e) { if (e.custom) speak(e.spoken); else listen(e); } }
  };
}
function flip() { LS.flipped = !LS.flipped; const f = $('#flip'); if (f) f.classList.toggle('flipped', LS.flipped); }
function move(d) {
  const n = LS.i + d;
  if (n < 0 || n >= LS.list.length) return;
  LS.i = n; LS.flipped = false; drawDeck();
}
/** The explicit learning action: decide about this card, then go on. */
function rate(st) {
  const e = LS.list[LS.i]; if (!e) return;
  setCard(e.id, st); LS.counts();
  if (st !== 'new' && LS.i < LS.list.length - 1) move(1); else drawDeck();
}
function drawDeck() {
  const e = LS.list[LS.i], L = lang();
  if (!e) {
    const none = { new: ['Every card here is studied.', 'all'], studied: ['No studied cards here yet.', 'new'], revise: ['Nothing needs revision here.', 'new'], mistakes: ['No mistakes with these words. Tests you take are checked automatically.', 'all'], words: ['No saved words yet. In a book, tap a word and press + to save it.', 'all'] }[LS.filter] || ['No words here.', 'all'];
    $('#lbody').innerHTML = `<div class="card empty">${icon('check', 28)}<p>${none[0]}</p></div>`; return;
  }
  const left = LS.list.filter((x) => cardState(x.id) === 'new').length, k = cardState(e.id);
  $('#lbody').innerHTML = `<div class="deck">
    <div class="bar" style="width:min(620px,100%)"><i style="width:${((100 * (LS.i + 1)) / LS.list.length).toFixed(1)}%"></i></div>
    <div class="flip ${LS.flipped ? 'flipped' : ''}" id="flip" tabindex="0" role="button" aria-label="Flip card"><div class="flip-inner">
      <div class="face front">
        <div class="meta"><span class="num">${e.custom ? 'My word' : pad(e.id)}</span><span>${statePill(e.id)} ${refText(e)}</span></div>
        <div class="de-big" lang="de">${deHtml(headword(e))}</div>
        ${fieldsHtml([sayRow(e), ...plRows(e)])}
        <div class="hint">${listenBtn(e)}<span>Say it, then tap the card to check.</span></div>
      </div>
      <div class="face back">
        <div class="meta"><span class="num">${e.custom ? 'My word' : pad(e.id)}</span><span lang="${L}">${esc(langInfo(langOf(e, L)).native)}</span></div>
        <div class="mean-big">${mean(e, L)}</div>
        ${fieldsHtml([...(L !== 'en' ? [['English', esc(e.en)]] : []), ['Use', esc(e.ctx), 'is-use'], ...(e.ex ? [exRow(e)] : [])])}
      </div>
    </div></div>
    <div class="rate" role="group" aria-label="How well do you know this card?"><button class="btn rate-no ${k === 'revise' ? 'is-on' : ''}" id="rno">${icon('loop', 17)} Needs revision</button><button class="btn rate-yes ${k === 'studied' ? 'is-on' : ''}" id="ryes">${icon('check', 17)} I know this</button></div>
    <div class="deck-nav">
      <button class="btn soft" id="dprev" ${LS.i === 0 ? 'disabled' : ''} aria-label="Previous card">${icon('left')}</button>
      <span class="count">${LS.i + 1} / ${LS.list.length}</span>
      <button class="btn soft" id="dflip">${icon('sync', 17)} Flip</button>
      <button class="btn soft" id="dnext" ${LS.i === LS.list.length - 1 ? 'disabled' : ''} aria-label="Next card">${icon('right')}</button>
    </div>
    <p class="keyhint"><span>${left} not studied yet in this set.${k !== 'new' ? ' <button class="link" id="rnew">Set back to “not studied”</button>' : ''}</span><span class="keys">Space flips, 1 I know this, 2 needs revision, arrows move, L listens.</span></p>
  </div>`;
  $('#flip').onclick = flip;
  $('#dflip').onclick = flip;
  $('#ryes').onclick = () => rate('studied'); $('#rno').onclick = () => rate('revise');
  const rn = $('#rnew'); if (rn) rn.onclick = () => rate('new');
  $('#dprev').onclick = () => move(-1);
  $('#dnext').onclick = () => move(1);
  // swipe on touch screens
  let x0 = null;
  $('#flip').addEventListener('touchstart', (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
  $('#flip').addEventListener('touchend', (ev) => {
    if (x0 == null) return;
    const dx = ev.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 60) { ev.preventDefault(); move(dx < 0 ? 1 : -1); }
  });
}
function drawList() {
  const q = LS.query;
  const list = q ? app.vocab.filter((v) => `${v.de} ${v.en} ${v.bn} ${v.m ? Object.values(v.m).join(' ') : ''} ${v.ex} ${pad(v.id)}`.toLowerCase().includes(q)) : LS.list;
  $('#lbody').innerHTML = `${q ? `<p class="muted">${list.length} result${list.length === 1 ? '' : 's'} for “${esc(q)}”</p>` : ''}
    <div class="vgrid">${list.slice(0, LS.shown).map(vcard).join('')}</div>
    ${list.length > LS.shown ? `<div class="row" style="justify-content:center;margin-top:16px"><button class="btn soft" id="more">Show more (${list.length - LS.shown} left)</button></div>` : ''}
    ${!list.length ? '<div class="card empty">No matching words.</div>' : ''}`;
  const m = $('#more');
  if (m) m.onclick = () => { LS.shown += 90; drawList(); };
}

// ================================================================== test setup
const FORMATS = [
  ['mc', 'grid', 'Pick the meaning, the German word or the article from four options.'],
  ['short', 'type', 'Type the German (with article) or the English meaning.'],
  ['writing', 'pen', 'Write your own sentence, compare with a model, rate yourself.'],
  ['mixed', 'shuffle', 'A mix of all three across the words.'],
];
async function renderSetup(params) {
  view.innerHTML = loading();
  const [inProg] = await Promise.all([api('GET', '/api/attempts?status=in_progress').catch(() => []), ensureDash(true).catch(() => null)]);
  const prac = new Set(app.dash ? app.dash.practisedIds : []), learned = new Set(app.dash ? app.dash.learnedIds : []);
  let sel = null;
  const pf = Number(params.get('from')), pt = Number(params.get('to')), pch = Number(params.get('ch'));
  if (pf && pt) sel = { from: pf, to: pt };
  else if (app.dash && app.dash.next) sel = { ...app.dash.next };
  else sel = { from: 1, to: 30 };
  let chap = pch || chapterOf(sel.from).chapter;
  if (pch && !(pf && pt)) { const c = app.chapters.find((x) => x.chapter === pch); if (c) sel = { from: c.first, to: Math.min(c.last, c.first + 29) }; }
  let mode = local.get('nw.mode', 'mc');
  const allBlocks = blocks(30, app.vocab.length);
  view.innerHTML = `
    ${practiceTabs('test')}<div class="section-head" style="margin-top:0"><div><h1>New test</h1><p class="muted" style="margin:6px 0 0">One question per word. Your first answer is the one that counts.</p></div></div>
    ${inProg.map((a) => `<div class="note warn row" style="margin-bottom:8px"><span class="grow">${icon('pen', 16)} Unfinished: words <b>${a.from}–${a.to}</b>, ${MODE_LABEL[a.mode]}, ${a.answered}/${a.questionCount} answered</span>
      <a class="btn small primary" href="#/attempt/${a.id}">Resume</a><button class="btn small danger" data-discard="${a.id}">Discard</button></div>`).join('')}
    <div class="steps">
      <div class="card"><div class="step-h"><span class="step-n">1</span><h3>Choose the words</h3></div>
        <div class="scroller" id="chchips">${app.chapters.map((c) => `<button class="tabchip" data-chap="${c.chapter}" title="${esc(c.title)}" aria-label="Kapitel ${c.chapter}: ${esc(c.title)}">${c.chapter}</button>`).join('')}</div>
        <div id="chinfo" class="muted small" style="margin:2px 0 10px"></div>
        <div class="blocks" id="blocks"></div>
        <details class="custom" id="custom"><summary>Custom range</summary>
          <div class="row" style="margin-top:12px">
            <label class="row" style="gap:6px">From <input type="number" id="rf" min="1" max="${app.vocab.length}"></label>
            <label class="row" style="gap:6px">To <input type="number" id="rto" min="1" max="${app.vocab.length}"></label>
            <span class="muted">or</span>
            <label class="row" style="gap:6px">Start <input type="number" id="rs" min="1" max="${app.vocab.length}"></label>
            <label class="row" style="gap:6px">Words <input type="number" id="rc" min="1"></label>
          </div></details>
      </div>
      <div class="card"><div class="step-h"><span class="step-n">2</span><h3>Choose the format</h3></div>
        <div class="formats">${FORMATS.map(([m, ic, d]) => `<button class="fmt ${m === mode ? 'on' : ''}" data-mode="${m}" aria-pressed="${m === mode}"><span class="ic">${icon(ic, 24)}</span><b>${MODE_LABEL[m]}</b><span>${d}</span></button>`).join('')}</div>
      </div>
    </div>
    <div class="summary"><div class="grow" id="rinfo"></div><button class="btn primary" id="start">Start the test</button></div>`;
  $$('[data-discard]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Discard this unfinished test? Completed tests are never deleted.')) return;
      await api('DELETE', `/api/attempts/${b.dataset.discard}`);
      renderSetup(params);
    };
  });
  let custom = null; // a typed range overrides the block choice
  const current = () => custom || resolveRange(sel, app.vocab.length);
  const drawBlocks = () => {
    const c = app.chapters.find((x) => x.chapter === chap) || app.chapters[0];
    $$('#chchips [data-chap]').forEach((b) => b.classList.toggle('on', Number(b.dataset.chap) === c.chapter));
    $('#chinfo').innerHTML = `Kapitel ${c.chapter}: ${esc(c.title)}, words ${c.first} to ${c.last}. <a href="#" id="wholech">Take the whole chapter (${c.total} words)</a>`;
    const bl = allBlocks.filter((b) => b.to >= c.first && b.from <= c.last);
    const cur = current();
    $('#blocks').innerHTML = bl.map((b) => {
      let p = 0, l = 0;
      for (let i = b.from; i <= b.to; i++) { if (prac.has(i)) p++; if (learned.has(i)) l++; }
      const n = b.to - b.from + 1, on = cur.ok && cur.from === b.from && cur.to === b.to;
      return `<button class="blk ${on ? 'on' : ''} ${l === n ? 'done' : ''}" data-b="${b.from}-${b.to}"><b>${b.from}–${b.to}</b><small>${l === n ? 'all learned' : p ? `${p}/${n} practised` : 'new'}</small><span class="fill" style="width:${((100 * p) / n).toFixed(0)}%"></span></button>`;
    }).join('');
    $$('#blocks [data-b]').forEach((b) => { b.onclick = () => { const [f, t] = b.dataset.b.split('-').map(Number); sel = { from: f, to: t }; custom = null; syncInputs(); upd(); }; });
    $('#wholech').onclick = (ev) => { ev.preventDefault(); sel = { from: c.first, to: c.last }; custom = null; syncInputs(); upd(); };
  };
  const syncInputs = () => {
    const r = resolveRange(sel, app.vocab.length);
    if (!r.ok) return;
    $('#rf').value = r.from; $('#rto').value = r.to; $('#rs').value = r.from; $('#rc').value = r.count;
  };
  const upd = () => {
    const r = current();
    const L = langInfo(lang());
    $('#rinfo').innerHTML = r.ok
      ? `<b>Words ${esc(r.label)}</b>, ${r.count} question${r.count === 1 ? '' : 's'}, ${MODE_LABEL[mode]}<br><span class="muted small">Meanings in <span lang="${L.code}">${esc(L.native)}</span>, about ${Math.max(1, Math.round(r.count * (mode === 'writing' ? 0.75 : 0.2)))} min</span>`
      : `<span style="color:var(--bad)">${esc(r.error)}</span>`;
    $('#start').disabled = !r.ok;
    drawBlocks();
  };
  $$('#chchips [data-chap]').forEach((b) => { b.onclick = () => { chap = Number(b.dataset.chap); drawBlocks(); }; });
  $$('[data-mode]').forEach((b) => {
    b.onclick = () => { mode = b.dataset.mode; local.set('nw.mode', mode); $$('[data-mode]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); upd(); };
  });
  const fromTo = () => { custom = resolveRange({ from: $('#rf').value, to: $('#rto').value }, app.vocab.length); if (custom.ok) { sel = { from: custom.from, to: custom.to }; chap = chapterOf(custom.from).chapter; } upd(); };
  const startCount = () => { custom = resolveRange({ start: $('#rs').value, count: $('#rc').value }, app.vocab.length); if (custom.ok) { sel = { from: custom.from, to: custom.to }; chap = chapterOf(custom.from).chapter; } upd(); };
  ['rf', 'rto'].forEach((id) => $(`#${id}`).addEventListener('input', fromTo));
  ['rs', 'rc'].forEach((id) => $(`#${id}`).addEventListener('input', startCount));
  if (pf && pt) {
    const al = allBlocks.some((b) => b.from === pf && b.to === pt);
    if (!al) { $('#custom').open = true; custom = resolveRange(sel, app.vocab.length); }
  }
  syncInputs(); upd();
  $('#start').onclick = () => { const r = current(); if (r.ok) startTest(r, mode, $('#start')); };
  app.keys = (ev) => { if (!typing(ev) && ev.key === 'Enter' && !$('#start').disabled) { ev.preventDefault(); $('#start').click(); } };
}

// ================================================================== taking a test
const T = { a: null, cur: 0, state: {}, saveTimer: null, saving: false, dirty: false, finishing: false, combo: 0, adv: null, checked: null };
const PRAISE = ['Richtig!', 'Super!', 'Genau!', 'Sehr gut!', 'Perfekt!', 'Klasse!', 'Toll!', 'Prima!'];

function qs(i) { return (T.state[i] ||= {}); }
function setSaveLabel(t) { const el = $('#savestate'); if (el) el.innerHTML = t; }
function scheduleSave() {
  T.dirty = true;
  setSaveLabel('Saving…');
  clearTimeout(T.saveTimer);
  T.saveTimer = setTimeout(saveNow, 300);
}
async function saveNow() {
  if (!T.a || T.a.status !== 'in_progress' || T.saving) return;
  T.saving = true; T.dirty = false;
  try {
    await api('PUT', `/api/attempts/${T.a.id}/state`, { state: T.state });
    setSaveLabel(T.dirty ? 'Saving…' : `${icon('check', 13)} Saved`);
  } catch (e) {
    setSaveLabel(`<span style="color:var(--bad)">Not saved: ${esc(e.message)}</span>`);
  } finally {
    T.saving = false;
    if (T.dirty) scheduleSave();
  }
}
window.addEventListener('beforeunload', () => { if (T.dirty && T.a) { clearTimeout(T.saveTimer); saveNow(); } });

async function renderAttempt(id) {
  view.innerHTML = loading('Loading test…');
  const a = await api('GET', `/api/attempts/${id}`);
  if (a.status === 'completed') { location.hash = `#/result/${id}`; return; }
  T.a = a; T.state = a.state || {}; T.finishing = false; T.combo = 0; T.checked = null;
  const firstOpen = a.questions.findIndex((q) => !(T.state[q.index] && T.state[q.index].first));
  T.cur = firstOpen >= 0 ? firstOpen : 0;
  if (app.today == null) ensureDash().catch(() => {});
  drawAttempt();
  app.keys = attemptKeys;
}
function navClass(q) {
  const s = T.state[q.index] || {};
  if (s.assisted) return 'assisted';
  if (s.first) return q.format === 'writing' || s.first.correct ? 'done' : 'wrong';
  return '';
}
const qLangOf = (q) => q.lang || (q.cueBn ? 'bn' : 'en');
function answerLang(q) {
  if (q.format === 'mc' && q.kind && q.kind.startsWith('meaning')) return q.optionLang || 'en';
  if (q.kind === 'type-meaning') return 'en';
  return 'de';
}
function go(i) {
  clearTimeout(T.adv);
  if (i < 0 || i >= T.a.questions.length) return;
  T.cur = i; T.practiceMsg = null; T.checked = null;
  drawAttempt();
}

function drawAttempt() {
  const a = T.a, q = a.questions[T.cur], e = app.byId.get(q.entryId), s = qs(q.index);
  if (!e) { view.innerHTML = '<div class="note bad">This test refers to a word that is not in the current list.</div>'; return; }
  const total = a.questions.length;
  const answered = a.questions.filter((x) => T.state[x.index] && T.state[x.index].first).length;
  const committed = !!s.first, shown = !!s.shown;
  const qLang = qLangOf(q), cueNative = q.cueNative ?? q.cueBn;
  const last = T.cur === total - 1, allDone = answered === total;
  let cue = '';
  if (q.cueDe) cue += `<div class="cue" lang="de">${deHtml(q.cueDe)} <button class="listen" data-listen="${e.id}" aria-label="Listen">${icon('vol')}</button></div>${q.cueExample ? `<div class="cue-sub">Example: <i lang="de">${esc(q.cueExample)}</i></div>` : ''}`;
  if (cueNative) cue += `<div class="cue native">${textIn(qLang, cueNative)}</div>${qLang !== 'en' && q.cueEn ? `<div class="cue-sub">English: ${esc(q.cueEn)}</div>` : ''}`;
  if (q.cueCtx) cue += `<div class="cue-sub muted">Context: ${esc(q.cueCtx)}</div>`;

  let body = '';
  const fb = committed ? evaluate(q, e, s.first.value) : null;
  if (q.format === 'mc') {
    const L = q.kind === 'german' || q.kind === 'article' ? 'de' : (q.optionLang || 'en');
    body = `<div class="options" role="group" aria-label="Answer options">${q.options.map((o, i) => {
      let cls = 'opt';
      if (committed && Number(s.first.value) === i) cls += i === q.correctIndex ? ' right' : ' wrongpick';
      if ((committed || shown) && i === q.correctIndex) cls += ' right';
      const label = q.kind === 'article' ? `<b class="art-${esc(o)}">${esc(o)}</b>` : L === 'de' ? deHtml(o) : esc(o);
      return `<button class="${cls}" data-opt="${i}"><span class="key">${i + 1}</span><span lang="${L}"${isRtl(L) ? ' dir="rtl"' : ''}>${label}</span></button>`;
    }).join('')}</div>`;
  } else if (q.format === 'short') {
    const de = q.kind === 'type-german';
    body = `<div class="row" style="margin-top:18px"><input type="text" id="ans" class="grow answer-input" autocomplete="off" autocapitalize="off" spellcheck="false" ${de ? 'lang="de"' : ''}
        value="${esc(s.latest ?? (committed ? s.first.value : ''))}" placeholder="${de ? (q.articleRequired ? 'e.g. die Oma' : 'German word or phrase') : 'English meaning'}" aria-label="Your answer">
      <button class="btn primary" id="check">${committed ? 'Check again' : 'Check'}</button></div>
      ${de ? `<div class="umlauts" aria-label="Insert special letters">${['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((c) => `<button type="button" data-ins="${c}">${c}</button>`).join('')}</div>` : ''}`;
  } else {
    body = `<textarea id="ans" lang="de" placeholder="Schreiben Sie einen Satz …" style="margin-top:18px" aria-label="Your sentence">${esc(s.latest ?? (committed ? s.first.value : ''))}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn ${committed ? 'soft' : 'primary'}" id="check">${committed ? `${icon('check', 16)} Sentence saved` : 'Save my sentence'}</button></div>`;
  }
  let note = '';
  if (s.assisted) note += `<div class="note warn">${icon('eye', 16)} Assisted: the answer was shown before you answered, so this one earns no points. Still worth practising.</div>`;
  if (committed && q.format !== 'writing') {
    const ok = s.first.correct;
    note += `<div class="note ${ok ? 'good' : 'bad'}"><b>${ok ? PRAISE[q.index % PRAISE.length] : 'Not quite.'}</b> ${q.format === 'mc' ? (ok ? '' : `The answer is <b>${textIn(q.kind === 'german' || q.kind === 'article' ? 'de' : (q.optionLang || 'en'), q.options[q.correctIndex])}</b>.${whyHtml(whyWrong(app.byId.get(q.entryId), q.options[Number(s.first.value)], app.vocab, q.kind))}`) : esc(fb.feedback)}</div>`;
  }
  if (committed && q.format === 'writing') note += `<div class="note good">Sentence saved. Now press <b>Show answer</b> to compare it with a model sentence and rate yourself.</div>`;
  if (T.practiceMsg && T.practiceMsg.i === q.index) note += `<div class="note ${T.practiceMsg.ok ? 'good' : 'bad'}">Practice check: ${esc(T.practiceMsg.text)} <span class="muted">(your score keeps your first answer)</span></div>`;

  const aLang = answerLang(q);
  const reveal = shown ? `<div class="answer fade-in"><b>Answer</b>
      <div class="cue" style="font-size:clamp(22px,3vw,30px);margin:6px 0 12px">${q.format === 'writing' ? `<span lang="de">${esc(q.answerText)}</span>` : aLang === 'de' ? `<span lang="de">${deHtml(q.answerText)}</span>` : textIn(aLang, q.answerText)}</div>
      ${vcard(e)}
      ${q.format === 'writing' ? `<div class="selfcheck" style="margin-top:12px"><b>Self-check</b> <span class="muted small">1 point each</span>
        ${committed && !s.assisted ? '' : '<div class="note warn small">Not scored: no sentence was saved before the answer was shown.</div>'}
        ${[['meaning', 'My sentence uses the word with the right meaning'], ['grammar', 'It is grammatical (verb form, word order, endings)'], ['usage', 'The usage and politeness level fit the situation']].map(([k, t]) =>
          `<label><input type="checkbox" data-self="${k}" ${s.self && s.self[k] ? 'checked' : ''} ${committed ? '' : 'disabled'}> ${t}</label>`).join('')}
        <div class="row"><button class="btn small primary" id="rate" ${committed ? '' : 'disabled'}>${s.self && s.self.rated ? 'Update my rating' : 'Save my rating'}</button>
        ${s.self && s.self.rated ? `<span class="pill">self-assessed ${(s.self.meaning ? 1 : 0) + (s.self.grammar ? 1 : 0) + (s.self.usage ? 1 : 0)}/3</span>` : ''}</div></div>` : ''}
    </div>` : '';

  view.innerHTML = `
    <div class="test-top">
      <a class="chip-btn icon-only" href="#/practice" aria-label="Leave the test (your answers are saved)" title="Leave (answers are saved)">${icon('x', 18)}</a>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${answered}" aria-label="Answered"><i style="width:${((100 * answered) / total).toFixed(1)}%"></i></div>
      <span class="combo" aria-live="polite">${T.combo >= 2 ? `${icon('flame', 15)} ${T.combo} in a row` : ''}</span>
      <button class="btn small ${allDone ? 'primary' : 'ghost'}" id="finish-top">Finish</button>
    </div>
    <div class="qcard" id="qcard">
      <div class="qmeta"><span>Question <b>${T.cur + 1}</b> of ${total} · <span class="vno">${pad(q.entryId)}</span></span>
        <span>${app.today != null ? `${icon('flame', 13)} ${app.today}/${app.prefs.goal} today · ` : ''}<span id="savestate">${icon('check', 13)} Saved</span></span></div>
      <div class="prompt">${esc(q.prompt)}</div>${cue}${body}
      <div class="stack" style="margin-top:12px">${note}</div>
      ${reveal}
      <div class="test-actions">
        <button class="btn ghost small" id="reveal">${icon(shown ? 'eyeoff' : 'eye', 16)} ${shown ? 'Hide answer' : 'Show answer'}</button>
        ${!committed && !shown ? '<span class="keyhint">Peeking first marks the question as assisted.</span>' : ''}
        <span class="grow"></span>
        <button class="btn soft" id="prev" ${T.cur === 0 ? 'disabled' : ''} aria-label="Previous question">${icon('left')}</button>
        ${last || allDone ? `<button class="btn ${allDone ? 'primary' : 'soft'}" id="finish">Finish test</button>` : ''}
        ${!last ? `<button class="btn ${committed ? 'primary' : 'soft'}" id="next">Next ${icon('right', 18)}</button>` : ''}
      </div>
      <p class="keyhint" style="margin:12px 0 0">${q.format === 'mc' ? 'Keys 1–4 answer, ' : ''}Enter goes on, arrows move.</p>
    </div>
    <details class="custom" style="margin-top:14px"><summary>All questions (${answered} of ${total} answered)</summary>
      <div class="qnav">${a.questions.map((x, i) => `<button class="${navClass(x)} ${i === T.cur ? 'cur' : ''}" data-go="${i}" title="Question ${i + 1}, word ${x.entryId}">${i + 1}</button>`).join('')}</div></details>`;
  wireAttempt(q, e, s);
}

function bumpToday() {
  if (app.today == null) return;
  app.today++;
  if (app.today === app.prefs.goal && local.get('nw.goalDay', '') !== dayKey(new Date())) {
    local.set('nw.goalDay', dayKey(new Date()));
    setTimeout(() => { confetti(); toast(`${icon('trophy', 18)} <b>Daily goal reached!</b> ${app.prefs.goal} words today.`, 3200); }, 350);
  }
}
function commit(q, e, value) {
  const s = qs(q.index);
  if (s.first) {
    const ev = evaluate(q, e, value);
    T.practiceMsg = { i: q.index, ok: !!ev.correct, text: ev.feedback };
    T.checked = value;
    s.latest = value; scheduleSave(); drawAttempt(); return;
  }
  if (String(value).trim() === '') return;
  clearTimeout(T.adv);
  const ev = evaluate(q, e, value);
  s.first = { value, at: new Date().toISOString(), correct: ev.correct };
  s.latest = value;
  if (s.everRevealed) s.assisted = true;
  T.practiceMsg = null; T.checked = value;
  const good = ev.correct === true && !s.assisted;
  if (q.format !== 'writing') T.combo = good ? T.combo + 1 : 0;
  scheduleSave();
  bumpToday();
  drawAttempt();
  const card = $('#qcard');
  if (q.format !== 'writing' && card) card.classList.add(ev.correct ? 'correct' : 'wrong');
  if (good) {
    xpPop(T.combo >= 3 ? `+10 XP · ${T.combo}×` : '+10 XP');
    buzz(10);
    if (T.cur < T.a.questions.length - 1) {
      const at = T.cur;
      T.adv = setTimeout(() => { if (T.a && T.cur === at && !$('#sheet')) go(at + 1); }, 950);
    }
  } else {
    xpPop('+2 XP');
    if (ev.correct === false) buzz([8, 40, 8]);
  }
}

function attemptKeys(ev) {
  if (!T.a) return;
  const q = T.a.questions[T.cur], s = qs(q.index);
  const inField = typing(ev);
  if (!inField && q.format === 'mc') {
    const k = ev.key.toLowerCase();
    const idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (idx >= 0 && idx < q.options.length) { ev.preventDefault(); commit(q, app.byId.get(q.entryId), idx); return; }
  }
  if (inField) return;
  if (ev.key === 'ArrowRight') { ev.preventDefault(); go(T.cur + 1); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(T.cur - 1); }
  else if (ev.key === 'Enter' && s.first) {
    ev.preventDefault();
    if (T.cur < T.a.questions.length - 1) go(T.cur + 1); else $('#finish') && $('#finish').click();
  }
}

function wireAttempt(q, e, s) {
  $$('[data-go]').forEach((b) => { b.onclick = () => go(Number(b.dataset.go)); });
  $('#prev').onclick = () => go(T.cur - 1);
  const nb = $('#next'); if (nb) nb.onclick = () => go(T.cur + 1);
  $$('[data-opt]').forEach((b) => { b.onclick = () => commit(q, e, Number(b.dataset.opt)); });
  const ans = $('#ans');
  if (ans) {
    ans.addEventListener('input', () => { s.latest = ans.value; scheduleSave(); });
    if (q.format === 'short') {
      ans.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter') return;
        ev.preventDefault();
        if (s.first && ans.value === T.checked) { if (T.cur < T.a.questions.length - 1) go(T.cur + 1); return; }
        commit(q, e, ans.value);
      });
      if (!s.first && matchMedia('(hover: hover)').matches) ans.focus();
    }
    $$('[data-ins]').forEach((b) => {
      b.onclick = () => {
        const p = ans.selectionStart ?? ans.value.length, p2 = ans.selectionEnd ?? p;
        ans.value = ans.value.slice(0, p) + b.dataset.ins + ans.value.slice(p2);
        ans.focus(); ans.setSelectionRange(p + 1, p + 1);
        s.latest = ans.value; scheduleSave();
      };
    });
  }
  const chk = $('#check'); if (chk) chk.onclick = () => commit(q, e, ans.value);
  $('#reveal').onclick = () => {
    clearTimeout(T.adv);
    s.shown = !s.shown;
    if (s.shown) { s.everRevealed = true; if (!s.first) { s.assisted = true; s.revealedBeforeFirst = true; T.combo = 0; } }
    scheduleSave(); drawAttempt();
  };
  const rate = $('#rate');
  if (rate) {
    rate.onclick = () => {
      const was = s.self && s.self.rated;
      const get = (k) => !!$(`[data-self=${k}]`).checked;
      s.self = { meaning: get('meaning'), grammar: get('grammar'), usage: get('usage'), rated: true };
      scheduleSave(); drawAttempt();
      if (!was && !s.assisted) xpPop('+8 XP');
    };
  }
  const finish = async () => {
    if (T.finishing) return;
    const unanswered = T.a.questions.filter((x) => !(T.state[x.index] && T.state[x.index].first)).length;
    const unrated = T.a.questions.filter((x) => x.format === 'writing' && T.state[x.index] && T.state[x.index].first && !(T.state[x.index].self && T.state[x.index].self.rated)).length;
    if (unanswered || unrated) {
      let msg = 'Finish this test and save your result?';
      if (unanswered) msg += `\n${unanswered} question(s) have no answer and will count as skipped.`;
      if (unrated) msg += `\n${unrated} writing answer(s) are not self-rated yet.`;
      if (!confirm(msg)) return;
    }
    T.finishing = true;
    clearTimeout(T.saveTimer); clearTimeout(T.adv);
    $$('#finish, #finish-top').forEach((b) => { b.disabled = true; });
    try {
      const done = await api('POST', `/api/attempts/${T.a.id}/finish`, { state: T.state });
      T.dirty = false; T.a = null; T.justFinished = done.id; app.dash = null; app.cards = null; app.plan = null;
      location.hash = `#/result/${done.id}`;
    } catch (err) {
      T.finishing = false;
      $$('#finish, #finish-top').forEach((b) => { b.disabled = false; });
      toast(`Could not finish: ${esc(err.message)}`);
    }
  };
  $$('#finish, #finish-top').forEach((b) => { b.onclick = finish; });
}

// ================================================================== results
async function renderResult(id) {
  view.innerHTML = loading('Loading result…');
  const a = await api('GET', `/api/attempts/${id}`);
  if (a.status !== 'completed') { location.hash = `#/attempt/${id}`; return; }
  const r = a.result, o = r.objective, w = r.writing;
  const nx = nextRange(a.from, a.to, app.vocab.length);
  const pct = o.total ? Math.round(o.pct) : w.possible ? Math.round((100 * w.points) / w.possible) : 0;
  const [verdict, sub] = pct >= 90 ? ['Ausgezeichnet!', 'Nearly perfect. These words are sticking.']
    : pct >= 75 ? ['Sehr gut!', 'Strong round. A retry will lock in the rest.']
      : pct >= 50 ? ['Gut gemacht!', 'Solid progress. Retry while it is fresh to turn misses into hits.']
        : ['Weiter so!', 'Every miss is a word you will know next time. A quick retry helps most right now.'];
  const misses = r.questions.filter((x) => ['wrong', 'assisted', 'skipped'].includes(x.status));
  const list = r.questions.map((x) => {
    const q = a.questions[x.index], e = app.byId.get(q.entryId), s = a.state[q.index] || {};
    if (!e) return '';
    const cls = x.status === 'correct' ? 'good' : x.status === 'wrong' ? 'bad' : x.status.startsWith('self') ? '' : 'warn';
    const given = s.first ? (q.format === 'mc' ? q.options[Number(s.first.value)] : s.first.value) : '—';
    const fbt = s.first && q.format !== 'writing' ? evaluate(q, e, s.first.value).feedback : '';
    const qLang = qLangOf(q), cn = q.cueNative ?? q.cueBn;
    return `<details class="qres"><summary><b>Q${x.index + 1}</b> <span class="muted">${pad(q.entryId)}</span> <span lang="de">${deHtml(headword(e))}</span>
        <span class="pill ${cls}">${esc(x.status)}</span>${x.format === 'writing' ? '<span class="pill warn">self-assessed</span>' : ''}</summary>
      <div class="prompt" style="font-size:15px">${esc(q.prompt)}</div>
      ${q.cueDe ? `<div lang="de"><b>${deHtml(q.cueDe)}</b></div>` : ''}${cn ? `<div>${textIn(qLang, cn)}</div>${qLang !== 'en' ? `<div class="muted">${esc(q.cueEn)}</div>` : ''}` : ''}
      ${q.format === 'mc' ? `<ol type="A">${q.options.map((op) => `<li>${textIn(q.kind === 'german' || q.kind === 'article' ? 'de' : (q.optionLang || 'en'), op)}</li>`).join('')}</ol>` : ''}
      <p>Your first answer: <b>${esc(given)}</b>${fbt ? ` · ${esc(fbt)}` : ''}${q.format === 'mc' && s.first && !s.first.correct ? whyHtml(whyWrong(e, given, app.vocab, q.kind)) : ''}${s.assisted ? ' <span class="pill warn">assisted</span>' : ''}</p>
      ${s.latest && s.first && s.latest !== s.first.value && q.format !== 'mc' ? `<p class="muted">Later practice answer: ${esc(s.latest)}</p>` : ''}
      <button class="btn small soft" data-rv="${x.index}">${icon('eye', 15)} Show answer</button>
      <div class="answer hidden" id="rv${x.index}"><b>Answer:</b> <span lang="de">${esc(q.format === 'writing' ? `Model sentence: ${q.answerText}` : q.answerText)}</span><div style="margin-top:10px">${vcard(e)}</div></div>
    </details>`;
  }).join('');
  view.innerHTML = `
    <div class="card result-hero fade-in">
      <div class="ring big-ring" data-p="${pct}"><div><b>${pct}%</b><small>${o.total ? `${o.earned}/${o.total} correct` : `${w.points}/${w.possible} pts`}</small></div></div>
      <div><p class="muted" style="margin:0 0 4px">Words ${a.from}–${a.to}, ${MODE_LABEL[a.mode]}${a.retryOf ? ', retry' : ''}</p>
        <div class="verdict">${verdict}</div><p class="muted" style="margin:6px 0 14px">${sub}</p>
        <div class="row">
          ${o.total ? `<span class="pill good">${icon('check', 12)} ${o.earned} correct</span><span class="pill bad">${o.wrong.length} wrong</span>${o.assisted.length ? `<span class="pill warn">${o.assisted.length} assisted</span>` : ''}${o.skipped.length ? `<span class="pill">${o.skipped.length} skipped</span>` : ''}` : ''}
          ${w.count ? `<span class="pill">writing ${w.points}/${w.possible} self-assessed</span>` : ''}
        </div>
        <div class="row" style="margin-top:16px"><button class="btn primary" id="retry">${icon('sync', 17)} Retry this test</button>
          ${nx ? `<button class="btn soft" id="cont">Next words ${nx.from}–${nx.to} ${icon('right', 17)}</button>` : '<a class="btn soft" href="#/test">Review a range</a>'}
          <a class="btn ghost" href="#/">Today</a></div>
        <p class="muted small" style="margin:12px 0 0">Finished ${fmtDate(a.finishedAt)}. One point per correct first answer given without peeking.${w.count ? ' Writing is self-assessed, not marked by a teacher.' : ''}</p>
      </div>
    </div>
    ${misses.length ? `<div class="section-head"><div><h2>Worth another look</h2><p class="muted" style="margin:4px 0 0">${misses.length} word${misses.length === 1 ? '' : 's'} you missed, peeked at or skipped.</p></div></div>
      <div class="vgrid">${misses.map((x) => app.byId.get(a.questions[x.index].entryId)).filter(Boolean).map(vcard).join('')}</div>` : ''}
    <div class="section-head"><div><h2>All questions</h2><p class="muted" style="margin:4px 0 0">Open one to review it. Each answer stays hidden until you press its own button.</p></div></div>${list}`;
  $$('[data-rv]').forEach((b) => {
    b.onclick = () => { const box = $(`#rv${b.dataset.rv}`); const hid = box.classList.toggle('hidden'); b.innerHTML = `${icon(hid ? 'eye' : 'eyeoff', 15)} ${hid ? 'Show answer' : 'Hide answer'}`; };
  });
  $('#retry').onclick = async () => {
    $('#retry').disabled = true;
    try { const n = await api('POST', `/api/attempts/${a.id}/retry`); location.hash = `#/attempt/${n.id}`; }
    catch (e) { toast(esc(e.message)); $('#retry').disabled = false; }
  };
  const c = $('#cont');
  if (c) c.onclick = () => startTest(nx, a.mode, c);
  animateIn();
  if (T.justFinished === a.id) { T.justFinished = null; if (pct >= 80) setTimeout(confetti, 300); }
}

// ================================================================== library (chapter PDFs)
function bookHtml(f) {
  const ch = f.meta && f.meta.chapter;
  const t = String(f.title || f.name).replace(/\s*\(#.*\)\s*$/, '');
  const [k, ...rest] = t.split(': ');
  const name = encodeURIComponent(f.name);
  return `<article class="book" >
    <div class="cover">${ch ? ch : f.kind === 'xlsx' ? 'XLS' : 'PDF'}</div>
    <div><div class="k">${esc(ch ? k : f.kind.toUpperCase())}</div><h3>${esc(ch && rest.length ? rest.join(': ') : t)}</h3>
      <div class="sub">${f.meta && f.meta.first ? `Words ${f.meta.first}–${f.meta.last}, ` : ''}${f.meta && f.meta.pages ? `${f.meta.pages} pages, ` : ''}${mb(f.size)}</div>
      <div class="row">${f.mime === 'application/pdf' ? `<a class="btn small soft" href="/api/library/${name}?inline=1" target="_blank" rel="noopener">${icon('ext', 15)} Open</a>` : ''}
        <a class="btn small ${f.mime === 'application/pdf' ? 'ghost' : 'soft'}" href="/api/library/${name}" download aria-label="Download ${esc(f.name)}">${icon('download', 15)}${f.mime === 'application/pdf' ? '' : ' Download'}</a>
        ${ch ? `<a class="btn small ghost" href="#/learn?ch=${ch}">Study</a>` : ''}</div></div>
  </article>`;
}
async function renderLibrary() {
  view.innerHTML = loading('Loading the library…');
  const files = await api('GET', '/api/library');
  const pdfs = files.filter((f) => f.mime === 'application/pdf').sort((x, y) => ((x.meta.chapter || 99) - (y.meta.chapter || 99)) || x.name.localeCompare(y.name));
  const other = files.filter((f) => f.mime !== 'application/pdf');
  const total = files.reduce((n, f) => n + f.size, 0);
  view.innerHTML = `
    ${glossarTabs('pdf')}<div class="section-head" style="margin-top:0"><div><h1>Printable PDFs</h1>
      <p class="muted" style="margin:6px 0 0;max-width:640px">Printable A4 study cards for every entry: German with article and plural, pronunciation, Bengali and English meaning, usage note and example sentence.</p></div>
      ${files.length ? `<button class="btn primary" id="dlall">${icon('download', 18)} Download all (${files.length} files, ${mb(total)})</button>` : ''}</div>
    ${files.length ? '' : `<div class="card empty">${icon('library', 30)}<p>No files have been added yet.${app.user.admin ? ' Upload them below.' : ' Check back soon.'}</p></div>`}
    <div class="books stagger">${pdfs.map(bookHtml).join('')}</div>
    ${other.length ? `<div class="section-head"><h2>Workbook</h2></div><div class="books">${other.map(bookHtml).join('')}</div>` : ''}
    ${app.user.admin ? ownerLibraryHtml(files) : ''}`;
  const dl = $('#dlall');
  if (dl) {
    dl.onclick = async () => {
      dl.disabled = true;
      toast('Downloading… your browser may ask to allow multiple downloads.', 3600);
      for (const f of [...pdfs, ...other]) {
        const link = document.createElement('a');
        link.href = `/api/library/${encodeURIComponent(f.name)}`; link.download = f.name;
        document.body.append(link); link.click(); link.remove();
        await new Promise((res) => setTimeout(res, 700));
      }
      dl.disabled = false;
    };
  }
  if (app.user.admin) wireOwnerLibrary();
}
function ownerLibraryHtml(files) {
  return `<div class="card" style="margin-top:32px"><h3 style="margin:0 0 6px">Upload library files (owner)</h3>
    <p class="muted">Choose PDF or XLSX files (each under 3.3 MB). Include <code>meta.json</code> in the same selection to fill in chapter titles and page counts. A file with the same name is replaced.</p>
    <div class="row"><input type="file" id="lfiles" multiple accept=".pdf,.xlsx,.json,application/pdf"><button class="btn primary" id="lup">Upload</button></div>
    <div id="lmsg" class="note" style="margin-top:10px" hidden></div>
    ${files.length ? `<table class="list" style="margin-top:14px">${files.map((f) => `<tr><td>${esc(f.name)}</td><td class="muted">${mb(f.size)}</td><td style="text-align:right"><button class="btn small danger" data-del="${esc(f.name)}">Delete</button></td></tr>`).join('')}</table>` : ''}
  </div>`;
}
const toBase64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1] || '');
  r.onerror = () => rej(r.error);
  r.readAsDataURL(file);
});
function wireOwnerLibrary() {
  const msg = (t, kind = '') => { const m = $('#lmsg'); m.hidden = false; m.className = `note ${kind}`; m.innerHTML = t; };
  $('#lup').onclick = async () => {
    const chosen = [...$('#lfiles').files];
    if (!chosen.length) { msg('Choose the files first.', 'warn'); return; }
    const meta = {};
    const mf = chosen.find((f) => f.name.toLowerCase().endsWith('.json'));
    if (mf) {
      try { for (const m of JSON.parse(await mf.text())) meta[String(m.file || '').split('/').pop().toLowerCase()] = m; }
      catch { msg('meta.json could not be read.', 'bad'); return; }
    }
    const up = chosen.filter((f) => /\.(pdf|xlsx)$/i.test(f.name));
    $('#lup').disabled = true;
    let ok = 0;
    for (const [i, f] of up.entries()) {
      const name = f.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '');
      const m = meta[f.name.toLowerCase()] || meta[name] || {};
      msg(`Uploading ${i + 1} of ${up.length}: ${esc(name)}…`);
      try {
        if (f.size > 3_300_000) throw new Error('larger than 3.3 MB');
        const data = await toBase64(f);
        await api('POST', '/api/admin/library', {
          name, kind: name.split('.').pop(), data,
          title: m.title || (name.endsWith('.xlsx') ? 'Complete workbook (Excel)' : f.name.replace(/\.[^.]+$/, '')),
          meta: { chapter: m.chapter, pages: m.pages, first: m.first, last: m.last },
        });
        ok++;
      } catch (e) { msg(`${esc(name)}: ${esc(e.message)}`, 'bad'); $('#lup').disabled = false; return; }
    }
    toast(`${icon('check', 16)} Uploaded ${ok} file${ok === 1 ? '' : 's'}`);
    renderLibrary();
  };
  $$('[data-del]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm(`Delete ${b.dataset.del} from the library? This cannot be undone.`)) return;
      await api('DELETE', `/api/admin/library/${encodeURIComponent(b.dataset.del)}`);
      renderLibrary();
    };
  });
}

// ================================================================== owner, settings page, missing data
const NAMES = { kb: 'Kursbuch', ub: 'Übungsbuch' };
async function renderAdmin() {
  if (!app.user.admin) { view.innerHTML = '<div class="note bad">Only the site owner can open this page.</div>'; return; }
  view.innerHTML = loading('Loading…');
  const b = await api('GET', '/api/admin/books');
  const cover = app.vocab ? LANGS.map((l) => `<tr><td lang="${l.code}">${esc(l.native)}</td><td class="muted">${esc(l.name)}</td><td>${app.vocab.filter((e) => meaning(e, l.code) && langOf(e, l.code) === l.code).length.toLocaleString()} of ${app.vocab.length.toLocaleString()}</td></tr>`).join('') : '';
  view.innerHTML = `<div class="section-head" style="margin-top:0"><h1>Owner tools</h1><a class="btn soft" href="#/library">Printable PDFs</a></div>
    <div class="card" id="obooks"><h2 class="h-sm">Kursbuch and Übungsbuch</h2>
      <p class="muted">Attached books open by themselves for you and for the readers below. They are stored in this site’s private database, never in the public code.</p>
      <table class="list">${Object.entries(b.books).map(([k, x]) => `<tr><td><b lang="de">${NAMES[k]}</b></td><td>${x.pages} of ${x.expected} pages</td><td class="muted">${mb(x.bytes)}</td><td style="text-align:right">${x.files ? `<button class="btn small danger" data-rmbook="${k}">Remove</button>` : ''}</td></tr>`).join('')}</table>
      <p style="margin:16px 0 8px">Choose the project folder <code>data/books</code>. It holds one picture and one text file for every page. Pages that are already here are skipped, so you can stop and go on later.</p>
      <div class="row"><label class="btn">Choose the folder<input type="file" id="bdir" webkitdirectory multiple class="sr"></label><span id="bmsg" role="status" class="muted"></span></div><div class="bar" id="bbar" style="margin-top:12px" hidden><i style="width:0"></i></div></div>
    <form class="card" id="oread"><h2 class="h-sm">Readers</h2><p class="muted">Google addresses that may open the attached books, one per line. Everybody else can open their own PDF.</p>
      <textarea id="rlist" rows="4" spellcheck="false" autocapitalize="off" aria-label="Reader addresses">${esc(b.readers.join('\n'))}</textarea>${b.fixed.length ? `<p class="small muted">Set on the server as well: ${b.fixed.map(esc).join(', ')}</p>` : ''}
      <div class="row" style="margin-top:10px"><button class="btn">Save readers</button><span id="rmsg" role="status" class="muted"></span></div></form>
    <div class="card" id="oai"></div>
    <div class="card"><h2 class="h-sm">Glossar data</h2><p class="muted">${app.vocab ? `${app.vocab.length.toLocaleString()} entries are loaded.` : 'No vocabulary loaded yet.'} Upload <code>data/vocab.json</code> to replace them. Learners keep their progress.</p>
      <div class="row"><input type="file" id="vfile" accept=".json,application/json" aria-label="vocab.json"><button class="btn" id="vup">Upload</button></div><div id="vmsg" style="margin-top:10px"></div>
      ${cover ? `<details class="custom"><summary>Meaning languages</summary><table class="list">${cover}</table></details>` : ''}</div>`;
  $('#bdir').onchange = (ev) => uploadBooks([...ev.target.files], b.books);
  import('./aisetup.js').then((m) => m.drawAI($('#oai'), b.books));
  $$('[data-rmbook]').forEach((x) => { x.onclick = async () => { const k = x.dataset.rmbook; if (!confirm(`Remove the attached ${NAMES[k]} from the site? Notes and answers of all learners stay. You can upload it again.`)) return; await api('DELETE', `/api/admin/books/${k}`); app.books = null; renderAdmin(); }; });
  $('#oread').onsubmit = async (ev) => { ev.preventDefault(); const m = $('#rmsg'); try { const r = await api('PUT', '/api/admin/books/readers', { emails: $('#rlist').value.split(/[\s,;]+/).filter(Boolean) }); m.textContent = r.readers.length ? `Saved: ${r.readers.length} reader${r.readers.length === 1 ? '' : 's'}.` : 'Saved. Only you can open the books.'; } catch (e) { m.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; } };
  $('#vup').onclick = async () => {
    const f = $('#vfile').files[0];
    if (!f) { $('#vmsg').innerHTML = '<div class="note warn">Choose the vocab.json file first.</div>'; return; }
    $('#vup').disabled = true; $('#vmsg').innerHTML = loading('Uploading…');
    try {
      const data = JSON.parse(await f.text()), r = await api('POST', '/api/admin/vocab', data);
      setVocab(data);
      $('#vmsg').innerHTML = `<div class="note good">Uploaded ${r.entries.toLocaleString()} entries.</div>`;
      renderTop();
    } catch (e) { $('#vmsg').innerHTML = `<div class="note bad">${esc(e.message)}</div>`; }
    $('#vup').disabled = false;
  };
}
/** Sends the page files four at a time. Pictures that are already stored with the same size are skipped; the small text files are always renewed. */
async function uploadBooks(files, have) {
  const jobs = [], msg = (t) => { const m = $('#bmsg'); if (m) m.innerHTML = t; };
  for (const f of files) {
    const m = /(?:^|[\\/])(kb|ub)[\\/](\d{3}\.(?:webp|json))$/.exec(f.webkitRelativePath || f.name); if (!m) continue;
    if (m[2].endsWith('.webp') && have[m[1]].names.includes(`${m[2]}:${f.size}`)) continue;
    jobs.push({ f, url: `/api/admin/books/${m[1]}/${m[2]}` });
  }
  if (!jobs.length) { msg(files.length ? 'Nothing new was found. The folder must contain kb and ub with files such as 001.webp.' : ''); return; }
  const bar = $('#bbar'); bar.hidden = false; $('#bdir').disabled = true;
  let n = 0, bad = null; const queue = [...jobs];
  const worker = async () => {
    while (queue.length && !bad) {
      const j = queue.shift();
      for (let k = 0; ; k++) {
        try { const r = await fetch(j.url, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream', 'X-Requested-With': 'fetch' }, body: j.f }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `the server answered ${r.status}`); break; } catch (e) { if (k >= 3) { bad = `${j.f.name}: ${e.message}`; return; } await new Promise((ok) => setTimeout(ok, 800 * (k + 1))); }
      }
      n++; msg(`${n} of ${jobs.length} files uploaded. Keep this page open.`); $('i', bar).style.width = `${(100 * n) / jobs.length}%`;
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker)); app.books = null;
  if (bad) { msg(`<span style="color:var(--bad)">Stopped at ${esc(bad)}. Choose the folder again to go on.</span>`); $('#bdir').disabled = false; return; }
  toast(`${icon('check', 16)} ${n} files uploaded. The books now open by themselves.`, 4500); if (location.hash.startsWith('#/admin')) renderAdmin();
}
function renderMe() {
  view.innerHTML = `<div class="section-head" style="margin-top:0"><h1>Settings</h1></div><div class="card" id="mecard" style="max-width:760px"></div>`;
  const draw = () => { $('#mecard').innerHTML = settingsHtml(); wireSettings($('#mecard'), draw); };
  draw();
}
function renderMissing() {
  view.innerHTML = `<div class="card" style="max-width:640px;margin:24px auto"><h1>Almost ready</h1>
    <p>The vocabulary has not been added to this site yet. It is kept out of the public code repository because it comes from the copyrighted Klett glossary.</p>
    ${app.user.admin ? '<p><a class="btn primary" href="#/admin">Upload the vocabulary now</a></p>' : '<p class="muted">Please ask the site owner to add it, then reload this page.</p>'}</div>`;
}

// ================================================================== router
let bookMod = null;
async function route(opts = {}) {
  clearTimeout(T.adv);
  if (bookMod) bookMod.leaveBook();
  app.keys = null; app.ctrlKeys = null;
  stopSpeaking(); $('#dock')?.remove(); $('.we-pop')?.remove();
  import('./timer.js').then((m) => { if (app.user && !app.timerOn) { app.timerOn = true; m.initTimer(); } m.showTimer(!!app.user); }).catch(() => {});
  closeSheet();
  renderTop();
  if (!app.user) { renderLanding(); if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' }); return; }
  document.body.classList.remove('landing');
  const [path, query] = (location.hash || '#/').slice(1).split('?');
  const params = new URLSearchParams(query || '');
  try {
    if (path === '/admin') await renderAdmin();
    else if (path === '/me') renderMe();
    else if (app.vocabMissing || !app.vocab) renderMissing();
    else if (path === '/' || path === '') await renderHome();
    else if (path === '/learn' || path === '/study') await renderLearn(params);
    else if (path === '/kursbuch' || path === '/uebungsbuch') { bookMod ||= await import('./book.js'); await bookMod.renderBook(path === '/kursbuch' ? 'kb' : 'ub', params); }
    else if (path === '/hoeren') await (await import('./listening.js')).renderListening(params);
    else if (path === '/mistakes') await (await import('./mistakes.js')).renderMistakes(params);
    else if (path === '/plan') await (await import('./plan.js')).renderPlan(params);
    else if (path === '/test') await renderSetup(params);
    else if (path === '/library') await renderLibrary();
    else if (path === '/practice') await renderPractice();
    else if (path === '/grammar') (await import('./grammar.js')).renderGrammar(params);
    else if (path.startsWith('/attempt/')) await renderAttempt(path.split('/')[2]);
    else if (path.startsWith('/result/')) await renderResult(path.split('/')[2]);
    else view.innerHTML = `<div class="card empty"><h2>Page not found</h2><p><a href="#/">Go home</a></p></div>`;
  } catch (e) {
    if (e.status === 401) { app.user = null; route(); return; }
    view.innerHTML = `<div class="note bad">${esc(e.message)}</div><p><a href="#/">Back home</a></p>`;
  }
  if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' });
}
window.addEventListener('hashchange', () => { if (T.dirty) saveNow(); route(); });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('#sheet')) { closeSheet(); return; }
  if ((ev.ctrlKey || ev.metaKey) && app.ctrlKeys) { app.ctrlKeys(ev); return; }
  if ($('#sheet') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (app.keys) app.keys(ev);
});

export { $, $$, view, esc, icon, api, app, lang, langInfo, meaning, textIn, toast, xpPop, confetti, speak, stopSpeaking, listen, loading, local, calm, typing, fmtDate, dayKey, chapterOf, cardState, loadCards, loadBooks, practiceTabs, route };

(async function init() {
  applyTheme();
  const me = api('GET', '/api/me').then((r) => r.user, () => null);
  try { app.config = await api('GET', '/api/config'); } catch {
    document.documentElement.classList.remove('was-in');
    if (!$('[data-landing]')) view.innerHTML = LANDING;
    $$('.gsi-msg').forEach((m) => { m.textContent = 'The server could not be reached. Please reload in a moment.'; });
    return;
  }
  if (Array.isArray(app.config.langs) && app.config.langs.length) app.langCodes = app.config.langs;
  const user = await me;
  if (user) await afterSignIn(user); else { try { localStorage.removeItem('nw.in'); } catch { /* private mode */ } route(); }
})();
