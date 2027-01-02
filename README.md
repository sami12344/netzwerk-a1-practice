<p align="center"><img src="docs/images/banner.png" alt="All three Netzwerk A1 books, in one place: Kursbuch, Übungsbuch, Glossar" width="100%"></p>

<p align="center"><b>A study site for the German A1 course <i>Netzwerk neu</i>. Tap any word in the Kursbuch, get your Übungsbuch answers checked, learn all 1,976 words of the Glossar, and follow one daily plan for all three.</b></p>

<p align="center">
  <a href="https://netzwerk-a1-practice.vercel.app"><b>Open the live site</b></a> ·
  <a href="https://netzwerk-a1-practice.vercel.app/guide/">Grammar guides</a> ·
  <a href="https://netzwerk-a1-practice.vercel.app/guide/goethe-a1-exam/">Goethe A1 exam</a> ·
  <a href="https://netzwerk-a1-practice.vercel.app/bn/">বাংলা</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#contributing">Contribute</a>
</p>

![Today page with the three books, the tasks of the day and practice](docs/images/home.jpg)

## Why this exists

*Netzwerk neu A1* is a good course made for a classroom. A beginner who sits alone with the three books meets the same problems on every page.

| Alone with the books | With this site |
|---|---|
| Every unknown word means leaving the page for a dictionary, which then lists ten meanings | Tap the word and see the one meaning it has in that sentence, with article and plural |
| The glossary explains German in English only | Meanings in eight languages: English, বাংলা, हिन्दी, اردو, العربية, 中文, Türkçe, Español |
| Nobody says whether a workbook answer is right | Answers are checked line by line, with the reason for each mistake |
| A mistake is corrected once and forgotten | Every wrong answer stays in a log until you say you understand it |
| Three books, audio and no order | One plan that fits your finish date and your minutes per day |
| Grammar is spread over 12 chapters and boxes in the margin | 34 short lessons from zero, and the sentences in the books show which of them they use |

## The three books

![Landing page sections for Kursbuch and Übungsbuch with a sentence to tap and an answer to check](docs/images/landing.jpg)

**Kursbuch**
- The page looks as printed. Tap or hover a word for its meaning in that sentence; words that belong together (*stehe … auf*, *zum Beispiel*) are explained together.
- **Long words are taken apart**: tap *Geburtstagskalender* and a small diagram shows *der Geburtstag* + *der Kalender*, each with article, meaning and sound, and the lines meet again at the whole word. This can be switched off.
- **Tap a word and hear it.** Its card also says what the word does in this sentence, for example why it is *den* and not *der*.
- **Whole sentences** (in both books): drag over a sentence with the mouse, or hold a finger on it, and its meaning, its grammar and a Listen button open beside it.
- The panel beside the page lists the words sentence by sentence and scrolls with you. On a phone the meaning appears at the word itself, and the list opens only when you ask for it. One tap saves a word to your cards.
- **Nothing in the way** (in both books): the menus slide away while you read, and a tap on an empty spot brings them back. Swipe to turn the page, pinch to enlarge it.
- **Read aloud** (in both books): a German voice reads sentence by sentence, marks where it is and turns the pages by itself. Pause and go on at any time, change the speed, or start from any word you tap. **Subtitles** show the word being said and the sentence in English; the CC button turns them off and on. English sentences come with an attached book, from the AI, or from the translator built into Chrome on a computer (on the device, free). Without any of these the sentence is explained word by word.
- Audio buttons sit beside the listening exercises.

**Übungsbuch**
- Type on the lines, tick the boxes, or write by hand with pen, highlighter and eraser.
- Every exercise opens on its own: what to do, how to solve it, places to answer inside the sentences, and a check for each answer. The printed numbers on the page open them.
- Optional **AI help** (free with Google Gemini, or DeepSeek or Claude): explains a page and its grammar, works out the exercises with steps and answers, answers questions about the page and checks open answers and handwriting. Always marked as AI; your official answer key counts more.
- Hints come before solutions, and every attempt is kept.

**Glossar**
- Cards and a searchable list for all 1,976 numbered entries, with colour-coded articles, plural, pronunciation, usage and an example.
- Tests on any range: multiple choice, short answer, writing or mixed, with feedback after every answer.
- A card counts as studied after a deliberate answer, never because it was opened.

