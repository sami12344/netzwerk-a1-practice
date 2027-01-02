// Long words taken apart, and the English subtitles of the reading voice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLexicon } from '../public/lexicon.js';
import { createParts, splitWords } from '../public/lexicon-parts.js';
import { Subtitles } from '../public/subtitle.js';

const noun = (lemma, article, en, o = {}) => ({ id: 1, kind: 'noun', de: `${article} ${lemma}`, noun: lemma, article, en, bn: en, ...o });
const L = createLexicon([noun('Geburtstag', 'der', 'birthday'), noun('Kalender', 'der', 'calendar'), noun('Geburtstagskalender', 'der', 'birthday calendar'), noun('Kartoffel', 'die', 'potato'), noun('Antwort', 'die', 'answer'),
  noun('Kopf', 'der', 'head'), noun('Schmerz', 'der', 'pain'), noun('Kopfschmerzen', 'die', 'headache', { number: 'Pl' }), { id: 9, kind: 'verb', de: 'füllen', en: 'to fill', bn: 'ভরা' }, { id: 8, kind: 'verb', de: 'aus|füllen', en: 'to fill in', bn: 'পূরণ করা' }]);
const parts = createParts(L), of = (w) => parts(L.lookup(w)[0]?.a), words = (w) => of(w)?.map((p) => (p.art ? `${p.art} ${p.word}` : p.word));

test('every piece brings its own article and meaning, and says when it is long itself', () => {
  const p = of('Geburtstagskalender');
  assert.deepEqual(words('Geburtstagskalender'), ['der Geburtstag', 'der Kalender']);
  assert.equal(p[0].en, 'birthday'); assert.equal(p[0].link, 's'); assert.deepEqual(p[0].sub, ['Geburt', 'Tag']);
  assert.equal(p.map((x) => x.piece + x.link).join('').toLowerCase(), 'geburtstagskalender'); // the top line of the diagram
});
test('words that only look long stay whole', () => { for (const w of ['Kartoffel', 'Antwort']) assert.equal(of(w), null); });
test('numbers, separable verbs and plurals', () => {
  assert.deepEqual(of('einundzwanzig').map((p) => p.en), ['1', 'and', '20']);
  assert.deepEqual(parts({ lemma: 'sechzehn', pos: 'num' }).map((p) => p.word), ['sechs', 'zehn']);
  assert.deepEqual(words('ausfüllen'), ['aus', 'füllen']);
  assert.deepEqual(words('Kopfschmerzen'), ['der Kopf', 'die Schmerzen']);
});
test('the split list is clean: pieces join to the word, nothing is cut to a stump', () => {
  assert.ok(splitWords.size > 580);
  for (const [w, ps] of splitWords) {
    assert.equal(ps.map((p) => (p.piece + p.link).toLowerCase()).join(''), w.toLowerCase());
    assert.ok(ps.length >= 2 && ps.every((p) => p.piece.length >= 2), w);
  }
});
const file = new URL('../data/vocab.json', import.meta.url);
test('with the course vocabulary every listed noun can be explained', { skip: !fs.existsSync(file) }, () => {
  const full = createLexicon(JSON.parse(fs.readFileSync(file))), split = createParts(full), bad = [], art = [];
  for (const w of splitWords.keys()) {
    const a = full.byLemma.get(w) || { lemma: w, noun: w, pos: /^[a-zäöü]/.test(w) ? 'adj' : 'noun' }, p = split(a);
    if (!p || p.some((x) => !x.en || !x.bn || /\(/.test(x.word)) || p.map((x) => x.piece + x.link).join('').toLowerCase() !== w.toLowerCase()) bad.push(w);
    else if (a.article && p.at(-1).art && !p.at(-1).art.split('/').includes(a.article)) art.push(w);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(art.sort(), ['Gegenteil', 'Mittwoch']); // the two real exceptions: das Gegenteil, der Mittwoch
});

const fake = (state, log = []) => ({ Translator: { availability: async () => state, create: async ({ monitor }) => { log.push('create'); monitor({ addEventListener: (_, f) => f({ loaded: 0.5 }) }); return { translate: async (t) => { log.push(t); return ` in English: ${t} `; } }; } } });
const tick = () => new Promise((r) => { setTimeout(r, 5); });
test('subtitles: a translator that is ready is used at once, every sentence is asked for once', async () => {
  const log = []; let n = 0; const s = new Subtitles(() => { n++; }, fake('available', log));
  assert.equal(await s.check(), 'ready'); assert.equal(s.get('Guten Tag.'), null); assert.equal(s.get('Guten Tag.'), null); await tick();
  assert.equal(s.get('Guten Tag.'), 'in English: Guten Tag.'); assert.deepEqual(log, ['create', 'Guten Tag.']); assert.ok(n >= 2);
});
test('subtitles: nothing is downloaded before the learner says so', async () => {
  const log = [], s = new Subtitles(() => {}, fake('downloadable', log));
  assert.equal(await s.check(), 'ask'); s.get('Hallo'); await tick(); assert.deepEqual(log, []);
  assert.equal(await s.start(), true); assert.equal(s.part, 0.5); s.get('Hallo'); await tick(); assert.equal(s.get('Hallo'), 'in English: Hallo');
});
test('subtitles: without a translator, or when it fails, reading goes on', async () => {
  assert.equal(await new Subtitles(() => {}, {}).check(), 'none');
  assert.equal(await new Subtitles(() => {}, { Translator: { availability: async () => { throw new Error('blocked'); } } }).check(), 'none');
  const s = new Subtitles(() => {}, { Translator: { availability: async () => 'downloadable', create: async () => { throw new Error('no space'); } } }); await s.check(); assert.equal(await s.start(), false); assert.equal(s.state, 'ask');
});
