// The reading voice: which German voice speaks, what a book page sounds like, and a player that reads on until it is paused.
// script() and Reader know nothing about the page around them, so both are tested without a browser.
import { paragraphs, sentences, BOOKS } from './layout.js';

// ================================================================== the voice
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } } };
export const germanVoices = () => { try { return speechSynthesis.getVoices().filter((v) => /^de/i.test(v.lang || '')); } catch { return []; } };
/** The voice the learner chose, else the most natural German voice of this device, else none. */
export function pickVoice() {
  const all = germanVoices(), name = store.get('nw.voice')?.name;
  return all.find((v) => v.name === name) || all.find((v) => /natural|online|premium|enhanced|google/i.test(v.name)) || all.find((v) => /DE$/i.test(v.lang)) || all[0] || null;
}
/** Spoken German from Google Translate, for devices without a German voice. It takes at most 200 characters at a time. */
export const spokenUrl = (text) => `https://translate.google.com/translate_tts?ie=UTF-8&tl=de&client=tw-ob&q=${encodeURIComponent(text)}`;

// ================================================================== what is read on a page, and in which order
const NUM = /^(?:\d+\s*)?(?:hundert|und|einund|eins|ein|zwei|drei|vier|fünf|sechs|sech|sieben|sieb|acht|neun|zehn|elf|zwölf|zwanzig|dreißig|zig)+(?:\s*\d+)?$/i;
const LABEL = /^(Person|Partner|Partnerin|Text|Bild|Foto|Dialog|Gruppe|Teil|Vitamin|Anzeige|Situation)$/;
const wordy = /\p{L}{2}/u;
/** One printed word as it should be spoken, or '' for what is not language: tick boxes, plural endings, exercise letters, blank lines. */
function spoken(w, before) {
  const t = w.t.replace(/[_|•●○©®→▶►*#<>~^=\\{}]+/g, ' ').replace(/[[\]]/g, '').trim();
  if (!/[\p{L}\p{N}]/u.test(t)) return '';
  if (/^[("“”¨]*[-–—]\(?\p{L}{0,3}\)?\p{L}{0,2}[)"“”,.;]*$/u.test(t)) return ''; // "-en", "(“)-e" behind a noun
  if (/^[("„]?\p{L}[).:,"“]?$/u.test(t) && !LABEL.test(before)) return ''; // a, B, c) in front of an answer
  return t.replace(/^\/+|\/+$/g, '').replace(/(\d)[–—]+(?=\d)/g, '$1 bis ').replace(/(\p{L})\/(?=\p{L})/gu, '$1, ').replace(/(\p{L}{2})[-–—]{2,}/gu, '$1');
}
const LIMIT = 150; // short pieces: some voices stop in the middle of long ones
/** Cuts a long sentence where one would breathe. Every piece keeps the place of its words. */
function pieces(tokens) {
  const out = []; let cur = null;
  const size = (from) => { let n = 0; for (let k = from; k < tokens.length; k++) { n += tokens[k].t.length + 1; if (/[,;:–]$/.test(tokens[k].t)) break; } return n; };
  tokens.forEach((x, k) => {
    if (!cur || cur.text.length + x.t.length + 1 > LIMIT || (cur.text.length > 40 && /[,;:–]$/.test(tokens[k - 1].t) && cur.text.length + size(k) > LIMIT)) { cur = { text: '', words: [] }; out.push(cur); }
    if (cur.text) cur.text += ' ';
    cur.words.push({ i: x.i, at: cur.text.length }); cur.text += x.t;
  });
  return out;
}
/**
 * The page as a list of sentences to read. It follows the exercises from top to bottom, reads across the blanks of a line,
 * and leaves out the running head, the page number, exercise numbers, tick boxes and marks.
 */
export function script(pg, { book, page, aspect }) {
  const blanks = new Set(), chains = paragraphs(pg.words, aspect, pg.fields.filter((f) => f.type === 'line'), blanks);
  const top = (c) => c[0].box.y, order = chains.map((c) => c);
  for (let k = 1; k < order.length; k++) for (let j = k; j > 0 && Math.abs(top(order[j]) - top(order[j - 1])) < 0.012 && order[j][0].box.x < order[j - 1][0].box.x; j--) [order[j], order[j - 1]] = [order[j - 1], order[j]];
  const opener = BOOKS[book]?.parts.some(([, a]) => page === a || page === a + 1), head = book === 'kb' ? 0.075 : 0.045;
  const at = (y) => { let k = -1; pg.exercises.forEach((e, i) => { if (y >= e.y0 - 0.002) k = i; }); return k; };
  const out = [];
  order.forEach((c, para) => {
    for (const ws of sentences(c)) {
      const y = Math.min(...ws.map((w) => w.box.y)), text = ws.map((w) => w.t).join(' ');
      if ((y < head && !opener) || (y > 0.92 && NUM.test(text.replace(/[^\p{L}\p{N} ]/gu, '').trim()))) continue;
      const tokens = [];
      ws.forEach((w, k) => {
        const before = tokens.at(-1), t = !tokens.length && /^\(?\d{1,2}(\s?[a-h])?[.):,]?$/.test(w.t) && ws.length > 1 ? '' : spoken(w, ws[k - 1]?.core || '');
        if (blanks.has(w.i) && before && !/[.,!?;:…]$/.test(before.t)) before.t += ' …';
        if (!t) return;
        if (before && /\p{Ll}-$/u.test(before.t) && /^\p{Ll}/u.test(t) && !/^(und|oder)$/.test(t)) before.t = before.t.slice(0, -1) + t; // a word divided at the end of a line
        else tokens.push({ i: w.i, t });
      });
      if (!wordy.test(tokens.map((x) => x.t).join(' '))) continue;
      out.push({ ex: at(y + ws[0].box.h / 2), para, words: ws.map((w) => w.i), text: tokens.map((x) => x.t).join(' '), parts: pieces(tokens) });
    }
  });
  return out.map((s, k) => ({ ...s, k })).sort((a, b) => a.ex - b.ex || a.k - b.k);
}

// ================================================================== the player
/**
 * Reads a list of sentences one after the other. Pausing keeps the exact place: the word for voices that report it, the second for sound files.
 * on: { state(state), line(index), word(pageWord), end(), error(message) }
 */
export class Reader {
  constructor(on = {}, env = globalThis) { this.on = on; this.env = env; this.items = []; this.i = 0; this.p = 0; this.off = 0; this.state = 'off'; this.rate = 1; this.t = 0; this.pace = 72; }
  get item() { return this.items[this.i]; }
  set(s) { if (this.state !== s) { this.state = s; this.on.state?.(s); } }
  /** Silences whatever is being said. Everything that belonged to it is ignored from now on. */
  hush() {
    this.t++; clearTimeout(this.wait); clearInterval(this.watch); clearInterval(this.beat);
    if (this.a && !this.a.paused) this.a.pause();
    if (this.u) { this.u = null; this.quiet = Date.now(); try { this.env.speechSynthesis.cancel(); } catch { /* unsupported */ } }
  }
  load(items, i = 0) { const go = this.state === 'play'; this.hush(); this.items = items; this.place(i); if (go && items.length) this.say(); }
  place(i) { this.i = Math.max(0, Math.min(this.items.length - 1, i)); this.p = 0; this.off = 0; this.src = null; this.on.line?.(this.i); }
  play() { if (!this.items.length) return; this.set('play'); this.hush(); this.say(); }
  pause() { if (this.state !== 'play') return; this.hush(); this.set('pause'); }
  toggle() { if (this.state === 'play') this.pause(); else this.play(); }
  jump(i) { if (!this.items.length) return; this.hush(); this.place(i); if (this.state === 'play') this.say(); }
  stop() { this.hush(); this.src = null; this.items = []; this.set('off'); }
  speed(r) { this.rate = r; if (this.a) this.a.playbackRate = r; if (this.state === 'play' && this.u) { this.hush(); this.say(); } }
  fail(m) { this.hush(); this.set('pause'); this.on.error?.(m); }
  say() {
    const part = this.item?.parts[this.p]; if (!part) { this.next(); return; }
    this.on.line?.(this.i);
    const v = this.env.pickVoice ? this.env.pickVoice() : pickVoice();
    if (v) this.own(part, v); else this.file(part);
  }
  /** Voices that do not report their words: the place is worked out from the time that has passed. at() gives the letter reached, or -1. */
  follow(part, at) {
    const t = this.t; clearInterval(this.beat);
    this.beat = setInterval(() => { if (t !== this.t) return; const k = at(); if (k < 0) return; const w = part.words.filter((x) => x.at <= k).at(-1); if (w) this.on.word?.(w.i); }, 120);
  }
  own(part, v) {
    const t = this.t, from = this.off, ss = this.env.speechSynthesis, u = new this.env.SpeechSynthesisUtterance(part.text.slice(from)); let begun = false, idle = 0, heard = false, since = 0;
    u.voice = v; u.lang = v.lang; u.rate = this.rate; this.u = u; // kept here, because Chrome forgets an utterance nobody holds and then never reports its end
    u.onstart = () => { begun = true; since = Date.now(); if (t === this.t) this.follow(part, () => { const ms = Date.now() - since; return heard || ms < 450 ? -1 : from + (ms * this.rate) / this.pace; }); };
    u.onboundary = (e) => { if (t !== this.t || (e.name && e.name !== 'word')) return; begun = true; heard = true; this.off = from + e.charIndex; const w = part.words.filter((x) => x.at <= this.off + 1).at(-1); if (w) this.on.word?.(w.i); };
    u.onend = () => { if (t !== this.t) return; const n = part.text.length - from; if (!heard && since && n > 25) this.pace = Math.min(160, Math.max(35, ((Date.now() - since) * this.rate) / n)); this.u = null; this.next(); };
    u.onerror = (e) => { if (t !== this.t) return; if (e.error === 'interrupted' || e.error === 'canceled') { this.u = null; this.pause(); } else { this.u = null; this.fail('The German voice of this device did not start. Press play to try again.'); } };
    const go = () => { if (t !== this.t) return; ss.resume?.(); ss.speak(u); };
    // a voice needs a moment after it was cut off, otherwise the next sentence is swallowed
    if (Date.now() - (this.quiet || 0) < 80) this.wait = setTimeout(go, 80); else go();
    this.watch = setInterval(() => { // some voices never report the end of a sentence
      if (t !== this.t) return; if (ss.speaking || ss.pending) { idle = 0; return; }
      if (++idle < 3) return; this.u = null; if (begun) this.next(); else this.fail('The German voice of this device did not start. Press play to try again.');
    }, 700);
  }
  file(part) {
    const t = this.t, url = spokenUrl(part.text), a = (this.a ||= new this.env.Audio()); // one element for all sentences: phones only allow sound from an element that was started by a tap
    if (this.src !== url) { this.src = url; a.src = url; }
    a.preservesPitch = true; a.defaultPlaybackRate = this.rate; a.playbackRate = this.rate;
    a.onended = () => { if (t === this.t) this.next(); };
    this.follow(part, () => (a.duration > 0 ? (part.text.length * Math.max(0, a.currentTime - 0.1)) / Math.max(0.3, a.duration - 0.4) : -1));
    const bad = () => { if (t === this.t) { this.src = null; this.fail('The voice could not be loaded. Check the internet connection, then press play.'); } };
    a.onerror = bad; Promise.resolve(a.play()).catch((e) => { if (t !== this.t || e?.name === 'AbortError') return; if (e?.name === 'NotAllowedError') this.pause(); else bad(); });
  }
  next() {
    this.hush(); this.off = 0; this.src = null;
    if (this.p + 1 < (this.item?.parts.length || 0)) { this.p++; this.say(); return; }
    if (this.i + 1 >= this.items.length) { this.on.end?.(); return; }
    const t = this.t, far = this.items[this.i + 1].para !== this.item.para; this.i++; this.p = 0;
    this.wait = setTimeout(() => { if (t === this.t && this.state === 'play') this.say(); }, far ? 600 : 300);
  }
}
