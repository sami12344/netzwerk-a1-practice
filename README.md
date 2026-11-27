# Netzwerk A1 Practice · German · বাংলা · English

A vocabulary trainer for the 1,976 entries of the *Netzwerk neu A1* glossary, built for Bengali-speaking learners.
Each entry has its article and plural, an English-spelling pronunciation, the meaning in Bangladeshi Bengali and English,
a usage note, a German example sentence and audio. Learners sign in with Google, take tests on any number range,
reveal answers one question at a time, and keep their scores and progress across devices.

**Live site:** <https://netzwerk-a1-practice.vercel.app> (sign in with Google)

> **About the vocabulary data.** The word list is derived from the *Netzwerk neu A1* glossary (© Ernst Klett Sprachen GmbH), which may be copied for one's own learning and teaching. It is therefore **not** included in this public repository. The site loads it from its private database after the owner uploads it (see [data/README.md](data/README.md)).

## Features

- **Study cards** for every numbered entry (#0001–#1976): German with article and plural, pronunciation, বাংলা অর্থ, English meaning, usage note, example sentence and 🔊 audio.
- **Tests by range:** *From … To …*, *Starting word … Number of words …*, or blocks of 30 (the last block is 1951–1976, 26 words). The range and question count are shown before you start, and invalid input is explained.
- **Four formats:**
  - **Multiple choice:** meaning, German expression or article, with four distinct options and exactly one correct.
  - **Short answer:** article feedback; contrasts such as *sie/Sie* and *schon/schön* are preserved.
  - **Writing:** model sentence plus a 3-point self-check.
  - **Mixed.**
- **Individual reveals:** each question has its own *Show answer*. Revealing before answering marks the question **assisted**, and that flag survives hiding the answer or refreshing. The first committed answer is the one scored.
- **Results:** points earned / objective questions, the percentage, and a separate self-assessed writing subtotal. A numbered question review keeps its own reveals. **Retry this test** uses identical prompts; **Continue with the next words** moves on.
- **Progress dashboard:** tests completed, entries practised / 1,976, entries learned / 1,976, chapter progress, dated scores and the next range to practise. *Learned* means two correct unaided answers on two different completed tests.
- **Google sign-in** with server-side ID-token verification, HttpOnly session cookies, and per-user ownership checks on every query. Autosave and **Resume** after a refresh or a new sign-in.
- Works on phones and desktops, in light and dark mode.

## How it works

| Part | Technology |
|---|---|
| Frontend | Plain HTML/CSS/JavaScript single-page app in `public/` (no build step) |
| Test rules | `public/engine.js`, a shared ES module used by the browser **and** the server, so the score you see is the score that is saved |
| Backend | Express (`server/server.js`), deployed on Vercel as one serverless function (`api/index.js`) |
| Database | PostgreSQL in production (Neon via the Vercel Marketplace); Node's built-in SQLite locally (`server/store.js`) |
| Auth | Google Identity Services button → ID token verified with `google-auth-library` → opaque session token (only its hash is stored) |
| Audio | Google Translate speech links (German), with the browser's German voice as a fallback |

## Repository layout

```
api/index.js                 Vercel entry point (wraps the Express app)
server/server.js             routes: auth, vocabulary, attempts, dashboard, owner upload
server/store.js              SQLite and PostgreSQL storage (same interface)
public/                      index.html, app.js, engine.js, styles.css
test/journey.test.js         API and rule tests (run against SQLite and an in-memory Postgres)
data/README.md               where the private vocabulary dataset goes
scripts/build-dataset/       Python pipeline: glossary PDF → dataset, Excel workbook, printable PDF
docs/                        verification report and pronunciation key
vercel.json                  static output, rewrites, headers
.env.example                 environment variable names
```

## Run locally

Requires **Node.js 22.13+** (tested on Node 24).

```powershell
npm ci
copy .env.example .env
# put your own vocab.json into data\ and edit .env (for a quick local try: NODE_ENV=development, ALLOW_DEV_LOGIN=1)
npm run dev
```

Open <http://localhost:3000>. Without `DATABASE_URL` the app stores data in `data/app.db` (SQLite).

## Tests

```powershell
npm test
```

16 tests cover:
- the full learner journey on both storage back ends (1–30 at 24/30 = 80% → retry 30/30 → 24 learned → 31–60 → 60 practised)
- one-word and final partial ranges, and invalid input
- every format, with multiple-choice checks over all 1,976 entries
- individual reveals, the permanent assisted flag, and resume
- signing in again on another device, and isolation between learners
- CSRF protection and Google token rejection
- the owner-only dataset upload

The tests need `data/vocab.json`; without it they are skipped.

## Deploy on Vercel

1. **Import** this GitHub repository in Vercel (framework preset *Other*; `vercel.json` sets everything else).
2. **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`; tables are created automatically on first request.
3. **Google OAuth client** (Google Cloud Console → APIs & Services):
   - Configure the OAuth consent screen (External; scopes `openid`, `email`, `profile`).
   - Create an OAuth client ID of type **Web application**, with **Authorized JavaScript origins** `https://<your-project>.vercel.app` (plus `http://localhost:3000` and `http://localhost` for local use). No redirect URI or client secret is needed.
4. **Environment variables** (Settings → Environment Variables): `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (your Google address), and optionally `ALLOWED_EMAILS`.
5. **Redeploy**, sign in with the owner account, open **Owner** and upload `vocab.json`.

## Environment variables

| Name | Needed | Meaning |
|---|---|---|
| `GOOGLE_CLIENT_ID` | yes | OAuth Web client ID (public value) |
| `DATABASE_URL` / `POSTGRES_URL` | production | PostgreSQL connection string (added by the Neon integration). Without it, SQLite is used |
| `ADMIN_EMAILS` | yes | Comma-separated Google addresses allowed to upload the dataset |
| `ALLOWED_EMAILS` | optional | Restrict sign-in to these addresses (empty = any Google account) |
| `SESSION_SECRET` | optional | Salt for hashing session tokens; if unset, a random one is generated once and stored in the database |
| `SESSION_DAYS` | optional | Session length in days (default 30) |
| `DATABASE_PATH` | local | SQLite file (default `data/app.db`) |
| `ALLOW_DEV_LOGIN` | local only | `1` shows a test sign-in when `NODE_ENV` is not `production` |

## Related outputs

The same numbered dataset also produces an Excel workbook (seven study columns plus a Verification tab) and a 263-page printable A4 PDF of study cards. Those files contain the glossary content and are kept privately. How everything was checked is in [docs/verification-report.md](docs/verification-report.md).

## Credits

Vocabulary source: *Netzwerk neu A1* Glossar Deutsch–Englisch, © Ernst Klett Sprachen GmbH, Stuttgart 2020. The Bengali meanings, pronunciation guides, usage notes and most example sentences were written with AI assistance and checked automatically and by hand; they have not been reviewed by a native-speaker teacher.
