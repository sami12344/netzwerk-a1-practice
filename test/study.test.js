// Tests for the study features. Everything here uses made-up sentences; no book content is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { units, schedule, studyDays, addDays } from '../public/plan-engine.js';
import * as T from '../public/timer-core.js';
import { compareAnswer, compareWords, parseKey } from '../public/grade.js';
import { createLexicon } from '../public/lexicon.js';
import { buildPage, normaliseMarks, chapterOfPage, exerciseKind, mergePasses, BOOKS } from '../public/layout.js';

const chapters = Array.from({ length: 12 }, (_, i) => ({ chapter: i + 1, first: i * 160 + 1, last: (i + 1) * 160 }));
const everyDay = [0, 1, 2, 3, 4, 5, 6];

test('plan: all areas advance together, ids are unique, every book page appears exactly once', () => {
  const all = units({ chapters });
  assert.equal(new Set(all.map((u) => u.id)).size, all.length);
  for (const book of ['kb', 'ub']) {
    const pages = all.filter((u) => u.area === book).flatMap((u) => Array.from({ length: u.to - u.from + 1 }, (_, i) => u.from + i));
    const want = BOOKS[book].parts.reduce((n, [, a, b]) => n + b - a + 1, 0);
    assert.equal(pages.length, want); assert.equal(new Set(pages).size, want);
  }
  const first = all.slice(0, 12);
  for (const a of ['kb', 'ub', 'hoeren', 'vocab', 'fehler']) assert.ok(first.some((u) => u.area === a), `${a} appears early`);
  assert.ok(first.every((u) => u.chapter === 1), 'tasks stay in the same chapter');
});

test('plan: respects study days and minutes, spreads missed work, explains an impossible date', () => {
  const all = units({ chapters }), today = '2026-12-28';
  const settings = { start: today, target: addDays(today, 180), minutes: 60, days: [1, 2, 3, 4, 5] };
  const p = schedule({ settings, all, today });
  assert.ok(p.fits); assert.ok(p.finish <= settings.target);
  for (const [day, list] of p.days) { assert.ok(studyDays(day, day, settings.days).length, `${day} is a study day`); assert.ok(list.reduce((n, u) => n + u.minutes, 0) <= 75); }
  assert.equal([...p.days.values()].flat().length, all.length, 'nothing is lost or doubled');
  const late = schedule({ settings, all, today: addDays(today, 30) });
  assert.ok(late.behind > 0); assert.equal([...late.days.values()].flat().length, all.length); assert.ok([...late.days.keys()].every((d) => d >= addDays(today, 30)));
  const tight = schedule({ settings: { ...settings, target: addDays(today, 10) }, all, today });
  assert.equal(tight.fits, false); assert.ok(tight.need > 60); assert.ok(tight.finish > addDays(today, 10), 'tells the real finish date');
});

test('plan: finished, moved, skipped and own tasks', () => {
  const all = units({ chapters }), today = '2026-12-28', settings = { start: '2026-12-21', target: '2027-06-30', minutes: 60, days: everyDay };
  const state = new Map([[all[0].id, { status: 'done', doneDay: '2026-12-27' }], [all[1].id, { status: 'todo', day: '2026-12-31' }], [all[2].id, { status: 'skipped' }], [all[3].id, { status: 'todo', day: '2026-12-26' }]]);
  const p = schedule({ settings, all, state, own: [{ id: 'own:1', title: 'Call my tandem partner', minutes: 15, area: 'own', day: today, status: 'todo' }], today });
  assert.equal(p.done, 1); assert.ok(p.days.get('2026-12-27').some((u) => u.id === all[0].id));
  assert.ok(p.days.get('2026-12-31').some((u) => u.id === all[1].id && u.pinned));
  assert.ok(![...p.days.values()].flat().some((u) => u.id === all[2].id));
  assert.ok(p.today.some((u) => u.id === all[3].id && u.overdue)); assert.ok(p.today.some((u) => u.id === 'own:1'));
});

