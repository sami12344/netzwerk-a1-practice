// API tests for the study features on both storage back ends. The dataset here is a tiny made-up one, so these always run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDb } from 'pg-mem';
import { createApp } from '../server/server.js';
import { openSqliteStore, openPgStore } from '../server/store.js';

const word = (id, de, article, noun, plural, en, bn) => ({ id, page: 1, pos: id, chapter: 1, chapter_title: 'Test', de: `${de}\nPlural · die ${plural}`, pron: 'x', bn, en, ctx: 'Test.', ex: `Das ist ${noun}.`, spoken: de, audio: 'https://translate.google.com/translate_tts?ie=UTF-8&q=x', kind: 'noun', article, noun, number: null, plural });
const VOCAB = [['der Baum', 'der', 'Baum', 'Bäume', 'tree', 'গাছ'], ['die Tasche', 'die', 'Tasche', 'Taschen', 'bag', 'ব্যাগ'], ['das Bild', 'das', 'Bild', 'Bilder', 'picture', 'ছবি'], ['der Stuhl', 'der', 'Stuhl', 'Stühle', 'chair', 'চেয়ার'], ['die Lampe', 'die', 'Lampe', 'Lampen', 'lamp', 'বাতি'], ['das Fenster', 'das', 'Fenster', 'Fenster', 'window', 'জানালা'], ['der Löffel', 'der', 'Löffel', 'Löffel', 'spoon', 'চামচ'], ['die Jacke', 'die', 'Jacke', 'Jacken', 'jacket', 'জ্যাকেট']].map((a, i) => word(i + 1, ...a));

const aiCalls = [];
const aiClient = { beta: { messages: { create: async (p) => {
  aiCalls.push(p);
  const props = p.output_config.format.schema.properties;
  const data = props.sentences ? { sentences: [{ id: 0, bn: 'বাংলা', en: 'English', uncertain: false, words: [{ at: [0], lemma: 'Baum', pos: 'noun', article: 'der', plural: 'die Bäume', number: null, en: 'tree', bn: 'গাছ', form_en: null, form_bn: null }, { at: [99], lemma: 'x', pos: 'noun', article: null, plural: null, number: null, en: '', bn: '', form_en: null, form_bn: null }] }] }
    : { read_text: '', items: [{ n: '1', given: 'ich wohnst', verdict: 'wrong', corrected: 'ich wohne', also_accepted: [], errors: [{ type: 'grammar', en: 'ending', bn: 'প্রত্যয়' }], explanation_en: 'e', explanation_bn: 'ব', confidence: 'high' }], overall_en: 'ok', overall_bn: 'ঠিক', topic: 'verbs' };
  return { stop_reason: 'end_turn', model: 'claude-opus-5-6', content: [{ type: 'text', text: JSON.stringify(data) }] };
} } } };

