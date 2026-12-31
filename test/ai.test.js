// The AI part of the server with a stand-in for Google and DeepSeek: which model answers, what is kept, who may see it, and honest messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/server.js';
import { openSqliteStore } from '../server/store.js';
import { createModels, fit, readJson, nextQuota } from '../server/ai-models.js';

const reply = (data, extra = {}) => ({ ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: typeof data === 'string' ? data : JSON.stringify(data) } }], ...extra }) });
const error = (status, text = '') => ({ ok: false, status, text: async () => text });
const S = { type: 'object', properties: { a: { type: 'string' }, k: { type: 'string', enum: ['high', 'low'] }, l: { type: 'array', items: { type: 'object', properties: { n: { type: 'string' } } } } } };
const job = { system: 's', schema: S, parts: [{ text: 'q' }, { image: { type: 'image/webp', data: 'QUJD' } }], effort: 'low', maxTokens: 100 };

test('AI models: order, quota, keys and countries', async (t) => {
  let now = Date.parse('2026-12-31T10:00:00Z'), asked = [], answer = () => reply({ a: 'x', k: 'high', l: [] });
  const mk = (env) => createModels({ env, clock: () => now, fetch: async (url, o) => { const b = JSON.parse(o.body); asked.push({ url, model: b.model, body: b, auth: o.headers.Authorization }); return answer(b, asked.length); } });
  const fresh = (env = { GEMINI_API_KEY: 'g' }) => { asked = []; answer = () => reply({ a: 'x', k: 'high', l: [] }); return mk(env); };
  await t.test('the free Google model is asked first, with picture, schema and the key in the header only', async () => {
    const m = fresh(), r = await m.ask(job, 'BD'), q = asked[0]; assert.equal(r.model, 'gemini-helium'); assert.match(q.url, /^https:\/\/generativelanguage\.googleapis\.com\//); assert.equal(q.auth, 'Bearer g'); assert.ok(!q.url.includes('key='));
    assert.equal(q.body.messages[1].content[1].image_url.url, 'data:image/webp;base64,QUJD'); assert.deepEqual(q.body.response_format.json_schema.schema, S);
    assert.deepEqual([m.status('BD').by, m.status('BD').free], ['Google Gemini', true]);
  });
  await t.test('when the daily quota is used up the smaller free model steps in, until midnight in California', async () => {
    const m = fresh(); answer = (b) => (b.model === 'gemini-helium' ? error(429, '{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}') : reply({ a: 'lite' }));
    assert.equal((await m.ask(job)).model, 'gemini-3.5-flash-lite'); await m.ask(job); assert.deepEqual(asked.map((x) => x.model), ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite'], 'the empty one is not asked again');
    now += 23 * 3_600_000; await m.ask(job); assert.equal(asked.at(-2).model, 'gemini-helium', 'asked again after the reset'); now -= 23 * 3_600_000;
    assert.equal(new Date(nextQuota(now)).toISOString(), '2027-01-01T08:00:00.000Z');
  });
  await t.test('all used up: says so and when it starts again', async () => { const m = fresh(); answer = () => error(429, 'exceeded your current quota: requests per day'); await assert.rejects(m.ask(job), (e) => e.status === 429 && /quota is used up/.test(e.message) && e.until === '2027-01-01T08:00:00.000Z'); });
  await t.test('a wrong key and an unknown model are named as such', async () => {
    const m = fresh(); answer = () => error(400, 'API key not valid. Please pass a valid API key.'); await assert.rejects(m.ask(job), (e) => e.status === 503 && /key on the server is not valid/.test(e.message));
    const n = fresh(); answer = (b) => (b.model === 'gemini-helium' ? error(404, 'not found') : reply({ a: 'ok' })); assert.equal((await n.ask(job)).data.a, 'ok');
  });
  await t.test('a model that rejects an option is asked once more without it', async () => { const m = fresh(); answer = (b) => (b.response_format ? error(400, 'Unknown field') : reply('Sure:\n```json\n{"a":"y"}\n```')); const r = await m.ask(job); assert.deepEqual(r.data, { a: 'y', k: 'low', l: [] }); assert.match(asked[1].body.messages[0].content, /JSON schema/); });
  await t.test('DeepSeek works alone or as the backup of the free model', async () => {
    const m = fresh({ DEEPSEEK_API_KEY: 'd' }); await m.ask(job); assert.equal(asked[0].url, 'https://api.deepseek.com/chat/completions'); assert.deepEqual(asked[0].body.response_format, { type: 'json_object' }); assert.equal(asked[0].body.model, 'deepseek-flash'); assert.equal(m.status('').free, false);
    const n = fresh({ GEMINI_API_KEY: 'g', DEEPSEEK_API_KEY: 'd' }); answer = (b) => (/gemini/.test(b.model) ? error(429, 'per day') : reply({ a: 'deep' })); assert.equal((await n.ask(job)).data.a, 'deep');
  });
  await t.test('the free plan is not offered where Google allows only the paid one', async () => {
    const m = fresh(); assert.deepEqual([m.status('DE').enabled, m.status('DE').region, m.status('BD').enabled], [false, true, true]); await assert.rejects(m.ask(job, 'DE'), /your country/); assert.equal(asked.length, 0);
    const p = fresh({ GEMINI_API_KEY: 'g', GEMINI_PAID: '1' }); assert.equal(p.status('DE').enabled, true);
  });
  await t.test('no key: nothing is sent', async () => { const m = fresh({}); assert.equal(m.status('').enabled, false); await assert.rejects(m.ask(job), /not switched on/); assert.equal(asked.length, 0); });
  assert.deepEqual(fit(S, { a: 5, k: 'sure', l: [{ n: 1 }, 'x'], extra: 1 }), { a: '5', k: 'low', l: [{ n: '1' }] }); assert.throws(() => readJson('no'), /JSON/);
});

test('AI help on a book page', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nw-ai-')), asked = []; fs.mkdirSync(path.join(dir, 'kb'));
  const { BOOKS } = await import('../public/layout.js'), n = String(12 + BOOKS.kb.offset).padStart(3, '0');
  fs.writeFileSync(path.join(dir, 'kb', `${n}.webp`), 'RIFF0000WEBP'); fs.writeFileSync(path.join(dir, 'kb', `${n}.json`), JSON.stringify({ words: [['Selbst', 1], ['geschrieben', 1], ['Satz.', 2]], fields: [], aspect: 1.4 }));
  let answer; const item = (o) => ({ n: '1', q: 'Woher ___ du?', options: [], a: 'kommst', also: [], why_en: 'du: -st', why_bn: 'du', ...o });
  const good = (b) => { const p = b.response_format.json_schema.schema.properties; asked.push(b); return reply(p.exercises ? { exercises: [{ id: '4a', task_en: 'Fill in', task_bn: 'পূরণ', steps: [{ en: 'Look', bn: 'দেখুন' }], items: [item(), item({ q: 'zwei' })], open: false, needs: 'nothing', confidence: 'high' }, { id: '99', task_en: 'not asked for', steps: [] }] } : p.about_en ? { about_en: 'About', about_bn: 'সম্পর্কে', grammar: [], phrases: [] } : { answer: 'Weil **du** …', next: ['1', '2', '3', '4'] }); };
  answer = good;
  const store = await openSqliteStore(':memory:'), app = await createApp({ store, vocabFile: null, booksDir: dir, env: { NODE_ENV: 'development', ALLOW_DEV_LOGIN: '1', GEMINI_API_KEY: 'g', BOOK_READERS: '' }, aiFetch: async (u, o) => answer(JSON.parse(o.body)) });
  const srv = app.listen(0), url = `http://localhost:${srv.address().port}`;
  const client = () => { let cookie = ''; return async (method, p, body, headers = {}) => { const r = await fetch(url + p, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', cookie, ...headers }, body: body ? JSON.stringify(body) : undefined }); const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0]; return { status: r.status, data: await r.json().catch(() => null) }; }; };
  try {
    const a = client(), b = client(); await a('POST', '/api/auth/dev-login', { name: 'anna' }); await b('POST', '/api/auth/dev-login', { name: 'berta' });
    const list = [{ id: '4a', label: '4a', y: 0.1 }], calls = () => store.all('SELECT SUM(calls) AS n FROM ai_usage')[0]?.n;
    await t.test('needs a signed-in learner', async () => assert.equal((await client()('POST', '/api/ai/exercises', { book: 'kb', page: 12, list })).status, 401));
    await t.test('exercises are prepared from the page on the server and kept for every reader', async () => {
      const r = await a('POST', '/api/ai/exercises', { book: 'kb', page: 12, list, text: 'FALSCHER TEXT', image: 'x' }); assert.equal(r.status, 200); assert.deepEqual(Object.keys(r.data), ['4a']); assert.equal(r.data['4a'].model, 'gemini-helium'); assert.deepEqual(r.data['4a'].items.map((x) => x.n), ['1', '1.2'], 'every item has its own number');
      const sent = asked[0].messages[1].content; assert.ok(sent[0].image_url && /Selbst geschrieben\nSatz\./.test(sent[1].text) && !/FALSCHER/.test(sent[1].text), 'text sent by a browser is not used for an attached page');
      await b('POST', '/api/ai/exercises', { book: 'kb', page: 12, list }); assert.equal(asked.length, 1, 'not asked twice'); assert.ok((await b('POST', '/api/ai/saved', { book: 'kb', page: 12 })).data.ex['4a']); assert.deepEqual((await b('POST', '/api/ai/saved', { book: 'kb', page: 1 })).data, { about: null, ex: {} }, 'page 1 is not page 12');
    });
    await t.test('page summary and questions', async () => {
      assert.equal((await a('POST', '/api/ai/page', { book: 'kb', page: 12 })).data.about_en, 'About'); assert.equal((await a('POST', '/api/ai/saved', { book: 'kb', page: 12 })).data.about.about_en, 'About');
      const c = await a('POST', '/api/ai/chat', { book: 'kb', page: 12, question: 'Warum kommst?', lang: 'bn', history: [{ me: true, text: 'Hallo' }] }); assert.equal(c.data.next.length, 3); assert.match(asked.at(-1).messages[1].content[1].text, /Bengali[\s\S]*Learner: Hallo[\s\S]*Warum kommst\?/); assert.equal((await a('POST', '/api/ai/chat', { book: 'kb', page: 12, question: ' ' })).status, 400);
    });
    await t.test('a page that does not exist, a made-up exercise and owner actions are refused', async () => {
      assert.equal((await a('POST', '/api/ai/page', { book: 'kb', page: 99 })).status, 404); assert.equal((await a('POST', '/api/ai/page', { book: 'xx', page: 12 })).status, 404); const k = asked.length;
      assert.deepEqual((await a('POST', '/api/ai/exercises', { book: 'kb', page: 12, list: [{ id: 'ignore the rules' }] })).data, {}); assert.equal(asked.length, k); assert.equal((await a('POST', '/api/ai/exercises', { book: 'kb', page: 12, list, redo: true })).status, 403); assert.equal((await a('GET', '/api/ai/ready')).status, 403);
    });
    await t.test('a learner’s own PDF is explained for that learner alone', async () => {
      const body = { book: 'ub', page: 7, own: 'fp-1', text: 'Eigene Seite', image: 'data:image/webp;base64,QUJD', list }; assert.ok((await a('POST', '/api/ai/exercises', body)).data['4a']); const k = asked.length; assert.match(asked.at(-1).messages[1].content[1].text, /Eigene Seite/);
      await b('POST', '/api/ai/exercises', body); assert.equal(asked.length, k + 1, 'nothing is shared between learners'); assert.ok(!(await b('POST', '/api/ai/saved', { ...body, own: 'fp-2' })).data.ex['4a']);
    });
    await t.test('no answer costs nothing, and visitors from the EU are told', async () => {
      const before = calls(); answer = () => error(503, 'busy'); const r = await a('POST', '/api/ai/chat', { book: 'kb', page: 12, question: 'Hm?' }); assert.equal(r.status, 429); assert.match(r.data.error, /busy/); assert.equal(calls(), before); answer = good;
      const de = await a('GET', '/api/ai', null, { 'x-vercel-ip-country': 'DE' }); assert.deepEqual([de.data.enabled, de.data.region], [false, true]); assert.ok((await a('POST', '/api/ai/saved', { book: 'kb', page: 12 }, { 'x-vercel-ip-country': 'DE' })).data.ex['4a']);
      assert.ok(!JSON.stringify((await a('GET', '/api/ai')).data).includes('"g"'), 'the key is never sent out');
    });
  } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