test('timer: survives refresh, background tabs and sleep; focus and break time stay separate', () => {
  const cfg = { ...T.DEFAULTS, focus: 25, short: 5, long: 15, every: 2, auto: false }, t0 = Date.parse('2026-12-28T10:00:00Z'), min = 60000;
  let t = T.start(T.fresh(cfg), t0, 'a');
  t = JSON.parse(JSON.stringify(t)); // page refresh
  assert.equal(T.remaining(t, t0 + 10 * min), 15 * min);
  t = T.pause(t, t0 + 10 * min); assert.equal(T.remaining(t, t0 + 60 * min), 15 * min, 'a pause does not count down');
  t = T.start(t, t0 + 60 * min, 'x'); assert.equal(t.id, 'a', 'same session after a pause');
  const woke = T.advance(t, cfg, t0 + 5 * 60 * min, () => 'b'); // laptop slept for hours
  assert.equal(woke.saved.seconds, 25 * 60, 'only the planned time counts, not the sleep'); assert.equal(woke.saved.kind, 'focus');
  assert.equal(woke.t.phase, 'short'); assert.equal(woke.t.status, 'idle');
  const auto = T.advance(T.start(T.fresh({ ...cfg }), t0, 'c'), { ...cfg, auto: true }, t0 + 25 * min + 500, () => 'd');
  assert.equal(auto.t.status, 'running'); assert.equal(auto.t.phase, 'short');
  const slept = T.advance(T.start(T.fresh(cfg), t0, 'c'), { ...cfg, auto: true }, t0 + 99 * min, () => 'd'); assert.equal(slept.t.status, 'idle', 'no automatic start after a long sleep');
  const early = T.cut(T.start(T.fresh(cfg), t0, 'e'), cfg, t0 + 12 * min, { skip: true }); assert.equal(early.saved.seconds, 720); assert.equal(early.t.phase, 'short');
  assert.equal(T.cut(T.start(T.fresh(cfg), t0, 'e'), cfg, t0 + 20000).saved, null, 'seconds are not logged');
  assert.equal(T.nextPhase({ phase: 'focus', round: 1 }, cfg).phase, 'long'); assert.equal(T.clock(61 * min), '1:01:00');
});

test('checking answers: accepts variants and names the kind of error', () => {
  const k = (g, a) => compareAnswer(g, a).kind;
  assert.equal(compareAnswer(' ich heiße Pia', 'Ich heiße Pia.').correct, false); assert.equal(k('ich heiße Pia', 'Ich heiße Pia.'), 'capital');
  assert.ok(compareAnswer('Ich heisse Pia', ['Ich heiße Pia.', 'Mein Name ist Pia.']).kind === 'umlaut'); assert.ok(compareAnswer('Mein Name ist Pia', ['Ich heiße Pia.', 'Mein Name ist Pia.']).correct);
  assert.equal(k('das Tisch', 'der Tisch'), 'article'); assert.equal(k('wohnst', 'wohnt'), 'ending'); assert.equal(k('', 'x'), 'empty'); assert.equal(compareAnswer('das Tisch', 'der Tisch').type, 'grammar');
  const d = compareWords('ich wohne Berlin', 'Ich wohne in Berlin.'); assert.equal(d.right, 3); assert.equal(d.correct, false);
  assert.deepEqual(parseKey('1 heißen, sein 2. wohnen 3 kommen'), { 1: 'heißen, sein', 2: 'wohnen', 3: 'kommen' });
});

