// Storage layer with two interchangeable back ends:
//   * SQLite (Node's built-in node:sqlite) for local use and tests
//   * PostgreSQL (e.g. Neon via the Vercel Marketplace) when DATABASE_URL / POSTGRES_URL is set
// Every attempt query takes the owner's user id, so ownership is enforced in the data layer itself.
import fs from 'node:fs';
import path from 'node:path';

const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, google_sub TEXT NOT NULL UNIQUE, email TEXT, name TEXT, picture TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, range_from INTEGER NOT NULL, range_to INTEGER NOT NULL,
  mode TEXT NOT NULL, questions TEXT NOT NULL, state TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL, result TEXT, retry_of TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, finished_at TEXT);
CREATE INDEX IF NOT EXISTS attempts_user_status ON attempts(user_id, status, created_at);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS files (
  name TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL,
  meta TEXT NOT NULL DEFAULT '{}', data TEXT NOT NULL, uploaded_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS prefs (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at TEXT NOT NULL);
`;

const PG_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT, name TEXT, picture TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, range_from INTEGER NOT NULL, range_to INTEGER NOT NULL,
     mode TEXT NOT NULL, questions TEXT NOT NULL, state TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL, result TEXT, retry_of TEXT,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, finished_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS attempts_user_status ON attempts(user_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL,
     meta TEXT NOT NULL DEFAULT '{}', data TEXT NOT NULL, uploaded_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS prefs (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
];

// Study features (books, mistakes, plan, focus time). Same SQL for both back ends; only ever added to, never altered or dropped,
// so opening an existing database keeps every record in it.
const USER = 'user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE';
const STUDY_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS card_status (${USER}, card TEXT NOT NULL, status TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, card))`,
  `CREATE TABLE IF NOT EXISTS my_words (${USER}, id TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS mistakes (${USER}, source_ref TEXT NOT NULL, group_key TEXT NOT NULL, source TEXT NOT NULL, chapter INTEGER, kind TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, source_ref))`,
  `CREATE INDEX IF NOT EXISTS mistakes_group ON mistakes(user_id, group_key)`,
  `CREATE TABLE IF NOT EXISTS mistake_groups (${USER}, group_key TEXT NOT NULL, status TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, group_key))`,
  `CREATE TABLE IF NOT EXISTS mistake_reviews (${USER}, id TEXT NOT NULL, group_key TEXT NOT NULL, answer TEXT NOT NULL, correct INTEGER NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS book_pages (${USER}, book TEXT NOT NULL, page INTEGER NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL, done_at TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, book, page))`,
  `CREATE TABLE IF NOT EXISTS submissions (${USER}, id TEXT NOT NULL, book TEXT NOT NULL, page INTEGER NOT NULL, exercise TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS ai_cache (key TEXT PRIMARY KEY, kind TEXT NOT NULL, model TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ai_usage (user_id INTEGER NOT NULL, day TEXT NOT NULL, calls INTEGER NOT NULL, PRIMARY KEY (user_id, day))`,
  `CREATE TABLE IF NOT EXISTS study_plan (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS study_tasks (${USER}, id TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, done_at TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS focus_sessions (${USER}, id TEXT NOT NULL, kind TEXT NOT NULL, started_at TEXT NOT NULL, seconds INTEGER NOT NULL, target TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
  `CREATE TABLE IF NOT EXISTS listening (${USER}, id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (user_id, id))`,
];

// Attached books: page pictures and their checked words. The binary type is the only difference between the back ends.
const bookSchema = (bin) => `CREATE TABLE IF NOT EXISTS book_files (book TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, data ${bin} NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (book, name))`;

const ATTEMPT_COLS = 'id, user_id, range_from, range_to, mode, questions, state, status, result, retry_of, created_at, updated_at, finished_at';

// ------------------------------------------------------------------ SQLite
export async function openSqliteStore(file) {
  const { DatabaseSync } = await import('node:sqlite');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SQLITE_SCHEMA);
  for (const sql of [...STUDY_SCHEMA, bookSchema('BLOB')]) db.exec(sql);
  const one = (sql, ...a) => db.prepare(sql).get(...a) || null;
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  return {
    kind: 'sqlite',
    async all(sql, ...a) { return all(sql, ...a); },
    async run(sql, ...a) { return Number(run(sql, ...a).changes); },
    async getSetting(k) { const r = one('SELECT value FROM settings WHERE key = ?', k); return r ? r.value : null; },
    async setSetting(k, v) { run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, v); },
    async addSettingIfMissing(k, v) { run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', k, v); return this.getSetting(k); },
    async userBySub(sub) { return one('SELECT * FROM users WHERE google_sub = ?', sub); },
    async userById(id) { return one('SELECT * FROM users WHERE id = ?', id); },
    async insertUser(u) {
      const r = run('INSERT INTO users (google_sub, email, name, picture, created_at) VALUES (?,?,?,?,?)', u.sub, u.email, u.name, u.picture, u.created_at);
      return one('SELECT * FROM users WHERE id = ?', Number(r.lastInsertRowid));
    },
    async updateUser(id, u) { run('UPDATE users SET email = ?, name = ?, picture = ? WHERE id = ?', u.email, u.name, u.picture, id); return one('SELECT * FROM users WHERE id = ?', id); },
    async insertSession(h, userId, created, expires) { run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)', h, userId, created, expires); },
    async userBySession(h, now) { return one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', h, now); },
    async deleteSession(h) { run('DELETE FROM sessions WHERE token_hash = ?', h); },
    async insertAttempt(a) {
      run(`INSERT INTO attempts (id, user_id, range_from, range_to, mode, questions, state, status, retry_of, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        a.id, a.user_id, a.range_from, a.range_to, a.mode, a.questions, a.state, a.status, a.retry_of, a.created_at, a.updated_at);
    },
    async attempt(id, userId) { return one(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE id = ? AND user_id = ?`, String(id), userId); },
    async attempts(userId, status) {
      return status ? all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = ? AND status = ? ORDER BY created_at DESC`, userId, status)
        : all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = ? ORDER BY created_at DESC`, userId);
    },
    async completedAsc(userId) { return all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = ? AND status = 'completed' ORDER BY finished_at ASC`, userId); },
    async saveState(id, userId, state, now) { return Number(run("UPDATE attempts SET state = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'in_progress'", state, now, id, userId).changes); },
    async finish(id, userId, state, result, now) {
      return Number(run("UPDATE attempts SET state = ?, result = ?, status = 'completed', finished_at = ?, updated_at = ? WHERE id = ? AND user_id = ? AND status = 'in_progress'",
        state, result, now, now, id, userId).changes);
    },
    async listFiles() { return all('SELECT name, title, kind, mime, size, meta, uploaded_at FROM files ORDER BY name'); },
    async getPrefs(userId) { const r = one('SELECT data FROM prefs WHERE user_id = ?', userId); return r ? r.data : null; },
    async putPrefs(userId, data, now) { run('INSERT INTO prefs (user_id, data, updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at', userId, data, now); },
    async getFile(name) { return one('SELECT * FROM files WHERE name = ?', name); },
    async putFile(f) {
      run(`INSERT INTO files (name, title, kind, mime, size, meta, data, uploaded_at) VALUES (?,?,?,?,?,?,?,?)
           ON CONFLICT(name) DO UPDATE SET title = excluded.title, kind = excluded.kind, mime = excluded.mime, size = excluded.size,
           meta = excluded.meta, data = excluded.data, uploaded_at = excluded.uploaded_at`, f.name, f.title, f.kind, f.mime, f.size, f.meta, f.data, f.uploaded_at);
    },
    async deleteFile(name) { return Number(run('DELETE FROM files WHERE name = ?', name).changes); },
    async listBookFiles(book) { return all('SELECT name, size, updated_at FROM book_files WHERE book = ? ORDER BY name', book); },
    async getBookFile(book, name) { return one('SELECT data FROM book_files WHERE book = ? AND name = ?', book, name); },
    async putBookFile(f) { run('INSERT INTO book_files (book, name, size, data, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(book, name) DO UPDATE SET size = excluded.size, data = excluded.data, updated_at = excluded.updated_at', f.book, f.name, f.size, f.data, f.updated_at); },
    async deleteBook(book) { return Number(run('DELETE FROM book_files WHERE book = ?', book).changes); },
    async deleteDraft(id, userId) { return Number(run("DELETE FROM attempts WHERE id = ? AND user_id = ? AND status = 'in_progress'", String(id), userId).changes); },
  };
}

