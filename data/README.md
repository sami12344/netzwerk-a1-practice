# data/

`vocab.json` (the 1,976 numbered entries) is **not** in this public repository: it is derived from the copyrighted
*Netzwerk neu A1* glossary (© Ernst Klett Sprachen), which may be copied only for one's own learning and teaching.

* **Locally:** put your own `vocab.json` here; the server and the tests read it automatically (it is git-ignored).
* **On Vercel:** sign in as the site owner (an address in `ADMIN_EMAILS`) and upload `vocab.json` on the **Owner** page;
  it is stored in the site's private PostgreSQL database.
* To rebuild it from your own copy of the glossary PDF, see `scripts/build-dataset/README.md`.

## Attached books

`books/kb/` (Kursbuch) and `books/ub/` (Übungsbuch) hold one picture and one text file per PDF page: `001.webp` and `001.json`,
`002.webp` and `002.json`, and so on. They come from the owner's own copy, are git-ignored and are never deployed with the code.

* **Locally** the server reads the folder directly, so the books open by themselves for test learners.
* **On Vercel:** on the **Owner** page choose the folder `data/books`. The files go to the site's private database. Only the owner and
  the Google addresses listed under *Readers* can open them; everybody else opens their own PDF.

`app.db` (local SQLite database) is created here when you run the server without `DATABASE_URL`; it is git-ignored too.