test('page layout: columns, exercises, blanks and occurrences stay apart', () => {
  let line = 0; const L = (y, x, text) => { line++; let cx = x; return text.split(' ').map((t, i) => { const w = t.length * 0.009; const o = { text: t, conf: 95, line, first: i === 0, box: { x: cx, y, w, h: 0.011 } }; cx += w + 0.006; return o; }); };
  const raw = [...L(0.1, 0.18, 'Ergänzen Sie die Verben.'), ...L(0.13, 0.18, 'Ich wohne in Köln. Wo'), ...L(0.147, 0.18, 'wohnst du?'), ...L(0.13, 0.62, 'Guten Morgen!'), ...L(0.3, 0.18, 'Hören Sie. Kreuzen Sie an.'), ...L(0.33, 0.18, 'Ich wohne hier.')];
  const p = buildPage({ raw, marks: [{ num: 3, letter: 'a', x: 0.1, y: 0.099, h: 0.012, conf: 95 }, { num: null, letter: 'b', x: 0.12, y: 0.299, h: 0.012, conf: 95 }], tracks: [{ track: '1.4-6', cd: 1, from: 4, to: 6, x: 0.06, y: 0.31, h: 0.006 }], fields: [{ type: 'line', x: 0.4, y: 0.2, w: 0.2, h: 0.017 }, { type: 'line', x: 0.18, y: 0.128, w: 0.12, h: 0.017 }] });
  assert.deepEqual(p.exercises.map((e) => e.id), ['3a', '3b']); assert.equal(p.exercises[0].kind, 'gap'); assert.equal(p.exercises[1].kind, 'listen-choice');
  assert.deepEqual(p.exercises[1].tracks.map((t) => t.track), ['1.4-6']); assert.equal(p.exercises[0].tracks.length, 0);
  const texts = p.sentences.map((s) => s.text); assert.ok(texts.includes('Wo wohnst du?'), texts.join(' | ')); assert.ok(texts.includes('Guten Morgen!'));
  assert.equal(p.fields.length, 1, 'a line under printed words is not an answer field');
  const w = p.sentences.flatMap((s) => s.words.filter((i) => p.words[i].t === 'wohne').map((i) => [i, s.ex])); assert.equal(w.length, 2); assert.notEqual(w[0][0], w[1][0]); assert.deepEqual(w.map((x) => x[1]), [0, 1]);
  assert.deepEqual(normaliseMarks([{ num: 5, letter: 'a', y: 0.1 }, { num: null, letter: 'b', y: 0.2 }, { num: 1, letter: '', y: 0.3 }, { num: 6, letter: '', y: 0.4 }]).map((m) => m.id), ['5a', '5b', '6']);
  assert.equal(chapterOfPage('kb', 40), 3); assert.equal(chapterOfPage('ub', 58), 5); assert.equal(chapterOfPage('kb', 160), null); assert.equal(exerciseKind('Was passt zusammen? Ordnen Sie zu.'), 'match');
});

test('page scan: finds blanks, dashed words and tick boxes, but not frames, photos or letters', async () => {
  const { findFields } = await import('../public/pagescan.js');
  const W = 1800, H = 2500, data = new Uint8ClampedArray(W * H * 4).fill(255);
  const rect = (x, y, w, h, v = 60) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const p = (j * W + i) * 4; data[p] = data[p + 1] = data[p + 2] = v; } };
  rect(300, 500, 260, 3); // a blank
  rect(300, 700, 150, 3); rect(480, 700, 150, 3); // two table cells next to each other
  for (let k = 0; k < 6; k++) rect(300 + k * 24, 900, 14, 3); // _ _ _ _ _ _
  rect(900, 500, 28, 3); rect(900, 525, 28, 3); rect(900, 500, 3, 28); rect(925, 500, 3, 28); // tick box
  rect(900, 700, 3, 22); rect(919, 700, 3, 22); for (let k = 0; k < 11; k++) { rect(900 + k, 700 + k, 3, 3); rect(919 - k, 700 + k, 3, 3); } // the letter M
  rect(900, 1000, 500, 3); rect(900, 1200, 503, 3); rect(900, 1000, 3, 200); rect(1400, 1000, 3, 200); // a frame
  rect(300, 1300, 400, 300, 120); // a photo
  const f = findFields({ width: W, height: H, data }), line = f.filter((x) => x.type === 'line').map((x) => [Math.round(x.x * W), Math.round(x.w * W)]), box = f.filter((x) => x.type === 'box');
  assert.equal(line.length, 4); assert.deepEqual(line[0], [300, 259]); assert.ok(line.some(([x, w]) => x === 300 && w > 120 && w < 140), 'dashes form one blank');
  assert.equal(box.length, 1); assert.equal(Math.round(box[0].x * W), 900);
});

test('text recognition: the second reading adds words in pictures and repairs unknown ones, but never overwrites a good word', () => {
  const w = (text, x, conf, line = 0) => ({ text, line, first: true, conf, box: { x, y: 0.1, w: 0.1, h: 0.02 } }), known = (t) => ['das', 'butterbrot', 'käse'].includes(t.toLowerCase());
  const out = mergePasses([w('das', 0.1, 90), w('Kase', 0.3, 40)], [w('dos', 0.1, 95), w('Käse', 0.3, 80), w('Butterbrot', 0.6, 70, 1), w('xqz', 0.8, 65, 1), w('~~', 0.9, 99, 1)], known).map((x) => x.text);
  assert.deepEqual(out, ['das', 'Käse', 'Butterbrot']);
});

