<p align="center"><img src="docs/images/banner.svg" alt="Netzwerk A1: German vocabulary trainer" width="100%"></p>

<p align="center"><b>A study companion for the German A1 textbook <i>Netzwerk neu</i>: every word explained, every mistake remembered, every day planned.</b></p>

<p align="center">
  <a href="https://netzwerk-a1-practice.vercel.app"><b>Open the live site</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#contributing">Contribute</a>
</p>

![Home page with today's tasks, study areas and the daily goal](docs/images/home.jpg)

## Why this exists

The printed glossary of *Netzwerk neu A1* is a list: German on the left, English on the right. It is correct and complete, and it still leaves a beginner alone with the hard part.

| What the printed list cannot do | What this project adds |
|---|---|
| It explains German in English only | Meanings in eight languages: English, বাংলা, हिन्दी, اردو, العربية, 中文, Türkçe, Español |
| It does not say how a word sounds | Audio for every entry, plus pronunciation written in English spelling (and in Bengali script inside the books) |
| It shows a word without its use | A usage note and an example sentence for each of the 1,976 entries |
| It cannot ask you anything | Tests on any range, with feedback after every answer |
| It forgets what you got wrong | A permanent mistake log with your answer, the right one and the reason |
| It does not know your deadline | A daily plan that joins both books, listening, vocabulary and revision |

## Features

**Vocabulary**
- Flip cards and a searchable list for 1,976 numbered entries, with colour-coded articles, plural, meaning, usage and example.
- Filters for *not studied*, *studied*, *needs revision*, *from my mistakes* and *my words*. A card counts as studied after a deliberate answer, never because it was opened.
- Multiple choice, short answer, writing and mixed tests; per-question reveals; autosave and resume.

**Your books, interactive**
- Open **your own PDF** of the Kursbuch or Übungsbuch. Pages keep their layout; scanned pages are read in the browser (OCR), and unclear words are flagged instead of guessed.
- Hover or tap a word for its meaning, article and plural. The panel beside the page explains the whole page sentence by sentence and scrolls with you.
- Type on the answer lines, tick boxes, or write by hand with pen, highlighter and eraser. Everything is saved separately from the PDF.
- Answers are checked against the official key you add. With the optional AI switched on, open answers and handwriting are checked too, clearly marked as AI-suggested.

**Listening**
- Audio buttons beside the listening exercises. Add your own official recordings (single files or the publisher's ZIP) and they are matched to exercises by track number.
- Speed, sentence-by-sentence repeat, loops and transcripts with tappable words; practice sets and dictation for every chapter; extra videos by Deutsche Welle.

**Staying on track**
- Choose a finish date, minutes per day and study days. The plan adapts when you are early or late, and says so when a date is not realistic.
- A calendar that counts only real work, and a floating focus timer that keeps correct time across pages, reloads and sleep.

| Cards | Mistake log | Calendar |
|---|---|---|
| ![Study card with meaning, use and example](docs/images/cards.jpg) | ![Mistake log with given and right answers](docs/images/mistakes.jpg) | ![Study calendar with focus time](docs/images/calendar.jpg) |

Light and dark theme, phone, tablet and desktop, keyboard control, and reduced motion are supported throughout.

## Copyright and privacy

- **This repository contains no textbook pages, exercises, recordings or glossary data.** *Netzwerk neu* is © Ernst Klett Sprachen GmbH; this is an independent study project and is not affiliated with or endorsed by the publisher.
- PDFs and recordings you open stay in your browser. They are never uploaded.
- Progress is stored per account. Details are in the [privacy policy](https://netzwerk-a1-practice.vercel.app/privacy.html).

## Run it locally

Requires **Node.js 22.13+** (tested on Node 24).

```powershell
npm ci
npm run vendor
copy .env.example .env
npm run dev
```

Then open <http://localhost:3000>. For a quick try without Google, set `ALLOW_DEV_LOGIN=1` in `.env`. Without `DATABASE_URL`, data is kept in a local SQLite file.

The word list is not part of the repository; [data/README.md](data/README.md) describes its format and where to put your own `vocab.json`.

## How it is built

| Part | Technology |
|---|---|
| Frontend | Plain HTML, CSS and JavaScript modules, no framework |
| Books | [PDF.js](https://mozilla.github.io/pdf.js/) and [Tesseract.js](https://tesseract.projectnaptha.com/), self-hosted; page analysis in `public/pagescan.js`, `layout.js` and `lexicon.js` |
| Shared rules | Test, grading, planning and timer rules are plain modules that are unit-tested outside the browser |
| Backend | Express, deployed on Vercel as one function |
| Database | PostgreSQL (Neon) in production, SQLite locally, behind one interface |
| Sign-in | Google Identity Services with server-side token checks and HttpOnly sessions |
| AI (optional) | Claude through the Anthropic SDK, server-side only, with caching and daily limits |

```
api/index.js            Vercel entry point
server/                 server.js (auth, tests, library), study.js (mistakes, cards, books, plan, focus), ai.js, store.js
public/                 app.js and one module per section; engine, plan-engine, timer-core and grade hold the shared rules
scripts/vendor.mjs      copies PDF.js and Tesseract.js into public/vendor
scripts/build-dataset/  Python pipeline: glossary PDF to dataset, workbook and printable cards
test/                   API, rule and page-analysis tests
```

## Tests

```powershell
npm test
```

39 tests run the learner journey and the study API against SQLite and an in-memory Postgres, and cover grading, planning, the timer and page analysis. The 20 journey tests need `data/vocab.json` and are skipped without it.

## Deploy on Vercel

1. **Import** this GitHub repository in Vercel (framework preset *Other*; `vercel.json` sets everything else).
2. **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`; tables are created automatically on first request.
3. **Google OAuth client** (Google Cloud Console → APIs & Services):
   - Configure the OAuth consent screen (External; scopes `openid`, `email`, `profile`).
   - Create an OAuth client ID of type **Web application**, with **Authorized JavaScript origins** `https://<your-project>.vercel.app` (plus `http://localhost:3000` and `http://localhost` for local use). No redirect URI or client secret is needed.
4. **Environment variables** (Settings → Environment Variables): `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (your Google address), and optionally `ALLOWED_EMAILS` and `ANTHROPIC_API_KEY`.
5. **Redeploy**, sign in with the owner account, open **Owner tools** (avatar → Settings) and upload `vocab.json`, then open **Library** and upload the chapter PDFs (each under 3.3 MB; add `meta.json` in the same selection for titles and page counts).

## Environment variables

| Name | Needed | Meaning |
|---|---|---|
| `GOOGLE_CLIENT_ID` | yes | OAuth Web client ID (public value) |
| `DATABASE_URL` / `POSTGRES_URL` | production | PostgreSQL connection string (added by the Neon integration). Without it, SQLite is used |
| `ADMIN_EMAILS` | yes | Comma-separated Google addresses allowed to upload the dataset |
| `ALLOWED_EMAILS` | optional | Restrict sign-in to these addresses (empty = any Google account) |
| `ANTHROPIC_API_KEY` | optional | Switches on sentence translation, checking of open answers and handwriting reading |
| `AI_MODEL` | optional | Claude model (default `claude-opus-5-6`) |
| `AI_DAILY_LIMIT` / `AI_SITE_DAILY_LIMIT` | optional | AI requests per learner (80) and for the whole site (600) per day |
| `SESSION_SECRET` | optional | Salt for hashing session tokens; if unset, a random one is generated once and stored in the database |
| `SESSION_DAYS` | optional | Session length in days (default 30) |
| `DATABASE_PATH` | local | SQLite file (default `data/app.db`) |
| `ALLOW_DEV_LOGIN` | local only | `1` shows a test sign-in when `NODE_ENV` is not `production` |

## Roadmap

- Have native-speaker teachers review the AI-assisted meanings and notes
- Better reading of handwriting-style fonts and upside-down solution texts in scans
- Public guide pages with original A1 grammar explanations

## Contributing

Corrections are the most useful contribution: a wrong meaning, an unnatural Bengali or Hindi phrase, a pronunciation that misleads. Please [open an issue](https://github.com/sami12344/netzwerk-a1-practice/issues) with the entry number. For code, open an issue first, keep dependencies few, and run `npm test`. Do not add textbook pages, exercises or recordings.

If the project helps you learn, a star helps other learners find it.

## License

No open-source license has been chosen yet, so the code is currently all rights reserved. The vocabulary source belongs to Ernst Klett Sprachen GmbH.

## Credits

Vocabulary source: *Netzwerk neu A1* Glossar Deutsch–Englisch, © Ernst Klett Sprachen GmbH, Stuttgart 2020. The meanings in Bengali, Hindi, Urdu, Arabic, Chinese, Turkish and Spanish, the pronunciation guides, usage notes and most example sentences were written with AI assistance and checked automatically; they have not been reviewed by native-speaker teachers.

<p align="center"><img src="docs/images/footer.svg" alt="Designed and built by Sami Islam" width="100%"></p>

<p align="center">
  <a href="mailto:samiislam16203@gmail.com">Email</a> ·
  <a href="https://wa.me/8801741466378">WhatsApp</a> ·
  <a href="https://github.com/sami12344">GitHub</a>
</p>
