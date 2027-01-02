// End-to-end tests through the real HTTP API, run against both storage back ends
// (SQLite and an in-memory PostgreSQL emulator), plus engine-wide checks over all 1,976 entries.
// Needs the private dataset at data/vocab.json (not in the public repository); tests are skipped without it.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { newDb } from 'pg-mem';
import { createApp } from '../server/server.js';
import { openSqliteStore, openPgStore } from '../server/store.js';
import { buildTest, resolveRange, blocks, nextRange, acceptedGerman, checkGerman, checkEnglish, evaluate, whyWrong, LANG_CODES } from '../public/engine.js';

const DATA = new URL('../data/vocab.json', import.meta.url);
const HAS_DATA = fs.existsSync(DATA);
const vocab = HAS_DATA ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : [];
const byId = new Map(vocab.map((v) => [v.id, v]));
const SKIP = HAS_DATA ? false : 'data/vocab.json (private dataset) is not present';
const STORES = [
  ['SQLite', () => openSqliteStore(':memory:')],
  ['PostgreSQL (pg-mem)', () => { const { Pool } = newDb().adapters.createPg(); return openPgStore(new Pool()); }],
];
const fakeGoogle = async (cred) => {
  if (cred === 'good-token') return { sub: 'google-sub-123', email: 'learner@example.com', email_verified: true, name: 'Real Learner' };
  if (cred === 'owner-token') return { sub: 'google-sub-owner', email: 'owner@example.com', email_verified: true, name: 'Owner' };
  throw new Error('bad token');
};