**Grammar**
- All the grammar of A1 in **34 short lessons** and six steps, for someone who starts with nothing: the idea in two or three sentences (English and Bengali), the sentence as coloured boxes, a table, examples with sound, a memory aid, the typical mistake, a tip for the exam and four questions.
- **Mind map** of the whole of A1, everything **on one page** (six sheets when printed), and **mixed tests** that ask more often what went wrong.
- **In the books:** the *Grammar* section of the panel lists the lessons that occur on the open page and marks the words in each sentence. This is worked out by rules in the browser ([grammar-find.js](public/grammar-find.js)), without AI, so it is quick and sends nothing anywhere. In rare cases, mostly in headings and word lists, a hint can be wrong.

**Everything together**
- **Plan:** choose a finish date, minutes per day and study days. The plan adapts when you are early or late, and says so when a date is not realistic.
- **Hören:** practice sets and dictation for every chapter, your own recordings with speed control and sentence repeat, extra videos by Deutsche Welle.
- **Mistakes:** your answer, the right one, and why: the rule behind an article, or what the word you chose really means.
- **Focus timer and calendar:** both count only real work.

| Cards | Mistake log | Calendar |
|---|---|---|
| ![Study card with meaning, use and example](docs/images/cards.jpg) | ![Mistake log with given and right answers and the reason](docs/images/mistakes.jpg) | ![Study calendar with focus time](docs/images/calendar.jpg) |

Light and dark theme, phone, tablet and desktop, keyboard control, and reduced motion are supported throughout.

## Copyright and privacy

- **This repository contains no textbook pages, exercises, recordings or glossary data.** *Netzwerk neu* is © Ernst Klett Sprachen GmbH; this is an independent study project and is not affiliated with or endorsed by the publisher.
- PDFs and recordings you open stay in your browser. They are never uploaded. A PDF is shown and checked before it is used (wrong book, missing or empty pages), and **Change PDF** replaces it at any time without losing answers. Spoken German comes from a voice of the browser or device; without one, the sentence being read is requested from Google Translate's speech service.
- The site owner can attach their own copy of the two books. It is stored in the site's private database and opens only for the owner and the Google addresses the owner lists; the server refuses everybody else.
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

The word list is not part of the repository; [data/README.md](data/README.md) describes its format, where to put your own `vocab.json`, and how to attach books.

## How it is built

