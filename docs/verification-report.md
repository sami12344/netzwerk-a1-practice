# Netzwerk neu A1 · DE–BN–EN — build and verification report (2026-11-27)

## Deliverables

| File | What it is |
|---|---|
| Netzwerk_neu_A1_DE_BN_EN.xlsx | **Vocabulary** tab (seven study columns, 1,976 rows, number note on every German cell, clickable 🔊 Listen links) and **Verification** tab (pronunciation key, article key, method, chapter reconciliation with live COUNTIF formulas, row-by-row audit) |
| `Netzwerk_neu_A1_DE_BN_EN_Print.pdf` | 263 A4 pages: cover, contents with entry and PDF page ranges, pronunciation key, one bordered card per entry, chapter bands, bookmarks, page numbers and the first–last entry number on every page |
| This repository | Practice website source, database schema, lockfile, `.env.example`, tests, README with run and deploy steps |
| `scripts/build-dataset/` | Scripts used to produce all three outputs (the dataset itself is kept privately) |

## Chapter totals (all match the checkpoints)

| Kapitel | Page | Expected | Found | Numbers | PDF pages |
|---:|---:|---:|---:|---|---|
| 1 | 1 | 206 | 206 | #0001–#0206 | 4–30 |
| 2 | 6 | 250 | 250 | #0207–#0456 | 31–62 |
| 3 | 11 | 157 | 157 | #0457–#0613 | 63–83 |
| 4 | 15 | 198 | 198 | #0614–#0811 | 84–109 |
| 5 | 20 | 151 | 151 | #0812–#0962 | 110–129 |
| 6 | 24 | 144 | 144 | #0963–#1106 | 130–148 |
| 7 | 27 | 139 | 139 | #1107–#1245 | 149–167 |
| 8 | 31 | 168 | 168 | #1246–#1413 | 168–189 |
| 9 | 35 | 137 | 137 | #1414–#1550 | 190–207 |
| 10 | 38 | 112 | 112 | #1551–#1662 | 208–222 |
| 11 | 41 | 161 | 161 | #1663–#1823 | 223–243 |
| 12 | 45 | 153 | 153 | #1824–#1976 | 244–263 |
| **Total** | | **1,976** | **1,976** | first: Bulgarisch (p.1) · last: der Urlaubsort, -e (p.48) | |

Entries were split using the glyph that every glossary table row carries in its label column. Splitting by line spacing alone gave 1,812 rows, because wrapped entries swallowed the next row. With the row marker, the count matched all twelve checkpoints exactly, so there is no discrepancy to document.

## Checks that passed