let base;
async function startServer(extra = {}) {
  const app = await createApp({
    env: { ALLOW_DEV_LOGIN: '1', NODE_ENV: 'test', GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com', ALLOWED_EMAILS: '', ADMIN_EMAILS: 'owner@example.com', ...extra.env },
    verifyGoogle: fakeGoogle, store: extra.store, vocabFile: extra.vocabFile, booksDir: extra.booksDir,
  });
  const srv = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  return { srv, url: `http://127.0.0.1:${srv.address().port}` };
}

function client(u) {
  let cookie = '';
  const call = async (method, url, body, extra = {}) => {
    const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch', ...extra };
    if (cookie) headers.Cookie = cookie;
    const res = await fetch((u || base) + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
    let data = null; try { data = await res.json(); } catch { /* none */ }
    return { status: res.status, data };
  };
  return { call, get cookie() { return cookie; } };
}

async function signIn(c, name) {
  const r = await c.call('POST', '/api/auth/dev-login', { name });
  assert.equal(r.status, 200);
  return r.data.user;
}

async function answerAll(c, att, plan) {
  // plan(q, i) -> {reveal: bool, value} ; reveals are saved first, like the browser does
  for (const q of att.questions) {
    const p = plan(q, q.index);
    if (p.reveal) {
      const r = await c.call('PUT', `/api/attempts/${att.id}/state`, { state: { [q.index]: { everRevealed: true, shown: true, assisted: true } } });
      assert.equal(r.status, 200);
    }
    if (p.value !== undefined) {
      const r = await c.call('PUT', `/api/attempts/${att.id}/state`, { state: { [q.index]: { first: { value: p.value }, latest: p.value, everRevealed: !!p.reveal, assisted: !!p.reveal } } });
      assert.equal(r.status, 200);
    }
  }
}
const wrongIndex = (q) => (q.correctIndex + 1) % q.options.length;

for (const [name, makeStore] of STORES) {
  describe(`API on ${name}`, () => {
    let srv;
    before(async () => { const s = await startServer({ store: await makeStore() }); srv = s.srv; base = s.url; });
    after(() => srv.close());

  test('learner journey: 1–30 MC 24/30, retry 30/30, continue 31–60', { skip: SKIP }, async () => {
    const c = client();
    await signIn(c, 'journey');
    let d = (await c.call('GET', '/api/dashboard')).data;
    assert.equal(d.testsCompleted, 0); assert.equal(d.practised, 0); assert.equal(d.learned, 0); assert.equal(d.total, 1976);

    const a1 = (await c.call('POST', '/api/attempts', { range: { from: 1, to: 30 }, mode: 'mc' })).data;
    assert.equal(a1.questions.length, 30);
    assert.deepEqual(a1.questions.map((q) => q.entryId), Array.from({ length: 30 }, (_, i) => i + 1));
    for (const q of a1.questions) {
      assert.equal(q.format, 'mc'); assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4, 'four distinct options');
      assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    }
    // 24 correct unaided, 4 wrong, 2 revealed before answering
    await answerAll(c, a1, (q, i) => i < 24 ? { value: q.correctIndex } : i < 28 ? { value: wrongIndex(q) } : { reveal: true, value: q.correctIndex });
    const f1 = (await c.call('POST', `/api/attempts/${a1.id}/finish`, {})).data;
    assert.equal(f1.status, 'completed');
    assert.equal(f1.result.objective.earned, 24); assert.equal(f1.result.objective.total, 30); assert.equal(f1.result.objective.pct, 80);
    assert.deepEqual(f1.result.objective.assisted, [29, 30]); assert.deepEqual(f1.result.objective.wrong, [25, 26, 27, 28]);
    d = (await c.call('GET', '/api/dashboard')).data;
    assert.equal(d.testsCompleted, 1); assert.equal(d.practised, 30); assert.equal(d.learned, 0);

    // refresh and reopen the result; finishing twice still gives one completed test
    const again = (await c.call('GET', `/api/attempts/${a1.id}`)).data;
    assert.equal(again.result.objective.earned, 24);
    const f1b = await c.call('POST', `/api/attempts/${a1.id}/finish`, {});
    assert.equal(f1b.status, 200); assert.equal(f1b.data.result.objective.earned, 24);
    assert.equal((await c.call('GET', '/api/dashboard')).data.testsCompleted, 1);
    // a finished test can no longer be changed
    assert.equal((await c.call('PUT', `/api/attempts/${a1.id}/state`, { state: { 0: { first: { value: 0 } } } })).status, 409);

    // retry: identical prompts and options, new dated attempt
    const a2 = (await c.call('POST', `/api/attempts/${a1.id}/retry`)).data;
    assert.notEqual(a2.id, a1.id); assert.equal(a2.retryOf, a1.id); assert.deepEqual(a2.questions, a1.questions);
    await answerAll(c, a2, (q) => ({ value: q.correctIndex }));
    const f2 = (await c.call('POST', `/api/attempts/${a2.id}/finish`, {})).data;
    assert.equal(f2.result.objective.earned, 30);
    d = (await c.call('GET', '/api/dashboard')).data;
    assert.equal(d.testsCompleted, 2); assert.equal(d.practised, 30); assert.equal(d.learned, 24);
    assert.deepEqual(d.history.map((h) => h.objective.earned), [30, 24], 'two saved scores, newest first');
    assert.equal((await c.call('GET', `/api/attempts/${a1.id}`)).data.result.objective.earned, 24, 'old score preserved');

    // continue with the next words
    const nx = nextRange(1, 30);
    assert.deepEqual(nx, { from: 31, to: 60 });
    const a3 = (await c.call('POST', '/api/attempts', { range: nx, mode: 'mc' })).data;
    assert.equal(a3.questions[0].entryId, 31); assert.equal(a3.questions.length, 30);
    await answerAll(c, a3, (q) => ({ value: q.correctIndex }));
    await c.call('POST', `/api/attempts/${a3.id}/finish`, {});
    d = (await c.call('GET', '/api/dashboard')).data;
    assert.equal(d.testsCompleted, 3); assert.equal(d.practised, 60); assert.equal(d.learned, 24);
    assert.deepEqual(d.next, { from: 61, to: 90 });
    assert.equal(d.chapters[0].practised, 60);
  });

    test('one-word range, final partial range and invalid input', { skip: SKIP }, async () => {
    const c = client(); await signIn(c, 'ranges');
    const one = (await c.call('POST', '/api/attempts', { range: { start: 818, count: 1 }, mode: 'short' })).data;
    assert.equal(one.questions.length, 1); assert.equal(one.questions[0].entryId, 818);
    const last = blocks(30).at(-1);
    assert.equal(last.label, '1951–1976 (26 words)');
    assert.equal(resolveRange({ start: 1951, count: 30 }).label, '1951–1976 (26 words) (only 26 words remain)');
    const fin = (await c.call('POST', '/api/attempts', { range: { from: 1951, to: 1976 }, mode: 'mixed' })).data;
    assert.equal(fin.questions.length, 26); assert.equal(fin.questions.at(-1).entryId, 1976);
    assert.equal(nextRange(1951, 1976), null, 'end of glossary');
    for (const [range, msg] of [[{ from: 0, to: 5 }, /between 1 and 1976/], [{ from: 10, to: 5 }, /same as or after/], [{ from: 1, to: 2000 }, /between 1 and 1976/],
      [{ from: 'x', to: 5 }, /whole number/], [{ start: 5, count: 0 }, /at least 1/]]) {
      const r = await c.call('POST', '/api/attempts', { range, mode: 'mc' });
      assert.equal(r.status, 400); assert.match(r.data.error, msg);
    }
    assert.equal((await c.call('POST', '/api/attempts', { range: { from: 1, to: 5 }, mode: 'nope' })).status, 400);
  });

    test('writing: self-assessed marks, assisted and unrated items, writing-only result', { skip: SKIP }, async () => {
    const c = client(); await signIn(c, 'writer');
    const a = (await c.call('POST', '/api/attempts', { range: { from: 1, to: 3 }, mode: 'writing' })).data;
    const put = (st) => c.call('PUT', `/api/attempts/${a.id}/state`, { state: st });
    await put({ 0: { first: { value: 'Mein Freund spricht Bulgarisch.' } } });
    await put({ 0: { everRevealed: true, shown: true, self: { meaning: true, grammar: true, usage: true } } });
    await put({ 1: { everRevealed: true, shown: true, assisted: true } });
    await put({ 1: { first: { value: 'Ich spreche Deutsch.' }, self: { meaning: true, grammar: true, usage: true } } });
    await put({ 2: { first: { value: 'Ich lerne Englisch.' } } });
    const f = (await c.call('POST', `/api/attempts/${a.id}/finish`, {})).data;
    assert.equal(f.result.objective.total, 0);
    assert.equal(f.result.writing.points, 3); assert.equal(f.result.writing.possible, 9);
    assert.deepEqual(f.result.writing.assisted, [2]); assert.deepEqual(f.result.writing.unrated, [3]);
    assert.equal(f.result.questions[0].learnedSuccess, true); assert.equal(f.result.questions[1].learnedSuccess, false);
  });

    test('individual reveal, permanent assisted flag, first answer kept, resume after refresh', { skip: SKIP }, async () => {
    const c = client(); await signIn(c, 'reveal');
    const a = (await c.call('POST', '/api/attempts', { range: { from: 100, to: 110 }, mode: 'mc' })).data;
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 3: { everRevealed: true, shown: true, assisted: true } } });
    let st = (await c.call('GET', `/api/attempts/${a.id}`)).data.state;
    assert.deepEqual(Object.keys(st).filter((k) => st[k].everRevealed), ['3'], 'only question 4 revealed');
    // hide again and try to clear the flag: still assisted
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 3: { shown: false, assisted: false, everRevealed: false } } });
    st = (await c.call('GET', `/api/attempts/${a.id}`)).data.state;
    assert.equal(st[3].assisted, true); assert.equal(st[3].everRevealed, true); assert.equal(st[3].shown, false);
    // first committed answer cannot be replaced
    const q0 = a.questions[0];
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 0: { first: { value: wrongIndex(q0) } } } });
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 0: { first: { value: q0.correctIndex } } } });
    st = (await c.call('GET', `/api/attempts/${a.id}`)).data.state;
    assert.equal(st[0].first.value, wrongIndex(q0)); assert.equal(st[0].first.correct, false);
    // a reveal after answering keeps the earned result
    const q1 = a.questions[1];
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 1: { first: { value: q1.correctIndex } } } });
    await c.call('PUT', `/api/attempts/${a.id}/state`, { state: { 1: { everRevealed: true, shown: true } } });
    // resume: listed as in progress with 2 answered
    const list = (await c.call('GET', '/api/attempts?status=in_progress')).data;
    assert.equal(list.length, 1); assert.equal(list[0].answered, 2);
    const f = (await c.call('POST', `/api/attempts/${a.id}/finish`, {})).data;
    assert.equal(f.result.objective.earned, 1);
    assert.deepEqual(f.result.objective.assisted, [4]);
    const d = (await c.call('GET', '/api/dashboard')).data;
    assert.equal(d.practised, 3, 'two answered + one revealed; untouched skips stay new');
  });

    test('sign back in on another device and isolate two learners', { skip: SKIP }, async () => {
    const a = client(); await signIn(a, 'alice');
    const att = (await a.call('POST', '/api/attempts', { range: { from: 1, to: 2 }, mode: 'mc' })).data;
    await answerAll(a, att, (q) => ({ value: q.correctIndex }));
    await a.call('POST', `/api/attempts/${att.id}/finish`, {});
    await a.call('POST', '/api/auth/logout');
    assert.equal((await a.call('GET', '/api/dashboard')).status, 401, 'signed out');
    const a2 = client(); await signIn(a2, 'alice'); // second device
    assert.equal((await a2.call('GET', '/api/dashboard')).data.testsCompleted, 1);
    const b = client(); await signIn(b, 'bob');
    assert.equal((await b.call('GET', `/api/attempts/${att.id}`)).status, 404);
    assert.equal((await b.call('PUT', `/api/attempts/${att.id}/state`, { state: {} })).status, 404);
    assert.equal((await b.call('POST', `/api/attempts/${att.id}/finish`, {})).status, 404);
    assert.equal((await b.call('POST', `/api/attempts/${att.id}/retry`)).status, 404);
    assert.equal((await b.call('GET', '/api/dashboard')).data.testsCompleted, 0);
    assert.equal((await b.call('GET', '/api/attempts')).data.length, 0);
  });

    test('Google sign-in path, CSRF header and signed-out access', { skip: SKIP }, async () => {
    const g = client();
    assert.equal((await g.call('POST', '/api/auth/google', { credential: 'forged' })).status, 401);
    const ok = await g.call('POST', '/api/auth/google', { credential: 'good-token' });
    assert.equal(ok.status, 200); assert.equal(ok.data.user.email, 'learner@example.com'); assert.equal(ok.data.user.dev, false);
    assert.equal((await g.call('GET', '/api/vocab')).data.length, 1976);
    const anon = client();
    assert.equal((await anon.call('GET', '/api/vocab')).status, 401);
    const r = await fetch(base + '/api/auth/dev-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"name":"x1"}' });
    assert.equal(r.status, 403, 'missing X-Requested-With header is refused');
  });
  });
}

