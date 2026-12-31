// Kursbuch and Übungsbuch kept in the site's private database: page pictures plus the checked words of every page.
// The books are copyrighted, so they are never part of the public code or files. They open by themselves for the site owner
// and for the readers the owner has added; everybody else works with their own PDF.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { BOOKS } from '../public/layout.js';

const NAME = /^(\d{3})\.(webp|json)$/;
const MIME = { webp: 'image/webp', json: 'application/json; charset=utf-8' };
const MAX = 3_800_000; // one request stays below Vercel's 4.5 MB body limit
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** dir: local folder with the same files (data/books), used on your own computer while the database has none. localTest: test learners may read them there. */
export function bookFiles(app, { store, requireUser, isAdmin, wrap, now, env, dir = null, localTest = false }) {
  const fail = (res, code, error) => res.status(code).json({ error });
  const split = (s) => [...new Set(String(s || '').split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
  const fixed = split(env.BOOK_READERS);
  const readers = async () => split(await store.getSetting('book_readers'));
  /** The owner and the readers the owner has added. */
  const trusted = async (u) => isAdmin(u) || (!!u.email && [...fixed, ...await readers()].includes(String(u.email).toLowerCase()));
  const mayRead = async (u) => (localTest && String(u.google_sub || u.sub || '').startsWith('dev:')) || trusted(u);
  const owner = (req, res, next) => (isAdmin(req.user) ? next() : fail(res, 403, 'Only the site owner can do this.'));
  /** Pages of a book that are complete (picture and words), and a version that changes with every upload. */
  const onDisk = (book) => { const d = dir && path.join(dir, book); return d && fs.existsSync(d) ? fs.readdirSync(d).filter((n) => NAME.test(n)).map((name) => { const f = fs.statSync(path.join(d, name)); return { name, size: f.size, updated_at: f.mtime.toISOString() }; }) : []; };
  async function stock(book, disk = true) {
    let rows = await store.listBookFiles(book); if (!rows.length && disk) rows = onDisk(book);
    const have = new Set(rows.map((r) => r.name));
    const pages = [...have].filter((n) => n.endsWith('.webp') && have.has(n.replace('.webp', '.json'))).length;
    return { pages, files: rows.length, bytes: rows.reduce((n, r) => n + Number(r.size), 0), version: rows.reduce((v, r) => (r.updated_at > v ? r.updated_at : v), '').replace(/\D/g, '') };
  }

  const fileOf = async (book, name) => {
    const f = await store.getBookFile(book, name); if (f || !dir) return f;
    const file = path.join(dir, book, name); return fs.existsSync(file) ? { data: fs.readFileSync(file) } : null;
  };

  // which books open by themselves for this learner
  app.get('/api/books', requireUser, wrap(async (req, res) => {
    const ok = await mayRead(req.user), out = {};
    for (const b of Object.keys(BOOKS)) { const s = ok ? await stock(b) : null; out[b] = s && s.pages >= BOOKS[b].pages * 0.9 ? { attached: true, pages: BOOKS[b].pages, version: s.version } : { attached: false }; }
    res.json(out);
  }));
  app.get('/api/books/:book/file/:name', requireUser, wrap(async (req, res) => {
    const m = NAME.exec(req.params.name);
    if (!BOOKS[req.params.book] || !m) return fail(res, 404, 'Unknown page.');
    if (!await mayRead(req.user)) return fail(res, 403, 'This book is not attached to your account. Open your own copy instead.');
    const f = await fileOf(req.params.book, req.params.name);
    if (!f) return fail(res, 404, 'This page has not been uploaded yet.');
    res.setHeader('Content-Type', MIME[m[2]]);
    res.setHeader('Cache-Control', req.query.v ? 'private, max-age=31536000, immutable' : 'private, no-cache');
    res.end(Buffer.from(f.data));
  }));

  // ---------------------------------------------------------------- owner: upload, readers, removal
  app.get('/api/admin/books', requireUser, owner, wrap(async (req, res) => {
    const books = {};
    for (const b of Object.keys(BOOKS)) books[b] = { ...await stock(b, false), expected: BOOKS[b].pages, names: (await store.listBookFiles(b)).map((r) => `${r.name}:${r.size}`) };
    res.json({ books, readers: await readers(), fixed });
  }));
  app.put('/api/admin/books/readers', requireUser, owner, wrap(async (req, res) => {
    const list = split((Array.isArray(req.body.emails) ? req.body.emails : []).join(' ')), bad = list.filter((x) => !EMAIL.test(x));
    if (bad.length) return fail(res, 400, `Not an e-mail address: ${bad[0].slice(0, 80)}`);
    if (list.length > 200) return fail(res, 400, 'The list can hold up to 200 addresses.');
    await store.setSetting('book_readers', list.join(' '));
    res.json({ readers: list });
  }));
  app.put('/api/admin/books/:book/:name', requireUser, owner, express.raw({ type: () => true, limit: MAX }), wrap(async (req, res) => {
    const m = NAME.exec(req.params.name), buf = req.body;
    if (!BOOKS[req.params.book] || !m || Number(m[1]) < 1 || Number(m[1]) > 400) return fail(res, 400, 'Files must be named 001.webp or 001.json.');
    if (!Buffer.isBuffer(buf) || !buf.length) return fail(res, 400, 'The file is empty.');
    if (m[2] === 'webp' ? buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP' : !validPage(buf)) return fail(res, 400, 'The file contents do not match its name.');
    await store.putBookFile({ book: req.params.book, name: req.params.name, size: buf.length, data: buf, updated_at: now() });
    res.json({ ok: true, size: buf.length });
  }));
  app.delete('/api/admin/books/:book', requireUser, owner, wrap(async (req, res) => {
    if (!BOOKS[req.params.book]) return fail(res, 404, 'Unknown book.');
    res.json({ deleted: await store.deleteBook(req.params.book) });
  }));

  return { mayRead, trusted,
    /** Picture and text of one attached page, for the AI. page is the printed page number. */
    async page(book, page) {
      const n = String(page + BOOKS[book].offset).padStart(3, '0'), [pic, words] = await Promise.all([fileOf(book, `${n}.webp`), fileOf(book, `${n}.json`)]);
      if (!pic || !words) return null;
      const lines = new Map(); for (const [text, line] of JSON.parse(Buffer.from(words.data).toString('utf8')).words) lines.set(line, `${lines.has(line) ? `${lines.get(line)} ` : ''}${text}`);
      return { image: { image: { type: 'image/webp', data: Buffer.from(pic.data).toString('base64') } }, text: [...lines.values()].join('\n') };
    } };
}
export function validPage(buf) {
  try { const p = JSON.parse(buf.toString('utf8')); return Array.isArray(p.words) && Array.isArray(p.fields) && p.aspect > 0.3 && p.aspect < 3; } catch { return false; }
}
