// The grammar course and the recognition of grammar in sentences. Every sentence here is written for this project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLexicon } from '../public/lexicon.js';
import { createParts } from '../public/lexicon-parts.js';
import { findGrammar, byLesson, forWord } from '../public/grammar-find.js';
import { STAGES, AREAS, LESSONS, LESSON, TAG, noOf, ofChapter } from '../public/grammar-course.js';

const noun = (lemma, article, en, plural) => ({ id: 1, kind: 'noun', de: `${article} ${lemma}`, noun: lemma, article, plural, en, bn: en }), verb = (de, en) => ({ id: 2, kind: 'verb', de, en, bn: en });
const L = createLexicon([noun('Bus', 'der', 'bus', 'Busse'), noun('Apfel', 'der', 'apple', 'Äpfel'), noun('Schwester', 'die', 'sister', 'Schwestern'), noun('Küche', 'die', 'kitchen', 'Küchen'), noun('Arzt', 'der', 'doctor', 'Ärzte'), noun('Kind', 'das', 'child', 'Kinder'), noun('Haus', 'das', 'house', 'Häuser'), noun('Frau', 'die', 'woman', 'Frauen'), noun('Tür', 'die', 'door', 'Türen'), noun('Kinderarzt', 'der', 'children’s doctor', 'Kinderärzte'),
  noun('Kurs', 'der', 'course', 'Kurse'), noun('Uhr', 'die', 'clock', 'Uhren'), noun('Lampe', 'die', 'lamp', 'Lampen'), noun('Montag', 'der', 'Monday', 'Montage'), ...['mit', 'für', 'in', 'um', 'zu', 'am', 'nach', 'gestern', 'morgen', 'gern', 'nicht', 'kein', 'und', 'denn', 'lange', 'bitte', 'müde', 'krank', 'gut', 'acht', 'hier', 'wo', 'wie', 'welcher', 'mein', 'dein', 'ich', 'du', 'wir'].map((de) => ({ id: 3, kind: 'other', de, en: de, bn: de })),
  verb('sein', 'to be'), verb('haben', 'to have'), verb('können', 'can'), verb('geben, er gibt, hat gegeben', 'to give'), verb('beginnen', 'to begin'), verb('bleiben', 'to stay'),
  verb('kaufen, er kauft, hat gekauft', 'to buy'), verb('wohnen', 'to live'), verb('gehen, er geht, ist gegangen', 'to go'), verb('fahren', 'to go, to drive'), verb('müssen', 'must'), verb('arbeiten', 'to work'), verb('anrufen', 'to call'), verb('helfen', 'to help'), verb('kommen', 'to come'), verb('heißen', 'to be called'), verb('öffnen', 'to open'), verb('spielen', 'to play')]);
const parts = createParts(L), find = (s) => { const t = s.split(' '); return findGrammar(t, L.explain(t, [], { whole: false }), (u) => parts(u.a)); };
const ids = (s, rank = 2) => [...new Set(find(s).points.filter((p) => p.rank <= rank).map((p) => p.id))];
const has = (s, ...want) => { const got = ids(s); for (const w of want) assert.ok(got.includes(w), `${s} should show ${w}, got ${got}`); }, not = (s, ...no) => { const got = ids(s); for (const w of no) assert.ok(!got.includes(w), `${s} should not show ${w}`); };