test('short answer checking: articles, case contrasts, umlauts, punctuation', { skip: SKIP }, () => {
  const oma = byId.get(818);
  assert.equal(checkGerman(oma, '  die   Oma. ').correct, true, 'spacing and final punctuation are harmless');
  assert.match(checkGerman(oma, 'der Oma').feedback, /Wrong article.*die.*feminine/);
  assert.match(checkGerman(oma, 'Oma').feedback, /Article missing/);
  assert.equal(checkGerman(byId.get(12), 'sie').correct, false, 'Sie ≠ sie');
  assert.equal(checkGerman(byId.get(109), 'sie').correct, true);
  assert.equal(checkGerman(byId.get(512), 'schön').correct, false, 'schon ≠ schön');
  assert.match(checkGerman(byId.get(512), 'schön').feedback, /umlaut/);
  assert.equal(checkGerman(byId.get(27), 'die Kranke').correct, true);
  assert.equal(checkGerman(byId.get(27), 'der Kranke').correct, true);
  assert.equal(checkGerman(byId.get(16), 'zuordnen').correct, true);
  assert.equal(checkGerman(byId.get(42), 'kennen').correct, true);
  // every entry: its own accepted answer is correct, and its English meaning is accepted
  for (const e of vocab) {
    const acc = acceptedGerman(e);
    assert.ok(acc.length > 0, 'accepted answer for ' + e.id);
    assert.equal(checkGerman(e, acc[0]).correct, true, 'German answer for ' + e.id);
    assert.equal(checkEnglish(e, e.en).correct, true, 'English answer for ' + e.id);
  }
});

