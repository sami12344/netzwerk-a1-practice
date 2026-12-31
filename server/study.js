// Routes for the study features: card status, permanent mistake log, books, listening, plan, calendar and focus time.
// Every query is limited to the signed-in learner. Writes use ids made by the browser, so a repeated request never creates a duplicate.
import crypto from 'node:crypto';
import { createAI } from './ai.js';
import { evaluate, headword } from '../public/engine.js';
import { chapterOfPage, BOOKS } from '../public/layout.js';

const SKILL = { article: 'article', german: 'german', 'type-german': 'german', 'meaning-en': 'meaning', 'meaning-native': 'meaning', 'meaning-bn': 'meaning', 'type-meaning': 'meaning' };
const cut = (s, n) => String(s ?? '').slice(0, n);
const goodId = (s) => /^[\w:.\-]{1,120}$/.test(String(s || ''));

export function studyRoutes(app, { store, requireUser, requireVocab, wrap, now, env, getVocab, books, isAdmin, aiClient, aiFetch, clock }) {
  const ai = createAI({ env, store, now, client: aiClient, fetch: aiFetch, clock });
  const fail = (res, code, error) => res.status(code).json({ error });
  const json = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

  /** Inserts a row unless its key exists. Returns 1 only when it was new; a race can never create a duplicate. */
  async function once(table, keys, row) {
    const cols = Object.keys(row);
    if ((await store.all(`SELECT ${keys[0]} FROM ${table} WHERE ${keys.map((k) => `${k} = ?`).join(' AND ')}`, ...keys.map((k) => row[k]))).length) return 0;
    await store.run(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) ON CONFLICT (${keys.join(', ')}) DO NOTHING`, ...cols.map((c) => row[c]));
    return 1;
  }

  // ---------------------------------------------------------------- mistakes
  /** Copies every wrong first answer of a test into the log. Safe to repeat: one row per question, never overwritten. */
  async function logAttempt(userId, row, byId, known) {
    known ||= new Set((await store.all('SELECT source_ref FROM mistakes WHERE user_id = ? AND source_ref LIKE ?', userId, `quiz:${row.id}:%`)).map((r) => r.source_ref));
    const qs = json(row.questions, []), st = json(row.state, {});
    let added = 0;
    for (const q of qs) {
      const s = st[q.index];
      if (!s || !s.first || s.first.correct !== false || known.has(`quiz:${row.id}:${q.index}`)) continue;
      const e = byId.get(q.entryId);
      if (!e) continue;
      const given = q.format === 'mc' ? q.options[Number(s.first.value)] : String(s.first.value);
      const at = Number.isFinite(Date.parse(s.first.at)) ? new Date(s.first.at).toISOString() : row.updated_at;
      const data = { question: q.prompt, cue: q.cueDe || q.cueNative || q.cueBn || '', cueEn: q.cueEn || '', given, correct: q.format === 'mc' ? q.options[q.correctIndex] : q.answerText,
        explanation: evaluate(q, e, s.first.value).feedback, entryId: e.id, word: headword(e), q, test: { id: row.id, from: row.range_from, to: row.range_to } };
      const n = await once('mistakes', ['user_id', 'source_ref'], { user_id: userId, source_ref: `quiz:${row.id}:${q.index}`, group_key: `v:${e.id}:${SKILL[q.kind] || 'german'}`, source: 'quiz', chapter: e.chapter, kind: SKILL[q.kind] || 'german', data: JSON.stringify(data), created_at: at });
      if (n) { added++; await reopen(userId, `v:${e.id}:${SKILL[q.kind] || 'german'}`, at); }
    }
    return added;
  }
  /** A mistake that happens again after it was marked as understood is open again. */
  async function reopen(userId, group, at) {
    await store.run("UPDATE mistake_groups SET status = 'open', updated_at = ? WHERE user_id = ? AND group_key = ? AND status = 'understood' AND updated_at < ?", now(), userId, group, at);
  }
  async function importAll(userId) {
    const vocab = await getVocab();
    if (!vocab) return;
    const byId = new Map(vocab.map((e) => [e.id, e]));
    const known = new Set((await store.all("SELECT source_ref FROM mistakes WHERE user_id = ? AND source = 'quiz'", userId)).map((r) => r.source_ref));
    for (const row of await store.attempts(userId)) await logAttempt(userId, row, byId, known);
  }
  app.locals.logAttempt = async (userId, id) => {
    const vocab = await getVocab(), row = await store.attempt(id, userId);
    if (vocab && row) await logAttempt(userId, row, new Map(vocab.map((e) => [e.id, e])));
  };

  app.get('/api/mistakes', requireUser, requireVocab, wrap(async (req, res) => {
    const u = req.user.id;
    await importAll(u);
    const rows = await store.all('SELECT source_ref, group_key, source, chapter, kind, data, created_at FROM mistakes WHERE user_id = ? ORDER BY created_at DESC', u);
    const status = new Map((await store.all('SELECT group_key, status, updated_at FROM mistake_groups WHERE user_id = ?', u)).map((r) => [r.group_key, r]));
    const reviews = await store.all('SELECT id, group_key, answer, correct, created_at FROM mistake_reviews WHERE user_id = ? ORDER BY created_at ASC', u);
    const groups = new Map();
    for (const r of rows) {
      let g = groups.get(r.group_key);
      const d = json(r.data, {});
      if (!g) { const s = status.get(r.group_key); g = { key: r.group_key, source: r.source, chapter: r.chapter == null ? null : Number(r.chapter), kind: r.kind, status: s ? s.status : 'open', latest: { ...d, at: r.created_at }, attempts: [], reviews: [] }; groups.set(r.group_key, g); }
      g.attempts.push({ ref: r.source_ref, at: r.created_at, given: d.given, correct: d.correct, question: d.question });
    }
    for (const v of reviews) { const g = groups.get(v.group_key); if (g) g.reviews.push({ at: v.created_at, answer: v.answer, correct: !!Number(v.correct) }); }
    const list = [...groups.values()];
    res.json({ groups: list, total: rows.length, open: list.filter((g) => g.status !== 'understood').length, since: rows.length ? rows.at(-1).created_at : null });
  }));

  /** Mistakes from the books and from listening. */
  app.post('/api/mistakes', requireUser, wrap(async (req, res) => {
    const b = req.body || {}, u = req.user.id;
    if (!goodId(b.ref) || !goodId(b.group) || !['kursbuch', 'uebungsbuch', 'listening'].includes(b.source)) return fail(res, 400, 'This mistake could not be saved.');
    const data = { question: cut(b.question, 1500), cue: cut(b.cue, 1500), given: cut(b.given, 1500), correct: cut(b.correct, 1500), explanation: cut(b.explanation, 2000), explanationBn: cut(b.explanationBn, 2000), basis: cut(b.basis, 20),
      topic: cut(b.topic, 200), book: cut(b.book, 4), page: Number(b.page) || null, exercise: cut(b.exercise, 12), errorTypes: (b.errorTypes || []).slice(0, 6).map((x) => cut(x, 20)) };
    const at = now();
    const n = await once('mistakes', ['user_id', 'source_ref'], { user_id: u, source_ref: b.ref, group_key: b.group, source: b.source, chapter: Number(b.chapter) || null, kind: cut(b.kind || 'exercise', 30), data: JSON.stringify(data), created_at: at });
    if (n) await reopen(u, b.group, at);
    res.json({ added: n ? 1 : 0 });
  }));

  app.put('/api/mistakes/status', requireUser, wrap(async (req, res) => {
    const { group, status } = req.body || {};
    if (!goodId(group) || !['open', 'understood'].includes(status)) return fail(res, 400, 'Unknown status.');
    await store.run('INSERT INTO mistake_groups (user_id, group_key, status, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, group_key) DO UPDATE SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at', req.user.id, group, status, now());
    res.json({ group, status });
  }));

  app.post('/api/mistakes/review', requireUser, requireVocab, wrap(async (req, res) => {
    const { id, group, answer, correct } = req.body || {}, u = req.user.id;
    if (!goodId(id) || !goodId(group)) return fail(res, 400, 'This answer could not be saved.');
    const row = (await store.all('SELECT data, source FROM mistakes WHERE user_id = ? AND group_key = ? ORDER BY created_at DESC LIMIT 1', u, group))[0];
    if (!row) return fail(res, 404, 'Mistake not found.');
    const d = json(row.data, {});
    let ok = !!correct, feedback = '';
    if (row.source === 'quiz') { const e = (await getVocab()).find((x) => x.id === d.entryId); const r = evaluate(d.q, e, answer); ok = !!r.correct; feedback = r.feedback; }
    const shown = row.source === 'quiz' && d.q.format === 'mc' ? d.q.options[Number(answer)] : cut(answer, 1500);
    await store.run('INSERT INTO mistake_reviews (user_id, id, group_key, answer, correct, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, id) DO NOTHING', u, id, group, String(shown ?? ''), ok ? 1 : 0, now());
    res.json({ correct: ok, feedback });
  }));

  // ---------------------------------------------------------------- card status and saved words
  app.get('/api/cards', requireUser, requireVocab, wrap(async (req, res) => {
    const u = req.user.id;
    await importAll(u);
    // quiz answers count as study: right without peeking -> studied, wrong -> needs revision; the latest one decides
    const auto = {};
    for (const row of (await store.attempts(u)).reverse()) {
      const st = json(row.state, {});
      for (const q of json(row.questions, [])) {
        const s = st[q.index];
        if (!s || !s.first) continue;
        const at = s.first.at || row.updated_at, prev = auto[q.entryId];
        if (prev && prev.at > at) continue;
        const ok = q.format === 'writing' ? !!(s.self && s.self.rated) : s.first.correct === true;
        auto[q.entryId] = { status: ok && !s.assisted ? 'studied' : 'revise', at };
      }
    }
    const manual = {};
    for (const r of await store.all('SELECT card, status, updated_at FROM card_status WHERE user_id = ?', u)) manual[r.card] = { status: r.status, at: r.updated_at };
    const words = (await store.all('SELECT id, data, created_at FROM my_words WHERE user_id = ? ORDER BY created_at DESC', u)).map((r) => ({ id: r.id, ...json(r.data, {}), at: r.created_at }));
    const mistakes = [...new Set((await store.all("SELECT DISTINCT group_key FROM mistakes WHERE user_id = ? AND source = 'quiz'", u)).map((r) => Number(r.group_key.split(':')[1])))];
    res.json({ manual, auto, words, mistakes });
  }));
  app.put('/api/cards', requireUser, wrap(async (req, res) => {
    const { cards, status } = req.body || {};
    if (!Array.isArray(cards) || cards.length > 300 || !cards.every(goodId) || !['studied', 'revise', 'new'].includes(status)) return fail(res, 400, 'Unknown card status.');
    const t = now();
    for (const c of cards) await store.run('INSERT INTO card_status (user_id, card, status, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, card) DO UPDATE SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at', req.user.id, c, status, t);
    res.json({ saved: cards.length, status, at: t });
  }));
  /** Saves a word from a book. A word that is already in the course vocabulary is linked, not copied. */
  app.post('/api/words', requireUser, requireVocab, wrap(async (req, res) => {
    const b = req.body || {}, lemma = cut(b.lemma, 80).trim();
    if (!lemma || !b.en) return fail(res, 400, 'This word could not be saved.');
    const pos = cut(b.pos, 12), key = `${pos}:${lemma.toLowerCase()}`;
    const known = (await getVocab()).find((e) => (pos === 'noun' ? e.noun === lemma : e.kind !== 'noun' && e.de.split('\n')[0].replace(/\|/g, '').split(/[,(]/)[0].trim() === lemma.replace(/\|/g, '')));
    if (known) return res.json({ existing: true, entryId: known.id });
    const id = Buffer.from(key).toString('base64url').slice(0, 100);
    const data = { lemma, pos, article: b.article ? cut(b.article, 12) : null, plural: b.plural ? cut(b.plural, 90) : null, number: b.number ? cut(b.number, 20) : null, en: cut(b.en, 200), bn: cut(b.bn, 200), pron: cut(b.pron, 120), pronBn: cut(b.pronBn, 120), ex: cut(b.ex, 400), from: cut(b.from, 80) };
    const n = await once('my_words', ['user_id', 'id'], { user_id: req.user.id, id, data: JSON.stringify(data), created_at: now() });
    res.json({ existing: !n, id });
  }));
  app.delete('/api/words/:id', requireUser, wrap(async (req, res) => res.json({ deleted: await store.run('DELETE FROM my_words WHERE user_id = ? AND id = ?', req.user.id, req.params.id) })));

  // ---------------------------------------------------------------- books: drawings, typed answers, finished pages
  const page = (req) => { const b = BOOKS[req.params.book], p = Number(req.params.page); return b && Number.isInteger(p) && p >= 1 && p <= 400 ? { book: b.id, page: p } : null; };
  app.get('/api/books/:book', requireUser, wrap(async (req, res) => {
    if (!BOOKS[req.params.book]) return fail(res, 404, 'Unknown book.');
    const rows = await store.all('SELECT page, done_at, updated_at FROM book_pages WHERE user_id = ? AND book = ?', req.user.id, req.params.book);
    const subs = await store.all('SELECT page, COUNT(*) AS n FROM submissions WHERE user_id = ? AND book = ? GROUP BY page', req.user.id, req.params.book);
    res.json({ pages: rows.map((r) => ({ page: Number(r.page), doneAt: r.done_at, updatedAt: r.updated_at })), submissions: subs.map((r) => ({ page: Number(r.page), n: Number(r.n) })) });
  }));
  app.get('/api/books/:book/:page', requireUser, wrap(async (req, res) => {
    const p = page(req);
    if (!p) return fail(res, 404, 'Unknown page.');
    const r = (await store.all('SELECT data, rev, done_at, updated_at FROM book_pages WHERE user_id = ? AND book = ? AND page = ?', req.user.id, p.book, p.page))[0];
    const subs = await store.all('SELECT id, exercise, data, created_at FROM submissions WHERE user_id = ? AND book = ? AND page = ? ORDER BY created_at ASC', req.user.id, p.book, p.page);
    res.json({ data: r ? json(r.data, {}) : {}, rev: r ? Number(r.rev) : 0, doneAt: r ? r.done_at : null, submissions: subs.map((s) => ({ id: s.id, exercise: s.exercise, at: s.created_at, ...json(s.data, {}) })) });
  }));
  app.put('/api/books/:book/:page', requireUser, wrap(async (req, res) => {
    const p = page(req);
    if (!p) return fail(res, 404, 'Unknown page.');
    const text = JSON.stringify(req.body.data || {});
    if (text.length > 1_500_000) return fail(res, 413, 'There is too much drawing on this page to save. Erase some of it and try again.');
    const cur = (await store.all('SELECT rev FROM book_pages WHERE user_id = ? AND book = ? AND page = ?', req.user.id, p.book, p.page))[0];
    const rev = cur ? Number(cur.rev) : 0;
    if (Number(req.body.rev || 0) !== rev) return res.status(409).json({ error: 'This page was changed on another device. Reload it to see the newer version.', rev });
    await store.run('INSERT INTO book_pages (user_id, book, page, data, rev, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, book, page) DO UPDATE SET data = EXCLUDED.data, rev = EXCLUDED.rev, updated_at = EXCLUDED.updated_at', req.user.id, p.book, p.page, text, rev + 1, now());
    res.json({ rev: rev + 1 });
  }));
  app.put('/api/books/:book/:page/done', requireUser, wrap(async (req, res) => {
    const p = page(req);
    if (!p) return fail(res, 404, 'Unknown page.');
    const t = now(), done = !!req.body.done;
    await store.run('INSERT INTO book_pages (user_id, book, page, data, rev, done_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?) ON CONFLICT (user_id, book, page) DO UPDATE SET done_at = CASE WHEN EXCLUDED.done_at IS NULL THEN NULL ELSE COALESCE(book_pages.done_at, EXCLUDED.done_at) END', req.user.id, p.book, p.page, '{}', done ? t : null, t);
    res.json({ done, chapter: chapterOfPage(p.book, p.page) });
  }));
  app.post('/api/submissions', requireUser, wrap(async (req, res) => {
    const b = req.body || {};
    if (!goodId(b.id) || !BOOKS[b.book] || !Number.isInteger(b.page) || !goodId(b.exercise)) return fail(res, 400, 'This answer could not be saved.');
    const text = JSON.stringify({ items: (b.items || []).slice(0, 60), readText: cut(b.readText, 4000), result: b.result || null, basis: cut(b.basis, 20), hasDrawing: !!b.hasDrawing });
    if (text.length > 400_000) return fail(res, 413, 'This answer is too long to save.');
    const n = await once('submissions', ['user_id', 'id'], { user_id: req.user.id, id: b.id, book: b.book, page: b.page, exercise: b.exercise, data: text, created_at: now() });
    res.json({ saved: n ? 1 : 0 });
  }));

  // ---------------------------------------------------------------- AI
  const send = (res, p) => p.then((r) => res.json(r)).catch((e) => { if (e.expose) return res.status(e.status).json({ error: e.message, ai: true, until: e.until }); throw e; });
  const who = async (req) => ({ id: req.user.id, trusted: await books.trusted(req.user), country: req.headers['x-vercel-ip-country'] });
  /** The page a request is about. An attached page is read on the server, so nobody can change what other readers see; a learner's own PDF is sent along and kept for them alone. */
  async function pageOf(req, need = true) {
    const b = req.body || {}, page = Number(b.page), book = BOOKS[b.book];
    if (!book || !Number.isInteger(page) || page < -20 || page > 400) return null;
    const name = `${book.name}, page ${page}`;
    if (b.own) { const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]{1,3000000})$/.exec(String(b.image || '')); return { name, where: `u${req.user.id}:${crypto.createHash('sha256').update(String(b.own)).digest('hex').slice(0, 16)}:${page}`, text: cut(b.text, 8000), image: m && { image: { type: `image/${m[1]}`, data: m[2] } } }; }
    if (!await books.mayRead(req.user)) return null;
    const p = need && await books.page(b.book, page); if (need && !p) return null;
    return { name, where: `${b.book}:${page}`, ...(p || {}) };
  }
  const aboutPage = (fn, need) => wrap(async (req, res) => { const p = await pageOf(req, need); if (!p) return fail(res, 404, 'This page is not available for the AI.'); const w = await who(req); if (req.body.redo || req.body.prepare) { if (!isAdmin(req.user)) return fail(res, 403, 'Only the site owner can do this.'); w.preparing = true; } await send(res, fn(w, p, req.body)); });
  app.get('/api/ai', requireUser, wrap(async (req, res) => res.json(ai.status(await who(req)))));
  app.post('/api/ai/test', requireUser, wrap(async (req, res) => (isAdmin(req.user) ? send(res, ai.test(await who(req))) : fail(res, 403, 'Only the site owner can do this.'))));
  app.post('/api/ai/saved', requireUser, aboutPage((w, p) => ai.savedPage(p.where), false));
  app.post('/api/ai/page', requireUser, aboutPage((w, p, b) => ai.explainPage(w, p.where, { ...p, redo: !!b.redo })));
  app.post('/api/ai/exercises', requireUser, aboutPage((w, p, b) => ai.explainExercises(w, p.where, { ...p, list: b.list, redo: !!b.redo })));
  app.post('/api/ai/chat', requireUser, aboutPage((w, p, b) => ai.chat(w, { ...p, question: b.question, about: b.about, history: b.history, lang: b.lang })));
  app.get('/api/ai/ready', requireUser, wrap(async (req, res) => (isAdmin(req.user) ? res.json(await ai.readyPages()) : fail(res, 403, 'Only the site owner can see this.'))));
  app.post('/api/ai/explain', requireUser, wrap(async (req, res) => send(res, ai.explain(await who(req), Array.isArray(req.body.sentences) ? req.body.sentences : []))));
  app.post('/api/ai/grade', requireUser, wrap(async (req, res) => send(res, ai.grade(await who(req), req.body || {}))));
  app.post('/api/ai/read', requireUser, wrap(async (req, res) => send(res, ai.read(await who(req), req.body.image))));
  app.post('/api/ai/hint', requireUser, wrap(async (req, res) => send(res, ai.hint(await who(req), req.body || {}))));

  // ---------------------------------------------------------------- listening: which recording belongs to which exercise
  app.get('/api/listening', requireUser, wrap(async (req, res) => res.json((await store.all('SELECT id, data, updated_at FROM listening WHERE user_id = ? ORDER BY id', req.user.id)).map((r) => ({ id: r.id, ...json(r.data, {}), updatedAt: r.updated_at })))));
  app.put('/api/listening/:id', requireUser, wrap(async (req, res) => {
    const text = JSON.stringify(req.body || {});
    if (!goodId(req.params.id) || text.length > 60_000) return fail(res, 400, 'This recording could not be saved.');
    await store.run('INSERT INTO listening (user_id, id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at', req.user.id, req.params.id, text, now());
    res.json({ ok: true });
  }));
  app.delete('/api/listening/:id', requireUser, wrap(async (req, res) => res.json({ deleted: await store.run('DELETE FROM listening WHERE user_id = ? AND id = ?', req.user.id, req.params.id) })));

  // ---------------------------------------------------------------- plan, focus time and calendar
  app.get('/api/plan', requireUser, wrap(async (req, res) => {
    const u = req.user.id, r = (await store.all('SELECT data FROM study_plan WHERE user_id = ?', u))[0];
    const tasks = await store.all('SELECT id, status, data, done_at FROM study_tasks WHERE user_id = ?', u);
    const pages = await store.all('SELECT book, page, done_at FROM book_pages WHERE user_id = ? AND done_at IS NOT NULL', u);
    res.json({ settings: r ? json(r.data, null) : null, tasks: tasks.map((t) => ({ id: t.id, status: t.status, doneAt: t.done_at, ...json(t.data, {}) })), pages: pages.map((p) => ({ book: p.book, page: Number(p.page), at: p.done_at })) });
  }));
  app.put('/api/plan', requireUser, wrap(async (req, res) => {
    const b = req.body || {}, day = /^\d{4}-\d{2}-\d{2}$/;
    if (!day.test(b.start || '') || !day.test(b.target || '') || !Array.isArray(b.days) || !b.days.length || !b.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return fail(res, 400, 'Choose a finish date and at least one study day.');
    const minutes = Math.round(Number(b.minutes));
    if (!(minutes >= 10 && minutes <= 600)) return fail(res, 400, 'Daily study time must be between 10 and 600 minutes.');
    const data = { start: b.start, target: b.target, minutes, days: [...new Set(b.days)].sort(), from: Math.min(12, Math.max(1, Number(b.from) || 1)), areas: ['kb', 'ub', 'hoeren', 'vocab', 'fehler'].filter((a) => !b.areas || b.areas.includes(a)) };
    await store.run('INSERT INTO study_plan (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at', req.user.id, JSON.stringify(data), now());
    res.json(data);
  }));
  app.put('/api/plan/tasks/:id', requireUser, wrap(async (req, res) => {
    const b = req.body || {}, id = req.params.id;
    if (!goodId(id) || !['todo', 'done', 'skipped', 'deleted'].includes(b.status)) return fail(res, 400, 'This task could not be saved.');
    const old = (await store.all('SELECT status, data, done_at FROM study_tasks WHERE user_id = ? AND id = ?', req.user.id, id))[0];
    const data = { ...(old ? json(old.data, {}) : {}) };
    if (b.day !== undefined) data.day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : null;
    if (b.title !== undefined) data.title = cut(b.title, 160);
    if (b.minutes !== undefined) data.minutes = Math.min(600, Math.max(1, Math.round(Number(b.minutes) || 10)));
    if (b.area !== undefined) data.area = cut(b.area, 10);
    const doneAt = b.status === 'done' ? (old && old.done_at) || now() : null;
    await store.run('INSERT INTO study_tasks (user_id, id, status, data, done_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data, done_at = EXCLUDED.done_at, updated_at = EXCLUDED.updated_at', req.user.id, id, b.status, JSON.stringify(data), doneAt, now());
    res.json({ id, status: b.status, doneAt, ...data });
  }));
  app.post('/api/focus', requireUser, wrap(async (req, res) => {
    const b = req.body || {}, seconds = Math.round(Number(b.seconds)), t = Date.parse(b.startedAt);
    if (!goodId(b.id) || !['focus', 'short', 'long'].includes(b.kind) || !(seconds >= 1 && seconds <= 6 * 3600) || !Number.isFinite(t)) return fail(res, 400, 'This focus session could not be saved.');
    const n = await once('focus_sessions', ['user_id', 'id'], { user_id: req.user.id, id: b.id, kind: b.kind, started_at: new Date(t).toISOString(), seconds, target: cut(b.target, 120), created_at: now() });
    res.json({ saved: n ? 1 : 0 });
  }));
  app.get('/api/calendar', requireUser, wrap(async (req, res) => {
    const u = req.user.id, tz = Math.max(-840, Math.min(840, Math.round(Number(req.query.tz) || 0)));
    const days = {}, on = (iso) => { const k = new Date(Date.parse(iso) - tz * 60000).toISOString().slice(0, 10); return (days[k] ||= { answers: 0, tasks: [], pages: [], focus: 0, breaks: 0, sessions: 0, reviews: 0, submissions: 0 }); };
    for (const r of await store.attempts(u)) for (const s of Object.values(json(r.state, {}))) if (s.first && Number.isFinite(Date.parse(s.first.at))) on(s.first.at).answers++;
    for (const r of await store.all("SELECT id, data, done_at FROM study_tasks WHERE user_id = ? AND status = 'done' AND done_at IS NOT NULL", u)) on(r.done_at).tasks.push({ id: r.id, title: json(r.data, {}).title || '' });
    for (const r of await store.all('SELECT book, page, done_at FROM book_pages WHERE user_id = ? AND done_at IS NOT NULL', u)) on(r.done_at).pages.push({ book: r.book, page: Number(r.page) });
    for (const r of await store.all('SELECT kind, started_at, seconds FROM focus_sessions WHERE user_id = ?', u)) { const d = on(r.started_at); if (r.kind === 'focus') { d.focus += Number(r.seconds); d.sessions++; } else d.breaks += Number(r.seconds); }
    for (const r of await store.all('SELECT created_at FROM mistake_reviews WHERE user_id = ?', u)) on(r.created_at).reviews++;
    for (const r of await store.all('SELECT created_at FROM submissions WHERE user_id = ?', u)) on(r.created_at).submissions++;
    res.json({ days });
  }));
}