* **Source:** PyMuPDF keeps the stressed vowels that copy-paste drops (Englisch, Russisch); a split “Ö ffnungszeiten” was rejoined. Each row maps to a unique page and entry-on-page number.
* **Workbook (reopened):** 1,976 rows in exactly 7 columns; 1,976 notes with IDs #0001–#1976, each exactly once; 1,976 hyperlinks, all to `translate_tts…tl=de…q=<spoken target>`; Bengali in every row; no Unicode faults (all NFC). The 12 chapter formulas point at the audit range and evaluate to the checkpoint totals.
* **PDF:** every number appears on exactly one card; no card splits across a page; 1,976 audio links; fonts embedded as TrueType subsets (Segoe UI, Nirmala UI). Inspected pages: a dense page, a chapter transition (p.31), the last page, greyscale and the contents page. Bengali vowel signs and conjuncts render correctly.
* **Cross-output:** number, German, pronunciation, Bengali, English, usage, example and audio URL are identical in the workbook and website data for all 1,976 entries. The PDF cards match on number, page reference, German, pronunciation, example and audio link (two pronunciations wrap at a hyphen; their text is identical).
* **Plurals:** all 157 umlaut or irregular plural expansions were reviewed by hand; 17 noun plural lines were set by hand (e.g. Pizzas/Pizzen, Geburtsdaten, Stock for floors).
* **Stress:** 1,313 respellings agree automatically with the glossary's printed stress mark. The 47 automatic mismatches were reviewed by hand: almost all were counter artefacts (-tion, qu, loanwords), and 6 led to fixes or notes.
* **Dictionary lookups actually made (DWDS / de.wiktionary):** 25 entries, including 17 pronunciations checked against IPA. Cambridge refused automated access (HTTP 403), so *die Kosten* is cited from DWDS.
* **Audio:** 107 links (every two-variant entry, a sample of umlaut/ß entries and a random sample) returned HTTP 200 audio/mpeg. Inside the website, #0818 *die Oma* loaded a 1.06 s clip; the browser's German voice is a fallback.
* **Website tests (9/9 pass, `npm test`):**
  * Learner journey: 1–30 MC with 24 correct, 4 wrong and 2 revealed first gives **24/30 (80%)**, 1 test and 30 practised. The result reopens unchanged and finishing twice still counts one test. Retrying with 30/30 gives **2 scores, 30 practised, 24 learned**. Continuing with 31–60 at 30/30 gives **3 tests, 60 practised**.
  * Ranges: a one-word range, the final range **1951–1976 (26 words)**, and invalid-input messages.
  * All four modes; MC over all 1,976 entries with three seeds (4 distinct options, exactly one correct).
  * Short-answer rules: article feedback, sie/Sie, schon/schön, harmless spaces and punctuation; every entry's own answer accepted.
  * Writing: self-assessed marks, with assisted and unrated items listed.
  * Reveals: revealing one question leaves the others hidden; the assisted flag survives hiding and refreshing; the first answer is immutable; resume works.
  * Accounts: signing back in on a second session; two learners isolated (404 on each other's tests); CSRF header required; real Google verifier rejects a forged token; test sign-in is disabled in production.
* **Browser check (local server):** sign-in screen, range validation, MC question, one-question reveal (assisted), refresh and resume, results page, dashboard and study cards at phone width.

## Source corrections (21, details on the Verification tab)

#0054 Entschuldigung (gloss) · #0168 Brazil · #0174 Portuguese · #0187 Romansh · #0200 to greet · #0306 example gloss · #0456 forty · #0463 bis + accusative (printed + D.) · #0471 **die Kosten = costs/expenses** (printed “to cost”) · #0477 120 vs 160 years · #0744 halb acht = 7:30 · #0829 unofficial · #1045 Geht das zusammen? · #1099 open-air cinema · #1105 Ereignis = event · #1424 refrigerator · #1464 Stock (floors) plural · #1548 **das** Gefallen (printed der) · #1663 gefallen = to like (printed “to inquire”) · #1742 ballpoint · #1747 stationery. A further 39 rows carry a note (e.g. the glossary's stress dot on *ẹntdecken*, which looks like a misprint).

## Open items (not fully verified)

1. **Bengali wording** (1,976 rows) was written by the AI builder and checked for sense and register, not reviewed by a native-speaker teacher.
2. **Pronunciation** is inferred from German spelling rules for all but the 17 IPA-checked words; the stress agrees with the printed mark wherever one could be compared.
3. **Audio:** 107 of 1,976 links were opened by script. The rest use the same URL pattern but were not individually opened, and nobody listened to the synthetic voice for quality.
4. **Usage notes and the 1,727 added or adapted example sentences** are AI-written; each was checked to use its target word.
5. **#0485** *in (in 8 Stunden)* is flagged **Needs review**: the glossary's English (“leaving in eight hours”) may misread a sentence about journey time.
6. **Website hosting:** the site was later adapted for Vercel with PostgreSQL storage (see README → Deploy on Vercel).
7. The workbook's 13 formulas (chapter counts) are calculated by Excel or Google Sheets on opening (full calculation on load is set). No Excel or LibreOffice was available here to store cached values; the same counts were verified in Python.

## Copyright

The glossary is © Ernst Klett Sprachen and may be copied for one's own learning and teaching. Keep these files and the website private (sign-in required; `ALLOWED_EMAILS` recommended).
