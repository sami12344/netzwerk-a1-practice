// The reading voice: what is read on a page (made-up text) and the player with its exact pause.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildPage } from '../public/layout.js';
import { script, Reader } from '../public/voice.js';

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Lines of [x, y, text]; every letter is 0.01 wide. */
function make(lines, { marks = [], fields = [] } = {}) {
  const raw = []; lines.forEach(([x, y, text], line) => { let at = x; text.split(' ').forEach((t, k) => { raw.push({ text: t, line, first: k === 0, conf: 96, box: { x: at, y, w: t.length * 0.01, h: 0.012 } }); at += t.length * 0.01 + 0.006; }); });
  return buildPage({ raw, marks, fields, known: () => true, aspect: 0.71 });
}
const said = (pg, page = 20, book = 'ub') => script(pg, { book, page, aspect: 0.71 }).map((s) => s.text);

describe('what the voice reads on a page', () => {
  test('leaves out the running head, the page number, exercise letters and tick boxes', () => {
    const pg = make([[0.1, 0.025, 'über Tiere sprechen'], [0.06, 0.2, 'a'], [0.1, 0.2, 'Lesen Sie den Text.'], [0.1, 0.3, 'B Der Hund schläft.'], [0.1, 0.35, '3. Die Katze trinkt Milch.'], [0.8, 0.96, 'zwanzig']]);
    assert.deepEqual(said(pg), ['Lesen Sie den Text.', 'Der Hund schläft.', 'Die Katze trinkt Milch.']);
  });
  test('reads across a blank, but not into the next column', () => {
    const lines = [[0.1, 0.3, '1. Der Hund'], [0.4, 0.3, '(schlafen) gern.'], [0.1, 0.36, '2. Die Katze'], [0.6, 0.36, '5. Wir spielen.']];
    const fields = [{ type: 'line', x: 0.225, y: 0.296, w: 0.16, h: 0.0175 }, { type: 'line', x: 0.24, y: 0.356, w: 0.34, h: 0.0175 }];
    assert.deepEqual(said(make(lines, { fields })), ['Der Hund … (schlafen) gern.', 'Die Katze', 'Wir spielen.']);
    assert.ok(!said(make(lines)).includes('Der Hund … (schlafen) gern.'), 'a gap without a printed line is a column');
  });
  test('the word list on the side keeps its own sentences', () => {
    const lines = [[0.1, 0.3, 'Der Hund'], [0.4, 0.3, 'schläft gern.']], fields = [{ type: 'line', x: 0.2, y: 0.296, w: 0.19, h: 0.0175 }];
    assert.deepEqual(make(lines, { fields }).sentences.map((s) => s.text), make(lines).sentences.map((s) => s.text));
  });
  test('words are spoken, not their signs', () => {
    assert.deepEqual(said(make([[0.1, 0.3, 'er/es/sie spielt'], [0.1, 0.4, 'der Hund, -e'], [0.1, 0.5, 'Von 8:00—14:00 Uhr.']])), ['er, es, sie spielt', 'der Hund,', 'Von 8:00 bis 14:00 Uhr.']);
  });
  test('long sentences are cut into short pieces and no word is lost', () => {
    const text = Array.from({ length: 9 }, () => 'der kleine Hund schläft,').join(' '), pg = make([[0.01, 0.3, text]]); pg.words.forEach((w) => { w.box.x /= 3; w.box.w /= 3; });
    const [s] = script(pg, { book: 'ub', page: 20, aspect: 0.71 });
    assert.ok(s.parts.length > 1 && s.parts.every((x) => x.text.length <= 150)); assert.equal(s.parts.map((x) => x.text).join(' '), text);
    s.parts.forEach((x) => x.words.forEach((w) => assert.ok(x.text.slice(w.at).startsWith(pg.words[w.i].t))));
  });
});

/** A pretend device voice: says one word every 10 ms and reports it, like a real one. */
function speech(log) {
  let run = null;
  return { log, get speaking() { return !!run; }, pending: false, resume() {}, cancel() { const u = run; run = null; if (u) setTimeout(() => u.onerror?.({ error: 'interrupted' })); },
    speak(u) { run = u; log.push(u.text); u.onstart?.(); const at = [...u.text.matchAll(/\S+/g)].map((m) => m.index); let k = 0; const step = () => { if (run !== u) return; if (k === at.length) { run = null; u.onend?.(); return; } u.onboundary?.({ name: 'word', charIndex: at[k++] }); setTimeout(step, 10); }; setTimeout(step, 5); } };
}
class Utterance { constructor(text) { this.text = text; } }
const line = (text, para = 0) => { let at = 0; const words = text.split(' ').map((t, i) => { const w = { i, at }; at += t.length + 1; return w; }); return { para, words: words.map((w) => w.i), text, parts: [{ text, words }] }; };
const player = (over = {}) => { const log = [], seen = [], ss = speech(log), v = new Reader({ state: (s) => seen.push(s), word: (i) => { v.at = i; }, end: () => seen.push('end'), error: (m) => seen.push(`error ${m}`) }, { speechSynthesis: ss, SpeechSynthesisUtterance: Utterance, pickVoice: () => ({ lang: 'de-DE' }), ...over }); return { v, log, seen, ss }; };
const LINES = [line('eins zwei drei vier fünf sechs'), line('sieben acht neun'), line('zehn elf')];