| Part | Technology |
|---|---|
| Frontend | Plain HTML, CSS and JavaScript modules, no framework |
| Books | [PDF.js](https://mozilla.github.io/pdf.js/) and [Tesseract.js](https://tesseract.projectnaptha.com/), self-hosted; page analysis in `public/pagescan.js` and `layout.js`, reading aloud in `voice.js` |
| Word meanings | `public/lexicon*.js`: finds the base form, separable verbs and compounds, takes long words apart, then picks the meaning that fits the sentence |
| Grammar | `public/grammar-course.js`: the 34 lessons. `grammar-find.js`: rules that recognise them in a sentence, measured on both books before each change |
| Search pages | 12 grammar guides, exam and study-plan pages in English and Bengali, a Bengali grammar page, sitemap and structured data, generated from `content/` by `npm run pages`. `npm run indexnow` announces them to Bing |
| Shared rules | Test, grading, planning and timer rules are plain modules that are unit-tested outside the browser |
| Backend | Express, deployed on Vercel as one function |
| Database | PostgreSQL (Neon) in production, SQLite locally, behind one interface |
| Sign-in | Google Identity Services with server-side token checks and HttpOnly sessions |
| AI (optional) | Google Gemini (free plan), DeepSeek or Claude, server-side only, with automatic fallback, caching and daily limits |

```
api/index.js            Vercel entry point
server/                 server.js (auth, tests, library), study.js (mistakes, cards, plan, focus), books.js (attached books), ai.js (what the AI does), ai-models.js (which AI answers), store.js
public/                 app.js and one module per section; engine, plan-engine, timer-core and grade hold the shared rules
content/                texts of the guides, the exam and study pages, the Bengali pages and the privacy page
scripts/pages.mjs       builds those pages, sitemap.xml and robots.txt into public/
scripts/vendor.mjs      copies PDF.js and Tesseract.js into public/vendor
scripts/build-dataset/  Python pipeline: glossary PDF to dataset, workbook and printable cards
test/                   API, rule and page-analysis tests
```

## Tests

```powershell
npm test
```

48 tests run the learner journey, the study API and the attached books against SQLite and an in-memory Postgres. They cover grading, planning, the timer, page analysis, the choice of word meanings, and the public pages (titles, descriptions, links, structured data). 19 of them need `data/vocab.json` and are skipped without it.

## Deploy on Vercel

1. **Import** this GitHub repository in Vercel (framework preset *Other*; `vercel.json` sets everything else).
2. **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`; tables are created automatically on first request.
3. **Google OAuth client** (Google Cloud Console → APIs & Services):
   - Configure the OAuth consent screen (External; scopes `openid`, `email`, `profile`).
   - Create an OAuth client ID of type **Web application**, with **Authorized JavaScript origins** `https://<your-project>.vercel.app` (plus `http://localhost:3000` and `http://localhost` for local use). No redirect URI or client secret is needed.
4. **Environment variables** (Settings → Environment Variables): `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS` (your Google address), and optionally `ALLOWED_EMAILS` and `GEMINI_API_KEY` (free AI help).
5. **Redeploy**, sign in with the owner account, open **Owner tools** (avatar → Settings) and upload `vocab.json`. There you can also attach your own copy of the books by choosing the folder `data/books`, and list the Google addresses that may open it. Printable chapter PDFs go to **Library** (each under 3.3 MB; add `meta.json` in the same selection for titles and page counts).

## Environment variables

| Name | Needed | Meaning |
|---|---|---|
| `GOOGLE_CLIENT_ID` | yes | OAuth Web client ID (public value) |
| `DATABASE_URL` / `POSTGRES_URL` | production | PostgreSQL connection string (added by the Neon integration). Without it, SQLite is used |
| `ADMIN_EMAILS` | yes | Comma-separated Google addresses allowed to upload the dataset |
| `BOOK_READERS` | optional | Google addresses that may open the attached books besides the owner (the Owner page can add readers too) |
| `ALLOWED_EMAILS` | optional | Restrict sign-in to these addresses (empty = any Google account) |
| `GEMINI_API_KEY` | optional | Switches on the AI help with Google's free plan. Create it at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| `GEMINI_MODELS` | optional | Models in the order they are tried (default `gemini-helium,gemini-3.5-flash-lite`) |
| `GEMINI_PAID` | optional | `1` when billing is on. On the free plan visitors from the EEA, Switzerland and the UK get no AI, because Google's terms require the paid plan for them |
| `DEEPSEEK_API_KEY`, `ANTHROPIC_API_KEY` | optional | Paid services, used alone or when the free quota is empty |
| `DEEPSEEK_MODEL`, `AI_MODEL` | optional | Their models (default `deepseek-flash`, `claude-opus-5-6`) |
| `AI_DAILY_LIMIT` / `AI_SITE_DAILY_LIMIT` | optional | AI requests per learner (30 on the free plan, otherwise 80) and for the whole site (600) per day |
| `SESSION_SECRET` | optional | Salt for hashing session tokens; if unset, a random one is generated once and stored in the database |
| `SESSION_DAYS` | optional | Session length in days (default 30) |
| `DATABASE_PATH` | local | SQLite file (default `data/app.db`) |
| `ALLOW_DEV_LOGIN` | local only | `1` shows a test sign-in when `NODE_ENV` is not `production` |

## Roadmap

- Have native-speaker teachers review the AI-assisted meanings and notes
- Better reading of handwriting-style fonts and upside-down solution texts in scans
- The twelve guides in full in Bengali, and guide pages in Hindi

## Contributing

Corrections are the most useful contribution: a wrong meaning, an unnatural Bengali or Hindi phrase, a pronunciation that misleads. Please [open an issue](https://github.com/sami12344/netzwerk-a1-practice/issues) with the entry number, or with the sentence if a word means something else there. For code, open an issue first, keep dependencies few, and run `npm test`. Do not add textbook pages, exercises or recordings.

If the project helps you learn, a star helps other learners find it.

## License

No open-source license has been chosen yet, so the code is currently all rights reserved. The vocabulary source belongs to Ernst Klett Sprachen GmbH.

## Credits

Vocabulary source: *Netzwerk neu A1* Glossar Deutsch–Englisch, © Ernst Klett Sprachen GmbH, Stuttgart 2020. The meanings in Bengali, Hindi, Urdu, Arabic, Chinese, Turkish and Spanish, the pronunciation guides, usage notes and most example sentences were written with AI assistance and checked automatically; they have not been reviewed by native-speaker teachers.

<p align="center"><img src="docs/images/footer.png" alt="Designed and built by Sami Islam" width="100%"></p>

<p align="center">
  <a href="mailto:samiislam16203@gmail.com">Email</a> ·
  <a href="https://wa.me/8801741466378">WhatsApp</a> ·
  <a href="https://github.com/sami12344">GitHub</a>
</p>