// ------------------------------------------------------------------ PostgreSQL
export async function openPgStore(poolOrUrl) {
  let pool = poolOrUrl;
  if (typeof poolOrUrl === 'string') {
    const pg = (await import('pg')).default;
    const local = /localhost|127\.0\.0\.1/.test(poolOrUrl);
    pool = new pg.Pool({ connectionString: poolOrUrl, max: 3, idleTimeoutMillis: 10000, ssl: local ? false : { rejectUnauthorized: false } });
  }
  for (const sql of [...PG_SCHEMA, ...STUDY_SCHEMA, bookSchema('BYTEA')]) await pool.query(sql);
  const one = async (sql, a = []) => (await pool.query(sql, a)).rows[0] || null;
  const all = async (sql, a = []) => (await pool.query(sql, a)).rows;
  const run = async (sql, a = []) => (await pool.query(sql, a)).rowCount;
  return {
    kind: 'postgres',
    async all(sql, ...a) { let i = 0; return all(sql.replace(/\?/g, () => `$${++i}`), a); },
    async run(sql, ...a) { let i = 0; return run(sql.replace(/\?/g, () => `$${++i}`), a); },
    async getSetting(k) { const r = await one('SELECT value FROM settings WHERE key = $1', [k]); return r ? r.value : null; },
    async setSetting(k, v) { await run('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [k, v]); },
    async addSettingIfMissing(k, v) { await run('INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING', [k, v]); return this.getSetting(k); },
    async userBySub(sub) { return one('SELECT * FROM users WHERE google_sub = $1', [sub]); },
    async userById(id) { return one('SELECT * FROM users WHERE id = $1', [id]); },
    async insertUser(u) {
      return one('INSERT INTO users (google_sub, email, name, picture, created_at) VALUES ($1,$2,$3,$4,$5) RETURNING *', [u.sub, u.email, u.name, u.picture, u.created_at]);
    },
    async updateUser(id, u) { return one('UPDATE users SET email = $1, name = $2, picture = $3 WHERE id = $4 RETURNING *', [u.email, u.name, u.picture, id]); },
    async insertSession(h, userId, created, expires) { await run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES ($1,$2,$3,$4)', [h, userId, created, expires]); },
    async userBySession(h, now) { return one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > $2', [h, now]); },
    async deleteSession(h) { await run('DELETE FROM sessions WHERE token_hash = $1', [h]); },
    async insertAttempt(a) {
      await run(`INSERT INTO attempts (id, user_id, range_from, range_to, mode, questions, state, status, retry_of, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [a.id, a.user_id, a.range_from, a.range_to, a.mode, a.questions, a.state, a.status, a.retry_of, a.created_at, a.updated_at]);
    },
    async attempt(id, userId) { return one(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE id = $1 AND user_id = $2`, [String(id), userId]); },
    async attempts(userId, status) {
      return status ? all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC`, [userId, status])
        : all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
    },
    async completedAsc(userId) { return all(`SELECT ${ATTEMPT_COLS} FROM attempts WHERE user_id = $1 AND status = 'completed' ORDER BY finished_at ASC`, [userId]); },
    async saveState(id, userId, state, now) { return run("UPDATE attempts SET state = $1, updated_at = $2 WHERE id = $3 AND user_id = $4 AND status = 'in_progress'", [state, now, id, userId]); },
    async finish(id, userId, state, result, now) {
      return run("UPDATE attempts SET state = $1, result = $2, status = 'completed', finished_at = $3, updated_at = $3 WHERE id = $4 AND user_id = $5 AND status = 'in_progress'",
        [state, result, now, id, userId]);
    },
    async listFiles() { return all('SELECT name, title, kind, mime, size, meta, uploaded_at FROM files ORDER BY name'); },
    async getPrefs(userId) { const r = await one('SELECT data FROM prefs WHERE user_id = $1', [userId]); return r ? r.data : null; },
    async putPrefs(userId, data, now) { await run('INSERT INTO prefs (user_id, data, updated_at) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at', [userId, data, now]); },
    async getFile(name) { return one('SELECT * FROM files WHERE name = $1', [name]); },
    async putFile(f) {
      await run(`INSERT INTO files (name, title, kind, mime, size, meta, data, uploaded_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (name) DO UPDATE SET title = EXCLUDED.title, kind = EXCLUDED.kind, mime = EXCLUDED.mime, size = EXCLUDED.size,
           meta = EXCLUDED.meta, data = EXCLUDED.data, uploaded_at = EXCLUDED.uploaded_at`, [f.name, f.title, f.kind, f.mime, f.size, f.meta, f.data, f.uploaded_at]);
    },
    async deleteFile(name) { return run('DELETE FROM files WHERE name = $1', [name]); },
    async listBookFiles(book) { return all('SELECT name, size, updated_at FROM book_files WHERE book = $1 ORDER BY name', [book]); },
    async getBookFile(book, name) { return one('SELECT data FROM book_files WHERE book = $1 AND name = $2', [book, name]); },
    async putBookFile(f) { await run('INSERT INTO book_files (book, name, size, data, updated_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (book, name) DO UPDATE SET size = EXCLUDED.size, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at', [f.book, f.name, f.size, f.data, f.updated_at]); },
    async deleteBook(book) { return run('DELETE FROM book_files WHERE book = $1', [book]); },
    async deleteDraft(id, userId) { return run("DELETE FROM attempts WHERE id = $1 AND user_id = $2 AND status = 'in_progress'", [String(id), userId]); },
  };
}

export async function openStore(env, root) {
  const url = env.DATABASE_URL || env.POSTGRES_URL || '';
  if (url) return openPgStore(url);
  const file = env.DATABASE_PATH
    ? (env.DATABASE_PATH === ':memory:' || path.isAbsolute(env.DATABASE_PATH) ? env.DATABASE_PATH : path.resolve(root, env.DATABASE_PATH))
    : path.join(root, 'data', 'app.db');
  return openSqliteStore(file);
}
