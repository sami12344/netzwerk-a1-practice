// Netzwerk neu A1 practice site – Express app (runs locally with `npm start` and on Vercel via api/index.js).
// Auth: Google Identity Services ID token -> verified on the server -> opaque HttpOnly session cookie.
// Every attempt query is filtered by the signed-in user's id (ownership enforced on the backend).
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OAuth2Client } from 'google-auth-library';
import { openStore } from './store.js';
import { studyRoutes } from './study.js';
import { bookFiles } from './books.js';
import { buildTest, mergeState, score, progress, resolveRange, MODES, LANG_CODES, availableLangs } from '../public/engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REQUIRED_FIELDS = ['id', 'page', 'pos', 'chapter', 'chapter_title', 'de', 'pron', 'bn', 'en', 'ctx', 'ex', 'spoken', 'audio', 'kind'];

export function validateVocab(v) {
  if (!Array.isArray(v) || v.length < 1 || v.length > 5000) return 'Expected a JSON array of vocabulary entries.';
  for (let i = 0; i < v.length; i++) {
    const e = v[i];
    if (!e || typeof e !== 'object') return `Entry ${i + 1} is not an object.`;
    for (const f of REQUIRED_FIELDS) if (e[f] === undefined || e[f] === null) return `Entry ${i + 1} is missing "${f}".`;
    if (e.id !== i + 1) return `Entry ${i + 1} has id ${e.id}; ids must run 1, 2, 3 … in order.`;
    if (!String(e.audio).startsWith('https://translate.google.com/translate_tts?')) return `Entry ${e.id} has an unexpected audio URL.`;
  }
  return null;
}

