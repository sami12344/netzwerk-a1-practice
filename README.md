# Netzwerk A1 · German vocabulary trainer

A vocabulary trainer for the 1,976 entries of the *Netzwerk neu A1* glossary, with meanings in eight languages:
English, বাংলা, हिन्दी, اردو, العربية, 中文, Türkçe and Español.
Each entry has its article and plural, an English-spelling pronunciation, the meaning, a usage note, a German example
sentence and audio. Learners sign in with Google, flip through cards, take tests on any number range, keep a daily goal
and streak, download chapter PDFs, and keep their scores and progress across devices.

**Live site:** <https://netzwerk-a1-practice.vercel.app> (sign in with Google)

> **About the vocabulary data.** The word list is derived from the *Netzwerk neu A1* glossary (© Ernst Klett Sprachen GmbH), which may be copied for one's own learning and teaching. It is therefore **not** included in this public repository. The site loads it from its private database after the owner uploads it (see [data/README.md](data/README.md)).

## Features

- **Meaning language picker:** English, Bengali, Hindi, Urdu, Arabic (right-to-left), Chinese, Turkish or Spanish. Cards, cues and answer options use the chosen language, with English one line below. The choice is remembered on the device and in the account.
- **Theme that follows the device** (light or dark), with a manual Light/Dark override.
- **Home:** daily goal ring and 7-day chart, streak, XP and level, next words to practise, word of the day and a colour-coded map of the 12 chapters.
- **Learn:** flip cards (Space to flip, arrow keys or swipe to move, L to listen) and a searchable list, per chapter. Articles are colour-coded (der blue, die red, das green, plural purple).
- **Library:** printable chapter PDFs (and optionally the Excel workbook), stored in the private database and uploaded by the owner from the Library page.
- **Study cards** for every numbered entry (#0001–#1976): German with article and plural, pronunciation, meaning, usage note, example sentence and 🔊 audio.
- **Tests by range:** *From … To …*, *Starting word … Number of words …*, or blocks of 30 (the last block is 1951–1976, 26 words). The range and question count are shown before you start, and invalid input is explained.
- **Instant feedback** after each answer, with keyboard shortcuts (1–4, Enter, ← →), umlaut buttons for typing, and a short celebration when the daily goal is reached.
- **Four formats:**
  - **Multiple choice:** meaning, German expression or article, with four distinct options and exactly one correct.
  - **Short answer:** article feedback; contrasts such as *sie/Sie* and *schon/schön* are preserved.
  - **Writing:** model sentence plus a 3-point self-check.
  - **Mixed.**
- **Individual reveals:** each question has its own *Show answer*. Revealing before answering marks the question **assisted**, and that flag survives hiding the answer or refreshing. The first committed answer is the one scored.
- **Results:** points earned / objective questions, the percentage, and a separate self-assessed writing subtotal. A numbered question review keeps its own reveals. **Retry this test** uses identical prompts; **Continue with the next words** moves on.
- **Progress dashboard:** tests completed, entries practised / 1,976, entries learned / 1,976, chapter progress, dated scores and the next range to practise. *Learned* means two correct unaided answers on two different completed tests.
- **Google sign-in** with server-side ID-token verification, HttpOnly session cookies, and per-user ownership checks on every query. Autosave and **Resume** after a refresh or a new sign-in.
- Works on phones (bottom tab bar) and desktops, respects reduced-motion settings.

## How it works

| Part | Technology |
|---|---|
| Frontend | Plain HTML/CSS/JavaScript single-page app in `public/` (no build step); Inter and Space Grotesk from Google Fonts |
| Test rules | `public/engine.js`, a shared ES module used by the browser **and** the server, so the score you see is the score that is saved |
| Backend | Express (`server/server.js`), deployed on Vercel as one serverless function (`api/index.js`) |
| Database | PostgreSQL in production (Neon via the Vercel Marketplace); Node's built-in SQLite locally (`server/store.js`) |
| Auth | Google Identity Services button → ID token verified with `google-auth-library` → opaque session token (only its hash is stored) |
| Audio | Google Translate speech links (German), with the browser's German voice as a fallback |

## Repository layout

```
api/index.js                 Vercel entry point (wraps the Express app)
server/server.js             routes: auth, settings, vocabulary, library, attempts, dashboard, owner uploads
server/store.js              SQLite and PostgreSQL storage (same interface)
public/                      index.html, app.js, engine.js (shared test rules + languages), styles.css, boot.js, privacy.html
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

20 tests cover:
- the full learner journey on both storage back ends (1–30 at 24/30 = 80% → retry 30/30 → 24 learned → 31–60 → 60 practised)
- one-word and final partial ranges, and invalid input
- every format, with multiple-choice checks over all 1,976 entries
- individual reveals, the permanent assisted flag, and resume
- signing in again on another device, and isolation between learners
- CSRF protection and Google token rejection
- the owner-only dataset upload and library uploads
- per-user settings, the meaning language on questions, and four distinct options in every language

The tests need `data/vocab.json`; without it they are skipped.

## Deploy on Vercel

1. **Import** this GitHub repository in Vercel (framework preset *Other*; `vercel.json` sets everything else).
2. **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`; tables are created automatically on first request.
3. **Google OAuth client** (Google Cloud Console → APIs & Services):
   - Configure the OAuth consent screen (External; scopes `openid`, `email`, `profile`).
   - Create an OAuth client ID of type **Web application**, with **Authorized JavaScript origins** `https://<your-project>.vercel.app` (plus `http://localhost:3000` and `http://localhost` for local use). No redirect URI or client secret is needed.
4. **Environment variables** (Settings → Environment Variables): `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (your Google address), and optionally `ALLOWED_EMAILS`.
5. **Redeploy**, sign in with the owner account, open **Owner tools** (avatar → Settings) and upload `vocab.json`, then open **Library** and upload the chapter PDFs (each under 3.3 MB; add `meta.json` in the same selection for titles and page counts).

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

Vocabulary source: *Netzwerk neu A1* Glossar Deutsch–Englisch, © Ernst Klett Sprachen GmbH, Stuttgart 2020. The meanings in Bengali, Hindi, Urdu, Arabic, Chinese, Turkish and Spanish, the pronunciation guides, usage notes and most example sentences were written with AI assistance and checked automatically; they have not been reviewed by native-speaker teachers.