test('multiple choice over all 1,976 entries: four distinct options, exactly one correct', { skip: SKIP }, () => {
  for (const seed of [1, 99, 2026]) {
    const qs = buildTest(vocab, 1, 1976, 'mc', seed);
    assert.equal(qs.length, 1976);
    for (const q of qs) {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options.map((o) => o.toLowerCase())).size, 4, `distinct options #${q.entryId}`);
      const correct = q.options.filter((_, i) => evaluate(q, byId.get(q.entryId), i).correct);
      assert.equal(correct.length, 1, `exactly one correct #${q.entryId}`);
      if (q.kind === 'meaning-en') assert.equal(q.options.filter((o) => o === byId.get(q.entryId).en).length, 1);
    }
  }
  const mixed = buildTest(vocab, 1, 30, 'mixed', 5);
  const count = (f) => mixed.filter((q) => q.format === f).length;
  assert.deepEqual([count('mc'), count('short'), count('writing')], [10, 10, 10]);
});

test('multiple choice in every meaning language the dataset has: distinct options, one correct', { skip: SKIP }, () => {
  for (const lang of LANG_CODES.filter((c) => c === 'en' || c === 'bn' || vocab.some((e) => e.m && e.m[c]))) {
    const qs = buildTest(vocab, 1, vocab.length, 'mc', 77, lang);
    for (const q of qs) {
      assert.equal(new Set(q.options.map((o) => String(o).trim().toLowerCase())).size, 4, `${lang} distinct options #${q.entryId}`);
      assert.equal(q.options.filter((_, i) => evaluate(q, byId.get(q.entryId), i).correct).length, 1, `${lang} one correct #${q.entryId}`);
    }
  }
});