export async function createApp(opts = {}) {
  const env = { ...process.env, ...opts.env };
  const PROD = env.NODE_ENV === 'production';
  const GOOGLE_CLIENT_ID = env.GOOGLE_CLIENT_ID || '';
  const DEV_LOGIN = !PROD && env.ALLOW_DEV_LOGIN === '1';
  const COOKIE_SECURE = PROD || env.COOKIE_SECURE === '1';
  const list = (s) => String(s || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const ALLOWED = list(env.ALLOWED_EMAILS);
  const ADMINS = list(env.ADMIN_EMAILS);
  const SESSION_DAYS = Number(env.SESSION_DAYS || 30);
  const store = opts.store || await openStore(env, ROOT);
  const vocabFile = opts.vocabFile !== undefined ? opts.vocabFile : path.join(ROOT, 'data', 'vocab.json');

  // ---------------------------------------------------------- vocabulary (local file, else database)
  let vocab = null, vocabById = new Map();
  const setVocab = (v) => { vocab = v; vocabById = new Map(v.map((x) => [x.id, x])); };
  async function getVocab() {
    if (vocab) return vocab;
    let text = null;
    if (vocabFile && fs.existsSync(vocabFile)) text = fs.readFileSync(vocabFile, 'utf8');
    else text = await store.getSetting('vocab');
    if (text) setVocab(JSON.parse(text));
    return vocab;
  }

  // ---------------------------------------------------------- session secret (env, else generated once and kept in the database)
  let secret = env.SESSION_SECRET || null;
  const getSecret = async () => (secret ||= await store.addSettingIfMissing('session_secret', crypto.randomBytes(32).toString('hex')));
  const hash = async (t) => crypto.createHash('sha256').update(t + await getSecret()).digest('hex');

  const google = new OAuth2Client(GOOGLE_CLIENT_ID);
  const verifyGoogle = opts.verifyGoogle || (async (credential) => {
    const ticket = await google.verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID });
    return ticket.getPayload();
  });

  const app = express();
  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Content-Security-Policy', [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com/gsi/client",
      "worker-src 'self' blob:",
      "frame-src https://accounts.google.com/gsi/ https://www.youtube-nocookie.com",
      "connect-src 'self' blob: data: https://accounts.google.com/gsi/",
      "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https://*.googleusercontent.com",
      "media-src 'self' https://translate.google.com blob:",
      "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
    ].join('; '));
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // ---------------------------------------------------------- sessions
  const now = () => new Date().toISOString();
  function readCookie(req, name) {
    for (const part of (req.headers.cookie || '').split(';')) {
      const [k, ...v] = part.trim().split('=');
      if (k === name) return decodeURIComponent(v.join('='));
    }
    return null;
  }
  async function setSession(res, userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    const exp = new Date(Date.now() + SESSION_DAYS * 864e5);
    await store.insertSession(await hash(token), userId, now(), exp.toISOString());
    res.setHeader('Set-Cookie', `nw_sess=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${COOKIE_SECURE ? '; Secure' : ''}`);
  }
  async function currentUser(req) {
    const t = readCookie(req, 'nw_sess');
    return t ? store.userBySession(await hash(t), now()) : null;
  }
  const requireUser = wrap(async (req, res, next) => {
    const u = await currentUser(req);
    if (!u) return res.status(401).json({ error: 'Please sign in.' });
    req.user = u;
    next();
  });
  const requireVocab = wrap(async (req, res, next) => {
    if (!(await getVocab())) return res.status(503).json({ error: 'The vocabulary has not been uploaded to this site yet.', vocabMissing: true });
    next();
  });
  const isAdmin = (u) => !!(u && u.email && ADMINS.includes(String(u.email).toLowerCase()));
  // CSRF defence: state-changing API calls must carry a custom header (cannot be sent cross-site without CORS, which is not enabled)
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.get('X-Requested-With') !== 'fetch') {
      return res.status(403).json({ error: 'Missing request header.' });
    }
    next();
  });
  async function upsertUser({ sub, email, name, picture }) {
    const existing = await store.userBySub(sub);
    if (existing) return store.updateUser(existing.id, { email: email || existing.email, name: name || existing.name, picture: picture || existing.picture });
    return store.insertUser({ sub, email: email || null, name: name || null, picture: picture || null, created_at: now() });
  }
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, picture: u.picture, dev: u.google_sub.startsWith('dev:'), admin: isAdmin(u) });

  // ---------------------------------------------------------- auth routes
  app.get('/api/config', wrap(async (req, res) => {
    const v = await getVocab();
    res.json({ googleClientId: GOOGLE_CLIENT_ID, devLogin: DEV_LOGIN, vocabLoaded: !!v, langs: v ? availableLangs(v).map((l) => l.code) : [] });
  }));

  app.post('/api/auth/google', wrap(async (req, res) => {
    if (!GOOGLE_CLIENT_ID && !opts.verifyGoogle) return res.status(500).json({ error: 'GOOGLE_CLIENT_ID is not configured on the server.' });
    let p;
    try { p = await verifyGoogle(String(req.body.credential || '')); } catch { p = null; }
    if (!p || !p.sub) return res.status(401).json({ error: 'Google sign-in could not be verified.' });
    if (p.email_verified === false) return res.status(403).json({ error: 'Google e-mail address is not verified.' });
    if (ALLOWED.length && !ALLOWED.includes(String(p.email || '').toLowerCase())) return res.status(403).json({ error: 'This Google account is not on the allowed list for this site.' });
    const u = await upsertUser({ sub: p.sub, email: p.email, name: p.name, picture: p.picture });
    await setSession(res, u.id);
    res.json({ user: publicUser(u) });
  }));

  if (DEV_LOGIN) {
    // Local testing only: disabled when NODE_ENV=production or ALLOW_DEV_LOGIN is not "1".
    app.post('/api/auth/dev-login', wrap(async (req, res) => {
      const name = String(req.body.name || '').trim().slice(0, 40);
      if (!/^[\w .-]{2,40}$/.test(name)) return res.status(400).json({ error: 'Use 2–40 letters or digits.' });
      const u = await upsertUser({ sub: 'dev:' + name.toLowerCase(), email: null, name: name + ' (test)', picture: null });
      await setSession(res, u.id);
      res.json({ user: publicUser(u) });
    }));
  }

  app.post('/api/auth/logout', wrap(async (req, res) => {
    const t = readCookie(req, 'nw_sess');
    if (t) await store.deleteSession(await hash(t));
    res.setHeader('Set-Cookie', `nw_sess=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${COOKIE_SECURE ? '; Secure' : ''}`);
    res.json({ ok: true });
  }));

  app.get('/api/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

  // vocabulary is served to signed-in learners only (personal-study copy of a copyrighted glossary)
  app.get('/api/vocab', requireUser, requireVocab, (req, res) => res.json(vocab));

  // owner-only upload of the vocabulary dataset into the database (the dataset is not stored in the public repository)
  app.post('/api/admin/vocab', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Only the site owner (ADMIN_EMAILS) can upload the vocabulary.' });
    const err = validateVocab(req.body);
    if (err) return res.status(400).json({ error: err });
    const text = JSON.stringify(req.body);
    await store.setSetting('vocab', text);
    setVocab(req.body);
    res.json({ ok: true, entries: req.body.length });
  }));

  // ---------------------------------------------------------- per-user settings (meaning language, theme, daily goal)
  /** Results of the grammar lessons: lesson -> percent right in the last test. */
  const cleanGram = (g) => { if (!g || typeof g !== 'object' || Array.isArray(g)) return undefined; const e = Object.entries(g).filter(([k, v]) => /^[a-z0-9]{2,16}$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 100).slice(0, 60); return e.length ? Object.fromEntries(e) : undefined; };
  const cleanPrefs = (p = {}) => ({
    lang: LANG_CODES.includes(p.lang) ? p.lang : undefined,
    theme: ['system', 'light', 'dark'].includes(p.theme) ? p.theme : undefined,
    goal: [10, 20, 30, 50, 100].includes(Number(p.goal)) ? Number(p.goal) : undefined,
    gram: cleanGram(p.gram),
  });
  app.get('/api/prefs', requireUser, wrap(async (req, res) => {
    const raw = await store.getPrefs(req.user.id);
    res.json(raw ? JSON.parse(raw) : {});
  }));
  app.put('/api/prefs', requireUser, wrap(async (req, res) => {
    const next = JSON.parse((await store.getPrefs(req.user.id)) || '{}');
    for (const [k, v] of Object.entries(cleanPrefs(req.body))) if (v !== undefined) next[k] = k === 'gram' ? Object.fromEntries(Object.entries({ ...next.gram, ...v }).slice(-60)) : v;
    await store.putPrefs(req.user.id, JSON.stringify(next), now());
    res.json(next);
  }));

  // ---------------------------------------------------------- library (study PDFs and workbook, kept in the private database)
  const MIMES = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  const MAX_FILE = 3_300_000; // decoded bytes; keeps each request and response under Vercel's 4.5 MB body limit
  const fileInfo = (f) => ({ name: f.name, title: f.title, kind: f.kind, mime: f.mime, size: Number(f.size), meta: JSON.parse(f.meta || '{}'), uploadedAt: f.uploaded_at });

  app.get('/api/library', requireUser, wrap(async (req, res) => res.json((await store.listFiles()).map(fileInfo))));

  app.get('/api/library/:name', requireUser, wrap(async (req, res) => {
    const f = await store.getFile(String(req.params.name));
    if (!f) return res.status(404).json({ error: 'File not found.' });
    const buf = Buffer.from(f.data, 'base64');
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Content-Disposition', `${req.query.inline ? 'inline' : 'attachment'}; filename="${f.name}"`);
    res.end(buf);
  }));

  app.post('/api/admin/library', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Only the site owner (ADMIN_EMAILS) can upload files.' });
    const { name, title, kind, meta, data } = req.body || {};
    const ext = String(name || '').split('.').pop();
    if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(String(name || '')) || !MIMES[ext]) return res.status(400).json({ error: 'File name must be lower-case letters, digits, dots or dashes, ending in .pdf or .xlsx.' });
    if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(data)) return res.status(400).json({ error: 'File data must be base64.' });
    const buf = Buffer.from(data, 'base64');
    if (!buf.length || buf.length > MAX_FILE) return res.status(400).json({ error: `Each file must be between 1 byte and ${(MAX_FILE / 1e6).toFixed(1)} MB.` });
    const sig = buf.subarray(0, 4).toString('latin1');
    if ((ext === 'pdf' && sig !== '%PDF') || (ext === 'xlsx' && sig !== 'PK\x03\x04')) return res.status(400).json({ error: 'The file contents do not match its type.' });
    await store.putFile({ name, title: String(title || name).slice(0, 120), kind: String(kind || ext).slice(0, 20), mime: MIMES[ext], size: buf.length,
      meta: JSON.stringify(meta && typeof meta === 'object' ? meta : {}), data, uploaded_at: now() });
    res.json({ ok: true, name, size: buf.length });
  }));

  app.delete('/api/admin/library/:name', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Only the site owner can delete files.' });
    res.json({ deleted: await store.deleteFile(String(req.params.name)) });
  }));

  // ---------------------------------------------------------- attempts
  const load = (row) => row && ({
    id: row.id, from: row.range_from, to: row.range_to, mode: row.mode, status: row.status, retryOf: row.retry_of,
    createdAt: row.created_at, updatedAt: row.updated_at, finishedAt: row.finished_at,
    questions: JSON.parse(row.questions), state: JSON.parse(row.state || '{}'), result: row.result ? JSON.parse(row.result) : null,
  });

  app.post('/api/attempts', requireUser, requireVocab, wrap(async (req, res) => {
    const r = resolveRange(req.body.range || {}, vocab.length);
    if (!r.ok) return res.status(400).json({ error: r.error });
    const mode = String(req.body.mode || '');
    if (!MODES.includes(mode)) return res.status(400).json({ error: 'Choose a test format.' });
    const lang = LANG_CODES.includes(req.body.lang) ? req.body.lang : 'en';
    const questions = buildTest(vocab, r.from, r.to, mode, crypto.randomInt(1, 2 ** 31 - 1), lang);
    const id = crypto.randomUUID();
    const t = now();
    await store.insertAttempt({ id, user_id: req.user.id, range_from: r.from, range_to: r.to, mode, questions: JSON.stringify(questions), state: '{}',
      status: 'in_progress', retry_of: null, created_at: t, updated_at: t });
    res.status(201).json(load(await store.attempt(id, req.user.id)));
  }));

  app.post('/api/attempts/:id/retry', requireUser, wrap(async (req, res) => {
    const src = await store.attempt(req.params.id, req.user.id);
    if (!src) return res.status(404).json({ error: 'Test not found.' });
    const id = crypto.randomUUID();
    const t = now();
    await store.insertAttempt({ id, user_id: req.user.id, range_from: src.range_from, range_to: src.range_to, mode: src.mode, questions: src.questions,
      state: '{}', status: 'in_progress', retry_of: src.id, created_at: t, updated_at: t });
    res.status(201).json(load(await store.attempt(id, req.user.id)));
  }));

  app.get('/api/attempts', requireUser, wrap(async (req, res) => {
    const rows = await store.attempts(req.user.id, req.query.status ? String(req.query.status) : null);
    res.json(rows.map((r) => {
      const a = load(r);
      return { id: a.id, from: a.from, to: a.to, mode: a.mode, status: a.status, retryOf: a.retryOf, createdAt: a.createdAt,
        updatedAt: a.updatedAt, finishedAt: a.finishedAt, questionCount: a.questions.length,
        answered: Object.values(a.state).filter((s) => s.first).length,
        objective: a.result ? a.result.objective : null, writing: a.result ? a.result.writing : null };
    }));
  }));

  app.get('/api/attempts/:id', requireUser, wrap(async (req, res) => {
    const row = await store.attempt(req.params.id, req.user.id);
    if (!row) return res.status(404).json({ error: 'Test not found.' });
    res.json(load(row));
  }));

  // autosave: merge rules keep the first committed answer and make the "assisted" flag permanent
  app.put('/api/attempts/:id/state', requireUser, requireVocab, wrap(async (req, res) => {
    const row = await store.attempt(req.params.id, req.user.id);
    if (!row) return res.status(404).json({ error: 'Test not found.' });
    if (row.status !== 'in_progress') return res.status(409).json({ error: 'This test is already finished.' });
    const a = load(row);
    const merged = mergeState(a.state, req.body.state || {}, a.questions, vocabById);
    await store.saveState(a.id, req.user.id, JSON.stringify(merged), now());
    if (Object.values(merged).some((s) => s.first && s.first.correct === false)) await app.locals.logAttempt(req.user.id, a.id);
    res.json({ state: merged });
  }));

  // finishing is idempotent: a second call returns the stored result instead of creating another completed test
  app.post('/api/attempts/:id/finish', requireUser, requireVocab, wrap(async (req, res) => {
    const row = await store.attempt(req.params.id, req.user.id);
    if (!row) return res.status(404).json({ error: 'Test not found.' });
    const a = load(row);
    if (a.status !== 'completed') {
      const merged = mergeState(a.state, (req.body && req.body.state) || {}, a.questions, vocabById);
      await store.finish(a.id, req.user.id, JSON.stringify(merged), JSON.stringify(score(a.questions, merged)), now());
      await app.locals.logAttempt(req.user.id, a.id);
    }
    res.json(load(await store.attempt(a.id, req.user.id)));
  }));

  app.delete('/api/attempts/:id', requireUser, wrap(async (req, res) => {
    await app.locals.logAttempt(req.user.id, req.params.id); // mistakes stay in the log even when the unfinished test is discarded
    res.json({ deleted: await store.deleteDraft(req.params.id, req.user.id) });
  }));

  app.get('/api/dashboard', requireUser, requireVocab, wrap(async (req, res) => {
    const rows = (await store.completedAsc(req.user.id)).map(load);
    const p = progress(rows, vocab);
    const history = rows.slice().reverse().map((a) => ({ id: a.id, from: a.from, to: a.to, mode: a.mode, finishedAt: a.finishedAt, retryOf: a.retryOf,
      objective: a.result.objective, writing: a.result.writing, questionCount: a.questions.length }));
    const inProgress = (await store.attempts(req.user.id, 'in_progress')).map((r) => ({ id: r.id, from: r.range_from, to: r.range_to, mode: r.mode, updatedAt: r.updated_at }));
    const next = p.firstNew ? { from: p.firstNew, to: Math.min(vocab.length, p.firstNew + 29) } : null;
    // Daily activity (first answers per local day) and XP, across finished and unfinished tests.
    const tz = Math.max(-840, Math.min(840, Math.round(Number(req.query.tz) || 0))); // minutes, as Date#getTimezoneOffset()
    const days = {};
    let xp = 0;
    for (const r of await store.attempts(req.user.id)) {
      const st = JSON.parse(r.state || '{}');
      const qs = JSON.parse(r.questions);
      for (const q of qs) {
        const s = st[q.index];
        if (!s || !s.first || !s.first.at) continue;
        const t = Date.parse(s.first.at);
        if (!Number.isFinite(t)) continue;
        const day = new Date(t - tz * 60000).toISOString().slice(0, 10);
        days[day] = (days[day] || 0) + 1;
        xp += 2;
        if (!s.assisted && (s.first.correct || (q.format === 'writing' && s.self && s.self.rated))) xp += 8;
      }
    }
    const practisedIds = [...new Set(rows.flatMap((a) => a.result.questions.filter((q) => q.practised).map((q) => q.entryId)))];
    res.json({ testsCompleted: rows.length, practised: p.practised, learned: p.learned, total: p.total, chapters: p.chapters, history, inProgress, next,
      days, xp, learnedIds: p.learnedIds, practisedIds,
      learnedRule: 'An entry is learned after two correct unaided answers on two different completed tests. Writing counts only when the sentence was committed before the answer was shown and self-checked 3/3.' });
  }));

  const books = bookFiles(app, { store, requireUser, isAdmin, wrap, now, env, dir: PROD ? null : opts.booksDir !== undefined ? opts.booksDir : path.join(ROOT, 'data', 'books'), localTest: DEV_LOGIN });
  studyRoutes(app, { store, requireUser, requireVocab, wrap, now, env, getVocab, books, isAdmin, aiClient: opts.aiClient, aiFetch: opts.aiFetch, clock: opts.clock });

  app.get(['/healthz', '/api/healthz'], wrap(async (req, res) => res.json({ ok: true, storage: store.kind, vocabLoaded: !!(await getVocab()) })));
  app.use(express.static(path.join(ROOT, 'public'), { extensions: ['html'], maxAge: PROD ? '1h' : 0 }));
  // The app itself lives at / and uses #/ addresses. On Vercel, vercel.json sends every address without a file here, so search engines get a real 404.
  let notFound = '<!doctype html><title>Page not found</title><p>Page not found. <a href="/">Netzwerk A1</a></p>';
  try { notFound = fs.readFileSync(path.join(ROOT, 'public', '404.html'), 'utf8'); } catch { /* the short text above is enough */ }
  app.get(/^\/(?!api\/).*/, (req, res) => res.status(404).type('html').send(notFound));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  });
  app.locals.store = store;
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await createApp();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`Netzwerk A1 practice running on http://localhost:${port}`));
}
