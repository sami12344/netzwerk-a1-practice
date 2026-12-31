// Exercises without AI: instruction verbs, numbers that go on from the page before, choices, checking and the text shown from the AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moreMarks, normaliseMarks } from '../public/layout.js';
import { verbsOf, howTo, labels, printedItems, optionsOf, chosen, judge, matchLines, richText } from '../public/tasks.js';

test('instruction verbs are recognised in the order of the instruction', () => {
  const v = (t) => verbsOf(t).map((x) => x.de);
  assert.deepEqual(v('Hören Sie und ergänzen Sie die Wörter.'), ['Hören Sie', 'Ergänzen Sie']); assert.deepEqual(v('Ordnen Sie die Bilder zu.'), ['Ordnen Sie zu']); assert.deepEqual(v('Ordnen Sie die Sätze.'), ['Ordnen Sie']);
  assert.deepEqual(v('Hören Sie und sprechen Sie nach.'), ['Hören Sie', 'Sprechen Sie nach']); assert.deepEqual(v('Was passt? Kreuzen Sie an.'), ['Was passt?', 'Kreuzen Sie an']); assert.deepEqual(v(''), []); assert.deepEqual(v('Mein Tag'), []);
  for (const x of verbsOf('Lesen Sie, schreiben Sie, sprechen Sie, spielen Sie, wählen Sie.')) assert.ok(x.en && /[\u0980-\u09ff]/.test(x.bn)); assert.equal(verbsOf('Lesen Sie, schreiben Sie, sprechen Sie, spielen Sie, wählen Sie.').length, 4);
});
test('every kind has a way to work in English and Bengali', () => { for (const k of ['gap', 'choice', 'listen-choice', 'match', 'order', 'write', 'speak', 'listen', 'read', 'open', 'something new']) { const s = howTo(k); assert.equal(s.length, 3); s.forEach((x) => assert.ok(x.en && /[\u0980-\u09ff]/.test(x.bn))); } });
test('a letter at the top of a page goes on from the page before', () => {
  const ex = (...ids) => ids.map((id) => { const [, n, l] = id.match(/^(\d*|…)([a-h]?)$/); return { id, num: n && n !== '…' ? Number(n) : null, letter: l }; });
  assert.deepEqual(labels(ex('…c', '…d', '3a'), { num: 2, letter: 'b' }).of, { '…c': '2c', '…d': '2d', '3a': '3a' }); assert.equal(labels(ex('…a', '…b'), { num: 4, letter: 'c' }).of['…b'], '5b'); assert.equal(labels(ex('…b')).of['…b'], 'b');
  assert.deepEqual(labels(ex('7', '8a')).last, { num: 8, letter: 'a' }); assert.deepEqual(labels([], { num: 3, letter: '' }).last, { num: 3, letter: '' });
});
test('printed item numbers and letters inside an exercise', () => {
  const w = (t, y) => ({ t, box: { y, h: 0.01 } }), e = { y0: 0.2, y1: 0.5 };
  assert.deepEqual(printedItems([w('1', 0.1), w('1.', 0.22), w('2', 0.3), w('3', 0.4), w('A', 0.22), w('B', 0.3), w('C)', 0.4), w('4', 0.6)], e), { nums: ['1', '2', '3'], letters: ['A', 'B', 'C'] }); assert.deepEqual(printedItems([w('7', 0.3)], e), { nums: [], letters: [] });
});
test('choices', () => {
  const o = optionsOf({ options: ['A Guten Tag.', 'B Tschüss!'] }); assert.deepEqual(o, [{ key: 'A', text: 'Guten Tag.' }, { key: 'B', text: 'Tschüss!' }]); assert.deepEqual(chosen(o, 'b'), ['B']); assert.deepEqual(chosen(o, 'Guten Tag.'), ['A']); assert.deepEqual(chosen(o, 'B Tschüss!'), ['B']); assert.deepEqual(chosen(o, 'A + B'), ['A', 'B']); assert.deepEqual(chosen(o, 'C'), []);
  assert.deepEqual(optionsOf({ options: ['richtig', 'falsch'] }).map((x) => x.key), ['richtig', 'falsch']); assert.deepEqual(optionsOf({ options: ['a', 'b', 'c'] }).map((x) => x.key), ['a', 'b', 'c']); assert.deepEqual(optionsOf({ options: ['ein Tisch', 'eine Lampe'] })[0], { key: 'ein Tisch', text: 'ein Tisch' });
});
test('checking: official key first, then the guide, the rest is left open', () => {
  const guide = { open: false, items: [{ n: '1', q: '', options: ['A x', 'B y'], a: 'B', also: [], why_en: 'because', why_bn: 'কারণ' }, { n: '2', q: 'Er ___ hier.', options: [], a: 'wohnt', also: ['ist'], why_en: 'er: -t', why_bn: 'er: -t' }, { n: '3', q: '', options: [], a: '', also: [], why_en: '', why_bn: '' }] };
  const r = judge([{ n: '1', answer: 'A' }, { n: '2', answer: 'wohnst' }, { n: '3', answer: 'Berlin' }], { guide }); assert.deepEqual(r.items.map((x) => x.verdict), ['wrong', 'wrong']); assert.equal(r.items[0].corrected, 'B y'); assert.match(r.items[1].explanation_en, /ending.*er: -t/); assert.deepEqual(r.left.map((x) => x.n), ['3']); assert.equal(r.by, 'ai');
  assert.equal(judge([{ n: '2', answer: 'ist' }], { guide }).items[0].verdict, 'correct'); const k = judge([{ n: '2', answer: 'lebt' }], { guide, key: { 2: 'lebt' } }); assert.deepEqual([k.items[0].verdict, k.by], ['correct', 'official']);
  assert.equal(judge([{ n: '1', answer: 'x' }], {}).left.length, 1); assert.equal(judge([{ n: '2', answer: 'wohnt' }], { guide: { ...guide, open: true } }).left.length, 1, 'open answers are not judged by one example');
  const two = { open: false, items: [{ n: '1', options: ['A', 'B', 'C'], a: 'A + C', also: [] }] }; assert.equal(judge([{ n: '1', answer: 'C + A' }], { guide: two }).items[0].verdict, 'correct'); assert.equal(judge([{ n: '1', answer: 'A' }], { guide: two }).items[0].verdict, 'partly');
});
test('a line on the page finds its question only when it is sure', () => {
  const items = [{ n: '1', q: 'Woher ___ du?', options: [] }, { n: '2', q: 'Ich ___ aus Polen.', options: [] }, { n: '3', q: 'Bild ___', options: ['A x', 'B y'] }];
  assert.deepEqual(matchLines([{ k: 'p2', before: '2 Ich', after: 'aus Polen.' }, { k: 'p1', before: '1 Woher', after: 'du?' }, { k: 'p9', before: 'etwas', after: 'anderes' }], items), { 1: 'p1', 2: 'p2' });
  assert.deepEqual(matchLines([{ k: 'a', before: 'Ich', after: 'Tee.' }, { k: 'b', before: 'Ich', after: 'Tee.' }], [{ n: '1', q: 'Ich ___ Tee.' }]), {}, 'two equal places stay apart');
});
test('text from the AI cannot add code to the page', () => {
  assert.equal(richText('Say **Guten Tag** <img src=x onerror=alert(1)>'), '<p>Say <b lang="de">Guten Tag</b> &lt;img src=x onerror=alert(1)&gt;</p>'); assert.equal(richText('- eins\n- zwei\n\n2. drei'), '<ul><li>eins</li><li>zwei</li></ul><ol start="2"><li>drei</li></ol>'); assert.equal(richText('**<b>**'), '<p><b lang="de">&lt;b&gt;</b></p>'); assert.equal(richText(null), '');
});
test('exercise numbers the colour search missed are found in the text', () => {
  let line = 0; const row = (y, ...ws) => { line++; return ws.map(([text, x]) => ({ text, line, conf: 90, box: { x, y, w: 0.03, h: 0.01 } })); };
  const words = [...row(0.1, ['4a', 0.11], ['Lesen', 0.17], ['Sie.', 0.2]), ...row(0.3, ['1.', 0.17], ['Wo', 0.19], ['wohnen', 0.22], ['Sie?', 0.25]), ...row(0.5, ['81-2', 0.07], ['5', 0.11], ['a', 0.13], ['Und', 0.17], ['Sie?', 0.2]), ...row(0.7, ['Wer', 0.17], ['ist', 0.2], ['das?', 0.22]), ...row(0.8, ['9', 0.11], ['Hören', 0.17], ['Sie.', 0.2])];
  const m = [{ num: 4, letter: 'a', x: 0.11, y: 0.1, conf: 95 }, { num: null, letter: 'b', x: 0.13, y: 0.2, conf: 93 }, { num: null, letter: 'b', x: 0.13, y: 0.7, conf: 93 }], ids = (l) => normaliseMarks(l).map((x) => x.id);
  assert.deepEqual(ids(m), ['4a', '4b']); assert.deepEqual(ids(moreMarks(m, words)), ['4a', '4b', '5a', '5b'], 'item numbers with a dot and jumps such as 9 are not exercises'); assert.deepEqual(moreMarks([], words), []); assert.equal(m.length, 3, 'the marks of the page stay as they are');
  assert.deepEqual(ids(moreMarks(m.slice(0, 1).concat(m[2]), words.filter((w) => !['5', 'a'].includes(w.text)))), ['4a', '4b']);
});