test('real Google verifier rejects a malformed token; production disables test sign-in', async () => {
  const app = await createApp({ vocabFile: null, env: { DATABASE_PATH: ':memory:', NODE_ENV: 'production', SESSION_SECRET: 's'.repeat(40), GOOGLE_CLIENT_ID: 'x.apps.googleusercontent.com', ALLOW_DEV_LOGIN: '1' } });
  const srv = await new Promise((res) => { const s = app.listen(0, () => res(s)); });
  const u = `http://127.0.0.1:${srv.address().port}`;
  const h = { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' };
  const bad = await fetch(u + '/api/auth/google', { method: 'POST', headers: h, body: JSON.stringify({ credential: 'not.a.jwt' }) });
  assert.equal(bad.status, 401);
  const dev = await fetch(u + '/api/auth/dev-login', { method: 'POST', headers: h, body: JSON.stringify({ name: 'mallory' }) });
  assert.notEqual(dev.status, 200);
  const cfg = await (await fetch(u + '/api/config')).json();
  assert.equal(cfg.devLogin, false);
  srv.close();
});

test('missing dataset: 503 until the owner uploads it; only ADMIN_EMAILS may upload', { skip: SKIP }, async () => {
  const { srv, url } = await startServer({ store: await openSqliteStore(':memory:'), vocabFile: null });
  try {
    const learner = client(url);
    await learner.call('POST', '/api/auth/google', { credential: 'good-token' });
    assert.equal((await learner.call('GET', '/api/config')).data.vocabLoaded, false);
    const miss = await learner.call('GET', '/api/vocab');
    assert.equal(miss.status, 503); assert.equal(miss.data.vocabMissing, true);
    assert.equal((await learner.call('POST', '/api/attempts', { range: { from: 1, to: 5 }, mode: 'mc' })).status, 503);
    assert.equal((await learner.call('POST', '/api/admin/vocab', vocab)).status, 403, 'non-owner refused');
    const owner = client(url);
    const me = await owner.call('POST', '/api/auth/google', { credential: 'owner-token' });
    assert.equal(me.data.user.admin, true);
    assert.equal((await owner.call('POST', '/api/admin/vocab', [{ id: 2 }])).status, 400, 'invalid dataset refused');
    const up = await owner.call('POST', '/api/admin/vocab', vocab);
    assert.equal(up.status, 200); assert.equal(up.data.entries, 1976);
    assert.equal((await learner.call('GET', '/api/vocab')).data.length, 1976);
    const a = await learner.call('POST', '/api/attempts', { range: { from: 1951, to: 1976 }, mode: 'mc' });
    assert.equal(a.status, 201); assert.equal(a.data.questions.length, 26);
  } finally { srv.close(); }
});

test('settings: meaning language, theme and goal are saved per user and validated', { skip: SKIP }, async () => {
  const { srv, url } = await startServer({ store: await openSqliteStore(':memory:') });
  try {
    const a = client(url); await a.call('POST', '/api/auth/dev-login', { name: 'prefs-a' });
    const b = client(url); await b.call('POST', '/api/auth/dev-login', { name: 'prefs-b' });
    assert.deepEqual((await a.call('GET', '/api/prefs')).data, {});
    const saved = await a.call('PUT', '/api/prefs', { lang: 'hi', theme: 'dark', goal: 30, evil: '<script>' });
    assert.deepEqual(saved.data, { lang: 'hi', theme: 'dark', goal: 30 });
    const bad = await a.call('PUT', '/api/prefs', { lang: 'xx', theme: 'neon', goal: 7 });
    assert.deepEqual(bad.data, { lang: 'hi', theme: 'dark', goal: 30 }, 'invalid values are ignored');
    assert.deepEqual((await b.call('GET', '/api/prefs')).data, {}, 'other learner unaffected');
    await a.call('PUT', '/api/prefs', { gram: { akkusativ: 75, dativ: 50 } });
    const gram = await a.call('PUT', '/api/prefs', { gram: { dativ: 100, perfekt: 101, modal: '80', '<b>': 50, zeit: -1, plural: 33.3 } });
    assert.deepEqual(gram.data, { lang: 'hi', theme: 'dark', goal: 30, gram: { akkusativ: 75, dativ: 100 } }, 'grammar results are kept per lesson, bad values ignored');
    for (const bad of [[], 'x', 5, null, {}]) assert.deepEqual((await a.call('PUT', '/api/prefs', { gram: bad })).data.gram, { akkusativ: 75, dativ: 100 });
    const relog = client(url); await relog.call('POST', '/api/auth/dev-login', { name: 'prefs-a' });
    assert.equal((await relog.call('GET', '/api/prefs')).data.lang, 'hi', 'follows the account to another device');
  } finally { srv.close(); }
});

test('meaning language: questions carry the chosen language and fall back to English', { skip: SKIP }, async () => {
  const qsBn = buildTest(vocab, 1, 60, 'mixed', 3, 'bn');
  const g = qsBn.find((q) => q.kind === 'german');
  assert.equal(g.cueNative, byId.get(g.entryId).bn);
  const nat = buildTest(vocab, 1, 300, 'mc', 4, 'bn').find((q) => q.kind === 'meaning-native');
  assert.ok(nat && nat.options.includes(byId.get(nat.entryId).bn) && nat.optionLang === 'bn');
  const en = buildTest(vocab, 1, 300, 'mc', 4, 'en');
  assert.equal(en.filter((q) => q.kind === 'meaning-native').length, 0, 'no duplicate English-only kind');
  const fake = vocab.map((e) => ({ ...e, m: { hi: 'HI-' + e.id } }));
  const hi = buildTest(fake, 1, 300, 'mc', 4, 'hi').find((q) => q.kind === 'meaning-native');
  assert.ok(hi.options.every((o) => o.startsWith('HI-')), 'options in the chosen language');
  const bare = vocab.map(({ m, ...e }) => e);
  const missing = buildTest(bare, 1, 30, 'writing', 4, 'hi');
  assert.equal(missing[0].cueNative, vocab[0].en, 'falls back to English when a language is missing');
  const { srv, url } = await startServer({ store: await openSqliteStore(':memory:') });
  try {
    const c = client(url); await c.call('POST', '/api/auth/dev-login', { name: 'langer' });
    const at = await c.call('POST', '/api/attempts', { range: { from: 1, to: 10 }, mode: 'writing', lang: 'bn' });
    assert.equal(at.data.questions[0].lang, 'bn'); assert.equal(at.data.questions[0].cueNative, vocab[0].bn);
    const xx = await c.call('POST', '/api/attempts', { range: { from: 1, to: 2 }, mode: 'writing', lang: 'klingon' });
    assert.equal(xx.data.questions[0].lang, 'en', 'unknown language falls back to English');
  } finally { srv.close(); }
});

test('library: owner uploads PDFs, learners list and download, others are refused', { skip: SKIP }, async () => {
  const { srv, url } = await startServer({ store: await openSqliteStore(':memory:') });
  try {
    const pdf = Buffer.from('%PDF-1.4\n% tiny test file\n%%EOF\n');
    const owner = client(url); await owner.call('POST', '/api/auth/google', { credential: 'owner-token' });
    const learner = client(url); await learner.call('POST', '/api/auth/google', { credential: 'good-token' });
    const body = { name: 'netzwerk-a1-kapitel-01.pdf', title: 'Kapitel 1', kind: 'chapter', meta: { chapter: 1, first: 1, last: 206 }, data: pdf.toString('base64') };
    assert.equal((await learner.call('POST', '/api/admin/library', body)).status, 403);
    assert.equal((await owner.call('POST', '/api/admin/library', { ...body, name: '../evil.pdf' })).status, 400);
    assert.equal((await owner.call('POST', '/api/admin/library', { ...body, data: Buffer.from('not a pdf').toString('base64') })).status, 400);
    const up = await owner.call('POST', '/api/admin/library', body);
    assert.equal(up.status, 200); assert.equal(up.data.size, pdf.length);
    const list = await learner.call('GET', '/api/library');
    assert.equal(list.data.length, 1); assert.equal(list.data[0].meta.last, 206); assert.equal(list.data[0].data, undefined, 'list has no file bytes');
    const anon = await fetch(url + '/api/library/netzwerk-a1-kapitel-01.pdf');
    assert.equal(anon.status, 401, 'signed-out users cannot download');
    const cookieHeader = await (async () => { const c = client(url); await c.call('POST', '/api/auth/google', { credential: 'good-token' }); return c.cookie; })();
    const dl = await fetch(url + '/api/library/netzwerk-a1-kapitel-01.pdf', { headers: { Cookie: cookieHeader } });
    assert.equal(dl.status, 200); assert.equal(dl.headers.get('content-type'), 'application/pdf');
    assert.ok(Buffer.from(await dl.arrayBuffer()).equals(pdf), 'downloaded bytes are identical');
    assert.equal((await owner.call('DELETE', '/api/admin/library/netzwerk-a1-kapitel-01.pdf')).data.deleted, 1);
  } finally { srv.close(); }
});

// ---------------------------------------------------------------- attached course books: private files, only for the owner and listed readers
describe('attached books', () => {
  const page = (n) => Buffer.from(JSON.stringify({ v: 1, book: 'kb', page: n, aspect: 1.3, marks: [], tracks: [], fields: [], words: [['Hallo', 0, 1, 1, 1, 9, 9, 95]] }));
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([4, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);
  for (const [name, open] of STORES) {
    test(`${name}: upload, access and removal`, async () => {
      const { srv, url } = await startServer({ store: await open(), booksDir: null });
      try {
        const owner = client(url), reader = client(url), guest = client(url);
        const put = (c, p, body) => fetch(`${url}/api/admin/books/${p}`, { method: 'PUT', headers: { Cookie: c.cookie, 'X-Requested-With': 'fetch', 'Content-Type': 'application/octet-stream' }, body });
        const get = (c, p) => fetch(`${url}/api/books/${p}`, { headers: { Cookie: c.cookie } });
        await owner.call('POST', '/api/auth/google', { credential: 'owner-token' });
        await reader.call('POST', '/api/auth/google', { credential: 'good-token' });
        assert.equal((await get(guest, 'kb/file/001.webp')).status, 401, 'signed out: no page');
        assert.equal((await put(reader, 'kb/001.webp', webp)).status, 403, 'only the owner uploads');
        assert.equal((await put(owner, 'kb/001.webp', Buffer.from('not a picture'))).status, 400);
        assert.equal((await put(owner, 'kb/001.json', Buffer.from('{"words":1}'))).status, 400);
        assert.equal((await put(owner, 'kb/..%2F001.webp', webp)).status, 400);
        assert.equal((await owner.call('GET', '/api/books')).data.kb.attached, false, 'nothing uploaded yet');
        for (let n = 1; n <= 160; n++) { const k = String(n).padStart(3, '0'); assert.equal((await put(owner, `kb/${k}.webp`, webp)).status, 200); assert.equal((await put(owner, `kb/${k}.json`, page(n))).status, 200); }
        const mine = (await owner.call('GET', '/api/books')).data;
        assert.equal(mine.kb.attached, true); assert.equal(mine.ub.attached, false); assert.ok(mine.kb.version);
        const pic = await get(owner, `kb/file/001.webp?v=${mine.kb.version}`);
        assert.equal(pic.headers.get('content-type'), 'image/webp'); assert.match(pic.headers.get('cache-control'), /^private/);
        assert.deepEqual(Buffer.from(await pic.arrayBuffer()), webp, 'the picture comes back byte for byte');
        assert.equal((await (await get(owner, 'kb/file/007.json')).json()).page, 7);
        // another learner has no access until the owner lists the address
        assert.equal((await reader.call('GET', '/api/books')).data.kb.attached, false);
        assert.equal((await get(reader, 'kb/file/001.webp')).status, 403);
        assert.equal((await owner.call('PUT', '/api/admin/books/readers', { emails: ['no address'] })).status, 400);
        assert.deepEqual((await owner.call('PUT', '/api/admin/books/readers', { emails: ['Learner@Example.com'] })).data.readers, ['learner@example.com']);
        assert.equal((await reader.call('GET', '/api/books')).data.kb.attached, true);
        assert.equal((await get(reader, 'kb/file/001.webp')).status, 200);
        assert.equal((await reader.call('GET', '/api/admin/books')).status, 403);
        assert.equal((await owner.call('GET', '/api/admin/books')).data.books.kb.pages, 160);
        await owner.call('DELETE', '/api/admin/books/kb');
        assert.equal((await owner.call('GET', '/api/books')).data.kb.attached, false);
      } finally { srv.close(); }
    });
  }
  test('unknown addresses answer with a real 404 page', async () => {
    const { srv, url } = await startServer({ store: openSqliteStore(':memory:'), booksDir: null });
    try { assert.equal((await fetch(`${url}/no-such-page`)).status, 404); assert.equal((await fetch(`${url}/`)).status, 200); assert.equal((await fetch(`${url}/robots.txt`)).status, 200); assert.equal((await fetch(`${url}/sitemap.xml`)).status, 200);
      const proof = 'googled47acba4c1721239.html'; assert.equal((await (await fetch(`${url}/${proof}`)).text()).trim(), `google-site-verification: ${proof}`, 'Search Console needs this file to stay in place'); } finally { srv.close(); }
  });
});

describe('public pages', () => {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), pub = path.join(root, 'public');
  const html = (f) => fs.readFileSync(path.join(pub, f), 'utf8');
  const guides = fs.readdirSync(path.join(pub, 'guide'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `guide/${d.name}/index.html`);
  const bengali = fs.readdirSync(path.join(pub, 'bn'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `bn/${d.name}/index.html`);
  const all = ['index.html', 'bn/index.html', 'guide/index.html', 'privacy.html', ...guides, ...bengali];
  test('the generated pages match content/ (npm run pages)', () => {
    const r = spawnSync(process.execPath, [path.join(root, 'scripts/pages.mjs'), '--check'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });
  test('each page has one headline, its own title, a description, a canonical address and valid structured data', () => {
    assert.equal(guides.length, 14); assert.equal(bengali.length, 3);
    const titles = new Set(), site = 'https://netzwerk-a1-practice.vercel.app', map = html('sitemap.xml');
    for (const f of all) {
      const t = html(f), title = t.match(/<title>([^<]+)/)[1], url = `${site}/${f === 'privacy.html' ? f : f.replace(/index\.html$/, '')}`;
      titles.add(title);
      assert.equal((t.match(/<h1/g) || []).length, 1, `${f}: h1`);
      assert.match(t, /<meta name="description" content="[^"]{80,190}"/, `${f}: description`);
      assert.ok(t.includes(`<link rel="canonical" href="${url}">`), `${f}: canonical`);
      assert.ok(map.includes(`<loc>${url}</loc>`), `${f}: sitemap`);
      for (const [, json] of t.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) assert.equal(JSON.parse(json)['@context'], 'https://schema.org');
    }
    assert.equal(titles.size, all.length); assert.equal((map.match(/<loc>/g) || []).length, all.length, 'nothing else in the sitemap');
  });
  test('a page and its translation name each other, and links inside a page have a target', () => {
    const langs = (f) => Object.fromEntries([...html(f).matchAll(/hreflang="(en|bn|x-default)" href="https:\/\/[^/]+([^"]*)"/g)].map((m) => [m[1], m[2]]));
    let pairs = 0;
    for (const f of all) {
      const l = langs(f), own = f === 'privacy.html' ? '/privacy.html' : `/${f.replace(/index\.html$/, '')}`; if (!l.en) continue; pairs++;
      assert.equal(l[html(f).match(/<html lang="(\w+)"/)[1]], own, f); assert.equal(l['x-default'], l.en);
      for (const k of ['en', 'bn']) assert.deepEqual(langs(`${l[k].slice(1)}index.html`), l, `${f} and ${l[k]}`);
    }
    assert.equal(pairs, 8);
    for (const f of all.filter((x) => x !== 'index.html')) for (const [, id] of html(f).matchAll(/href="#([^"]+)"/g)) assert.ok(html(f).includes(`id="${id}"`), `${f}: #${id}`);
  });
  test('the IndexNow key file belongs to the script', () => {
    const key = fs.readFileSync(path.join(root, 'scripts/indexnow.mjs'), 'utf8').match(/KEY = '([0-9a-f]{32})'/)[1];
    assert.equal(html(`${key}.txt`).trim(), key);
  });
  test('on Vercel, addresses without a file reach the server, which answers 404', () => {
    const v = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
    assert.deepEqual(v.rewrites.at(-1), { source: '/(.*)', destination: '/api/index' }, 'the catch-all comes last');
    assert.equal(v.functions['api/index.js'].includeFiles, 'public/404.html');
  });
  test('no link on a public page leads nowhere', () => {
    for (const f of [...all, '404.html']) for (const [, href] of html(f).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const p = path.join(pub, href.endsWith('/') ? `${href}index.html` : href);
      assert.ok(fs.existsSync(p), `${f} links to ${href}`);
    }
  });
});

test('a wrong choice gets a reason: the article rule or what the chosen word means', () => {
  const n = (id, article, noun, en, bn) => ({ id, kind: 'noun', article, noun, de: `${article} ${noun}`, en, bn, m: {} });
  const v = [n(1, 'die', 'Bahn', 'train', 'ট্রেন'), n(2, 'die', 'Autobahn', 'motorway', 'মহাসড়ক'), n(3, 'die', 'Einladung', 'invitation', 'নিমন্ত্রণ'), n(4, 'der', 'Koffer', 'suitcase', 'স্যুটকেস'), n(5, 'das', 'Beispiel', 'example', 'উদাহরণ'), n(6, 'das', 'Spiel', 'game', 'খেলা')];
  assert.match(whyWrong(v[1], 'der', v, 'article').en, /last part.*die Bahn, so die Autobahn/);
  assert.match(whyWrong(v[2], 'das', v, 'article').en, /-ung are nearly always die/);
  assert.match(whyWrong(v[3], 'die', v, 'article').en, /Koffer is masculine/);
  assert.match(whyWrong(v[4], 'der', v, 'article').en, /Beispiel is neuter/, 'Beispiel is not a kind of Spiel');
  assert.equal(whyWrong(v[0], 'der Koffer', v, 'german').en, '“der Koffer” means “suitcase”.');
  assert.equal(whyWrong(v[0], 'suitcase', v, 'meaning').en, '“suitcase” is the meaning of “der Koffer”.');
  assert.equal(whyWrong(v[0], 'something else', v, 'meaning'), null);
});