describe('the player', () => {
  test('reads on by itself to the end', async () => {
    const { v, log, seen } = player(); v.load(LINES); v.play(); await sleep(1100);
    assert.deepEqual(log, LINES.map((l) => l.text)); assert.deepEqual(seen, ['play', 'end']);
  });
  test('pausing keeps the word, and nothing is said until play', async () => {
    const { v, log } = player(); v.load(LINES); v.play(); await sleep(40); v.pause(); const n = v.at; await sleep(500);
    assert.equal(v.state, 'pause'); assert.equal(log.length, 1); assert.ok(n > 0 && n < 5);
    v.play(); await sleep(120); assert.equal(log[1], LINES[0].text.split(' ').slice(n).join(' '));  v.stop();
  });
  test('pausing between two sentences goes on with the next one', async () => {
    const { v, log } = player(); v.load(LINES); v.i = 1; v.play(); await sleep(90); assert.equal(v.i, 2); v.pause(); await sleep(450); assert.equal(log.length, 1); v.play(); await sleep(120); assert.equal(log[1], 'zehn elf'); v.stop();
  });
  test('sentence forward and back; a new page goes on, a paused one waits', async () => {
    const { v, log } = player(); v.load(LINES); v.play(); v.jump(1); await sleep(100); assert.equal(log.at(-1), LINES[1].text);
    v.load([line('neue Seite')]); await sleep(120); assert.equal(log.at(-1), 'neue Seite');
    v.pause(); const n = log.length; v.load(LINES); await sleep(200); assert.equal(log.length, n); assert.equal(v.i, 0); v.stop();
  });
  test('voices and sound files that do not report their words: the word follows the time', async () => {
    const heard = [], mute = { get speaking() { return true; }, pending: false, resume() {}, cancel() {}, speak(u) { u.onstart?.(); } };
    const v = new Reader({ word: (i) => heard.push(i) }, { speechSynthesis: mute, SpeechSynthesisUtterance: Utterance, pickVoice: () => ({ lang: 'de-DE' }) }); v.pace = 25;
    v.load(LINES); v.play(); await sleep(900); v.stop(); const n = heard.length; assert.ok(new Set(heard).size >= 3 && heard.every((x, k) => !k || x >= heard[k - 1]), heard.join()); await sleep(200); assert.equal(heard.length, n);
    const seen = []; let el; class Sound { constructor() { el = this; this.paused = true; this.duration = 2; this.currentTime = 0; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
    const f = new Reader({ word: (i) => seen.push(i) }, { Audio: Sound, pickVoice: () => null }); f.load(LINES); f.play(); await sleep(150); el.currentTime = 1; await sleep(150); el.currentTime = 1.9; await sleep(150); f.stop();
    assert.equal(seen[0], 0); assert.ok(seen.includes(3) || seen.includes(2)); assert.equal(seen.at(-1), 5);
  });
  test('when something else takes the voice away it pauses instead of skipping', async () => {
    const { v, seen, ss } = player(); v.load(LINES); v.play(); await sleep(25); ss.cancel(); await sleep(30); assert.equal(v.state, 'pause'); assert.equal(v.i, 0); assert.ok(!seen.includes('end'));
  });
  test('without a German voice it plays sound files and pauses at the second', async () => {
    const made = []; class Sound { constructor() { this.paused = true; this.plays = 0; made.push(this); } play() { this.paused = false; this.plays++; return Promise.resolve(); } pause() { this.paused = true; } }
    const { v, seen } = player({ pickVoice: () => null, Audio: Sound }); v.load(LINES); v.play(); const a = made[0], src = a.src; assert.match(src, /^https:\/\/translate\.google\.com\/.*eins%20zwei/);
    v.pause(); assert.ok(a.paused); v.play(); assert.equal(a.src, src); assert.equal(a.plays, 2);
    a.onended(); await sleep(380); assert.match(a.src, /sieben%20acht/); assert.equal(made.length, 1, 'phones allow sound only from the element that was tapped');
    a.onerror(); assert.equal(v.state, 'pause'); assert.match(seen.at(-1), /internet connection/); v.stop();
  });
});