test('kinds of sentences', () => {
  assert.equal(find('Wo wohnt deine Schwester?').kind, 'wfrage'); assert.equal(find('Wohnst du in Bonn?').kind, 'janein');
  assert.equal(find('Kommen Sie bitte am Montag!').kind, 'bitte'); assert.equal(find('Morgen kommt meine Schwester.').kind, 'satz');
  has('Morgen kommt meine Schwester.', 'verb2'); has('Öffnen Sie die Tür.', 'imperativ');
});
test('two verbs, two places', () => {
  has('Ich muss morgen lange arbeiten.', 'modal'); has('Ich rufe dich morgen an.', 'trennbar', 'akkpron');
  has('Wir haben gestern einen Apfel gekauft.', 'perfekt', 'partizip', 'akkusativ'); has('Ich bin zum Arzt gegangen.', 'perfektsein', 'datprep'); has('Wir waren gestern müde.', 'praeteritum');
  not('Wir haben gestern einen Apfel gekauft.', 'perfektsein'); not('Ich bin müde.', 'perfektsein');
});
test('cases', () => {
  has('Ich kaufe den Apfel.', 'akkusativ'); has('Ich fahre mit dem Bus.', 'datprep'); has('Die Lampe ist für meine Schwester.', 'akkprep'); has('Kannst du mir helfen?', 'datpron', 'modal');
  has('Ich gehe in die Küche.', 'wechsel'); has('Ich bin in der Küche.', 'wechsel'); not('Der Apfel ist gut.', 'akkusativ');
  const say = (s) => find(s).points.find((p) => p.id === 'wechsel').en; assert.match(say('Ich gehe in die Küche.'), /wohin/); assert.match(say('Ich bin in der Küche.'), /wo\?/);
});
test('small words', () => {
  has('Ich habe keinen Bus.', 'nicht'); has('Ich spiele gern.', 'gern'); has('Der Kurs beginnt um acht Uhr.', 'zeit'); has('Ich bleibe zu Hause, denn ich bin krank.', 'konnektor'); has('Hier gibt es einen Arzt.', 'esman'); has('Welcher Bus fährt nach Bonn?', 'welcher'); assert.ok(ids('Die Küchentür ist klein.', 3).includes('komposita'));
});
test('words of a fixed phrase keep their grammar, and odd lines never break it', () => {
  has('Wie geht es dir?', 'wfrage'); assert.equal(find('Ich heiße Pia.').points.find((p) => p.id === 'praesens').en.includes('heißen'), true);
  for (const s of ['', '.', '1.', 'a b c', '– – –', '___ du?', 'Sie', 'und und und', '(… )', 'Ä ö ü ß', 'am 18.7.', 'Wer?', 'Der die das', '12 34', 'mit', 'zum', 'ge-', 'habe', 'Hast', 'nicht!']) for (const p of find(s).points) { assert.ok(LESSON.has(p.id)); assert.ok(p.w.length && p.w.every((i) => i >= 0 && i < s.split(' ').length)); }
});
test('the word that was tapped gets its own points, the special ones first', () => {
  const g = find('Ich muss morgen mit dem Bus fahren.'), w = forWord(g.points, [4]); assert.equal(w[0].id, 'datprep'); assert.ok(w.every((p) => p.w.includes(4))); assert.ok(w.every((p, i) => !i || p.rank >= w[i - 1].rank));
  assert.equal(new Set(byLesson(g.points).map((x) => x.id)).size, byLesson(g.points).length);
});
test('the course is complete', () => {
  assert.equal(LESSONS.length, 34); assert.equal(new Set(LESSONS.map((l) => l.id)).size, 34); assert.deepEqual([...new Set(LESSONS.map((l) => l.n))], STAGES.map((s) => s.n)); // in the order of the steps
  const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : [x]);
  for (const l of LESSONS) {
    assert.ok(TAG[l.id] && l.idea && l.bn && l.trick && l.trap?.length === 3 && l.ch.length, l.id); assert.ok(AREAS.some((a) => a[0] === l.area), l.id); assert.ok(l.ch.every((c) => c >= 1 && c <= 12)); assert.ok(l.ex.length >= 3 && l.ex.every((e) => e.length === 3 && e.every(Boolean)), l.id); assert.ok(l.quiz.length >= 4, l.id);
    for (const [q, right, wrong, why] of l.quiz) { assert.ok(q && right && why && wrong.length >= 1, l.id); assert.ok(!wrong.includes(right) && new Set(wrong).size === wrong.length, `${l.id}: ${q}`); }
    if (l.table) assert.equal(new Set(l.table.map((r) => r.length)).size, 1, `${l.id}: the rows of the table have different lengths`);
    for (const t of flat([l.idea, l.bn, l.trick, l.trap, l.exam || '', l.table || [], l.ex])) { assert.equal((t.match(/\{/g) || []).length, (t.match(/\}/g) || []).length, t); assert.equal((t.match(/\*/g) || []).length % 2, 0, t); }
  }
  assert.equal(noOf('pronomen'), 1); for (let c = 1; c <= 12; c++) assert.ok(ofChapter(c).length, `Kapitel ${c} has grammar`);
});
test('words that look like others', () => {
  const pos = (s, k) => { const t = s.split(' '); return L.explain(t).find((u) => u.at.includes(k))?.a; };
  assert.equal(pos('Ich heiße Pia.', 1).pos, 'verb'); assert.match(pos('Die Frau wohnt in Bonn.', 1).en, /woman/);
});