const stores = { sqlite: () => openSqliteStore(':memory:'), postgres: async () => { const { Pool } = newDb().adapters.createPg(); return openPgStore(new Pool()); } };
for (const [kind, open] of Object.entries(stores)) {
  test(`study API on ${kind}`, async (t) => {
    const store = await open();
    await store.setSetting('vocab', JSON.stringify(VOCAB));
    const mk = (extra = {}) => createApp({ store, vocabFile: null, env: { NODE_ENV: 'development', ALLOW_DEV_LOGIN: '1', ANTHROPIC_API_KEY: '' }, ...extra });
    const srv = (await mk({ aiClient })).listen(0); const url = `http://localhost:${srv.address().port}`;
    const srvOff = (await mk()).listen(0); const urlOff = `http://localhost:${srvOff.address().port}`;
    const client = (base) => { let cookie = ''; return async (method, path, body) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', cookie }, body: body ? JSON.stringify(body) : undefined }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, data: await r.json() }; }; };
    try {
      const a = client(url), b = client(url);
      await a('POST', '/api/auth/dev-login', { name: 'anna' }); await b('POST', '/api/auth/dev-login', { name: 'berta' });
      assert.equal((await client(url)('GET', '/api/mistakes')).status, 401);

      await t.test('mistakes: old tests are imported, nothing is lost by new tests, retries or discarded drafts', async () => {
        const mkTest = async (mode, wrong) => { const x = (await a('POST', '/api/attempts', { range: { from: 1, to: 4 }, mode, lang: 'bn' })).data; const state = {}; x.questions.forEach((q) => { const bad = wrong.includes(q.index); state[q.index] = { first: { value: q.format === 'mc' ? (bad ? (q.correctIndex + 1) % q.options.length : q.correctIndex) : bad ? 'falsch' : q.answerText, at: `2026-0${x.questions.length}-1${q.index}T10:00:00.000Z` } }; }); return { x, state }; };
        // a test finished before the log existed: write it straight into the attempts table
        const first = await mkTest('mc', [0, 2]); await a('POST', `/api/attempts/${first.x.id}/finish`, { state: first.state });
        await store.run('DELETE FROM mistakes');
        let m = (await a('GET', '/api/mistakes')).data; assert.equal(m.total, 2, 'recovered from the stored answers'); assert.equal(m.groups.length, 2);
        assert.ok(m.groups[0].latest.given && m.groups[0].latest.correct && m.groups[0].latest.explanation && m.groups[0].latest.test.id === first.x.id); assert.ok(m.groups[0].attempts[0].at.startsWith('2026-04-1'), 'keeps the original date');
        const key = m.groups[0].key, g0 = m.groups[0];
        assert.equal((await a('PUT', '/api/mistakes/status', { group: key, status: 'understood' })).status, 200);
        // new perfect test + retry: history stays
        const again = (await a('POST', `/api/attempts/${first.x.id}/retry`)).data; const ok = {}; again.questions.forEach((q) => { ok[q.index] = { first: { value: q.correctIndex, at: new Date().toISOString() } }; }); await a('POST', `/api/attempts/${again.id}/finish`, { state: ok });
        m = (await a('GET', '/api/mistakes')).data; assert.equal(m.total, 2); assert.equal(m.open, 1); assert.equal(m.groups.find((g) => g.key === key).status, 'understood');
        // the same mistake again: grouped, both attempts kept, open again
        const third = (await a('POST', `/api/attempts/${first.x.id}/retry`)).data; const bad = { [g0.latest.q.index]: { first: { value: (third.questions[g0.latest.q.index].correctIndex + 2) % 4, at: new Date(Date.now() + 1000).toISOString() } } };
        await a('PUT', `/api/attempts/${third.id}/state`, { state: bad }); await a('DELETE', `/api/attempts/${third.id}`);
        m = (await a('GET', '/api/mistakes')).data; const g = m.groups.find((x) => x.key === key); assert.equal(g.attempts.length, 2, 'kept although the draft was discarded'); assert.equal(g.status, 'open');
        const rv = { id: 'rev-1', group: key, answer: g.latest.q.correctIndex }; assert.equal((await a('POST', '/api/mistakes/review', rv)).data.correct, true); await a('POST', '/api/mistakes/review', rv);
        m = (await a('GET', '/api/mistakes')).data; assert.equal(m.groups.find((x) => x.key === key).reviews.length, 1, 'a repeated request is not counted twice'); assert.equal(m.total, 3);
        assert.equal((await b('GET', '/api/mistakes')).data.total, 0, 'other learners see nothing');
        const bm = { ref: 'kb:12:3a:s1:1', group: 'kb:12:3a:1', source: 'kursbuch', book: 'kb', page: 12, exercise: '3a', chapter: 1, question: 'Test', given: 'x', correct: 'y', explanation: 'z', basis: 'ai' };
        assert.equal((await a('POST', '/api/mistakes', bm)).data.added, 1); assert.equal((await a('POST', '/api/mistakes', bm)).data.added, 0);
        const bk = (await a('GET', '/api/mistakes')).data.groups.find((x) => x.source === 'kursbuch'); assert.equal(bk.latest.page, 12); assert.equal(bk.latest.basis, 'ai');
      });

      await t.test('cards: quiz answers give a first status, the learner can change it, book words are not duplicated', async () => {
        let c = (await a('GET', '/api/cards')).data; assert.equal(Object.keys(c.auto).length, 4); assert.ok(Object.values(c.auto).some((x) => x.status === 'studied')); assert.equal(c.mistakes.length, 2);
        await a('PUT', '/api/cards', { cards: ['v:5', 'v:6'], status: 'studied' }); await a('PUT', '/api/cards', { cards: ['v:5'], status: 'revise' }); c = (await a('GET', '/api/cards')).data; assert.equal(c.manual['v:5'].status, 'revise'); assert.equal(c.manual['v:6'].status, 'studied');
        assert.equal((await a('PUT', '/api/cards', { cards: ['v:5'], status: 'nonsense' })).status, 400);
        assert.deepEqual((await a('POST', '/api/words', { lemma: 'Baum', pos: 'noun', en: 'tree' })).data, { existing: true, entryId: 1 });
        assert.equal((await a('POST', '/api/words', { lemma: 'Regal', pos: 'noun', article: 'das', plural: 'die Regale', en: 'shelf', bn: 'তাক' })).data.existing, false); assert.equal((await a('POST', '/api/words', { lemma: 'Regal', pos: 'noun', en: 'shelf' })).data.existing, true); assert.equal((await a('GET', '/api/cards')).data.words.length, 1);
      });

      await t.test('books: drawings and answers are saved per page, a stale tab cannot overwrite newer work', async () => {
        assert.equal((await a('PUT', '/api/books/kb/12', { data: { ink: [1] }, rev: 0 })).data.rev, 1); assert.equal((await a('PUT', '/api/books/kb/12', { data: { ink: [] }, rev: 0 })).status, 409); assert.equal((await a('PUT', '/api/books/kb/12', { data: { ink: [1, 2] }, rev: 1 })).data.rev, 2);
        await a('PUT', '/api/books/kb/12/done', { done: true }); const at = (await a('GET', '/api/books/kb/12')).data; assert.deepEqual(at.data.ink, [1, 2], 'finishing keeps the drawings'); await a('PUT', '/api/books/kb/12/done', { done: true }); assert.equal((await a('GET', '/api/books/kb/12')).data.doneAt, at.doneAt, 'finishing twice changes nothing');
        const s = { id: 'sub-1', book: 'kb', page: 12, exercise: '3a', items: [{ n: '1', answer: 'x' }], result: { items: [] }, basis: 'ai' }; assert.equal((await a('POST', '/api/submissions', s)).data.saved, 1); assert.equal((await a('POST', '/api/submissions', s)).data.saved, 0); await a('POST', '/api/submissions', { ...s, id: 'sub-2' }); assert.equal((await a('GET', '/api/books/kb/12')).data.submissions.length, 2, 'every attempt is kept');
        assert.deepEqual((await b('GET', '/api/books/kb/12')).data.data, {}); assert.equal((await a('GET', '/api/books/xx/1')).status, 404);
      });

      await t.test('plan, focus time and calendar', async () => {
        assert.equal((await a('PUT', '/api/plan', { start: '2026-12-28', target: '2027-06-30', minutes: 45, days: [] })).status, 400); assert.equal((await a('PUT', '/api/plan', { start: '2026-12-28', target: '2027-06-30', minutes: 45, days: [1, 3, 5] })).status, 200);
        await a('PUT', '/api/plan/tasks/vo:1:1', { status: 'done', title: 'Words 1–15' }); await a('PUT', '/api/plan/tasks/vo:1:1', { status: 'done' }); await a('PUT', '/api/plan/tasks/ub:6-7', { status: 'todo', day: '2027-01-04' });
        const p = (await a('GET', '/api/plan')).data; assert.equal(p.settings.minutes, 45); assert.equal(p.tasks.length, 2); assert.equal(p.tasks.find((x) => x.id === 'ub:6-7').day, '2027-01-04'); assert.deepEqual(p.pages.map((x) => x.page), [12]);
        const f = { id: 'f1', kind: 'focus', startedAt: '2026-12-28T19:30:00.000Z', seconds: 1500, target: 'Kursbuch' }; await a('POST', '/api/focus', f); await a('POST', '/api/focus', f); await a('POST', '/api/focus', { ...f, id: 'f2', kind: 'short', seconds: 300 });
        const cal = (await a('GET', '/api/calendar?tz=-360')).data.days; assert.equal(cal['2026-12-29'].focus, 1500, 'local day in Dhaka, counted once'); assert.equal(cal['2026-12-29'].breaks, 300); const all = Object.values(cal); assert.equal(all.flatMap((d) => d.tasks).length, 1); assert.equal(all.flatMap((d) => d.pages).length, 1); assert.equal((await a('POST', '/api/focus', { ...f, id: 'f3', seconds: -5 })).status, 400);
        await a('PUT', '/api/listening/kb-1.4', { title: 'x', track: '1.4' }); assert.equal((await a('GET', '/api/listening')).data[0].track, '1.4');
      });

      await t.test('AI: cached by text, limited, and honest when it is switched off', async () => {
        aiCalls.length = 0; const s = [{ id: 7, text: 'Baum ist gut.' }];
        const r = (await a('POST', '/api/ai/explain', { sentences: s })).data; assert.equal(r[7].bn, 'বাংলা'); assert.equal(r[7].words.length, 1, 'positions outside the sentence are dropped');
        const c = (await b('POST', '/api/ai/explain', { sentences: [{ id: 1, text: 'Baum ist gut.' }] })).data; assert.equal(c[1].cached, true); assert.equal(aiCalls.length, 1);
        assert.equal(aiCalls[0].model, 'claude-opus-5-6'); assert.equal(aiCalls[0].fallbacks, 'default'); assert.ok(!('temperature' in aiCalls[0]) && !('thinking' in aiCalls[0]));
        const g = (await a('POST', '/api/ai/grade', { instruction: 'Ergänzen Sie.', items: [{ n: 1, answer: 'ich wohnst' }], official: '1 wohne' })).data; assert.equal(g.basis, 'official'); assert.equal(g.items[0].verdict, 'wrong'); assert.equal((await a('POST', '/api/ai/grade', { instruction: 'x', items: [{ n: 1, answer: 'y' }] })).data.basis, 'ai');
        assert.equal((await a('POST', '/api/ai/read', { image: 'data:text/html;base64,AAAA' })).status, 400);
        const off = client(urlOff); await off('POST', '/api/auth/dev-login', { name: 'anna' }); assert.equal((await off('GET', '/api/ai')).data.enabled, false); const no = await off('POST', '/api/ai/explain', { sentences: [{ id: 1, text: 'Neu hier.' }] }); assert.equal(no.status, 503); assert.match(no.data.error, /not switched on/);
        await store.run('UPDATE ai_usage SET calls = 80'); assert.equal((await a('POST', '/api/ai/hint', { instruction: 'x' })).status, 429);
      });
    } finally { srv.close(); srvOff.close(); }
  });
}