test('word meanings: every word gets the one meaning it has in its sentence', () => {
  const noun = (article, noun, en, bn) => ({ id: noun, kind: 'noun', article, noun, de: `${article} ${noun}`, en, bn });
  const verb = (de, en, bn) => ({ id: de, kind: 'verb', de, en, bn });
  const L = createLexicon([noun('die', 'Karte', 'card; ticket; map; menu', 'কার্ড; টিকিট; মানচিত্র'), noun('der', 'Saft', 'juice; (medicine) syrup', 'জুস; সিরাপ'), noun('das', 'Glas', 'glass', 'গ্লাস'), noun('das', 'Butterbrot', 'sandwich', 'স্যান্ডউইচ'), { id: 'zu', kind: 'word', de: 'zu', en: 'to; (zu + adjective) too', bn: 'প্রতি; অতিরিক্ত' }, { id: 'nach', kind: 'word', de: 'nach', en: 'after; to; past', bn: 'পরে; দিকে' },
    verb('finden, er findet, hat gefunden', 'to find; to think (have an opinion)', 'খুঁজে পাওয়া; মনে করা'), verb('an|sehen, er sieht an, hat angesehen', 'to look at', 'দেখা'),
    { ...noun('die', 'Zahl', 'number', 'সংখ্যা'), plural: 'Zahlen' }, verb('zahlen, er zahlt, hat gezahlt', 'to pay', 'টাকা দেওয়া'), { ...noun('die', 'Frage', 'question', 'প্রশ্ন'), plural: 'Fragen' }, verb('fragen, er fragt, hat gefragt', 'to ask', 'জিজ্ঞেস করা')]);
  const say = (sentence, word) => { const t = sentence.split(' '), u = L.explain(t).find((x) => x.at.some((i) => t[i].replace(/[.,!?]/g, '') === word)); return !u?.a ? 'no entry' : `${(u.here || u.a).en} | ${(u.here || u.a).bn}`; };
  const cases = [
    ['Ich hätte gern ein Glas Wasser.', 'ein', /^a, an \|/], ['Der Kaffee kostet ein Euro zwanzig.', 'ein', /^one/],
    ['Das T-Shirt ist zu groß.', 'zu', /^too/], ['Wir gehen zu Frau Klein.', 'zu', /^to \|/],
    ['Es ist zehn nach acht.', 'nach', /^past/], ['Wir fahren nach Berlin.', 'nach', /^to /], ['Nach dem Essen schlafe ich.', 'Nach', /^after/],
    ['Suchen Sie die Stadt auf der Karte von Deutschland.', 'Karte', /^map/], ['Kann ich mit Karte zahlen?', 'Karte', /bank card/],
    ['Wie findest du den Film?', 'findest', /^to think/], ['Wo finde ich den Zucker?', 'finde', /^to find/],
    ['Nehmen Sie den Saft gegen Husten.', 'Saft', /syrup/], ['Ich trinke gern Saft und Wasser.', 'Saft', /^juice/],
    ['Sehen Sie die Bilder von Anna, Tom und Eva genau an.', 'an', /^to look at/], ['Isst du ein Butterbrot?', 'Butterbrot', /sandwich/],
    ['Zahlen und Buchstaben', 'Zahlen', /^number/], ['Zahlen', 'Zahlen', /^number/], ['Zahlen Sie bar?', 'Zahlen', /^to pay/], ['Zahlen, bitte!', 'Zahlen', /^to pay/], ['Fragen zu Orten stellen', 'Fragen', /^question/], ['Fragen und antworten Sie.', 'Fragen', /^to ask/],
  ];
  const wrong = cases.map(([s, w, want]) => [w, s, say(s, w), want]).filter(([, , got, want]) => !want.test(got) || !/[\u0980-\u09ff]/.test(got)).map((x) => x.slice(0, 3).join(' :: '));
  assert.deepEqual(wrong, []);
});
