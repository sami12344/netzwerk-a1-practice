# data/

`vocab.json` (the 1,976 numbered entries) is **not** in this public repository: it is derived from the copyrighted
*Netzwerk neu A1* glossary (© Ernst Klett Sprachen), which may be copied only for one's own learning and teaching.

* **Locally:** put your own `vocab.json` here; the server and the tests read it automatically (it is git-ignored).
* **On Vercel:** sign in as the site owner (an address in `ADMIN_EMAILS`) and upload `vocab.json` on the **Owner** page;
  it is stored in the site's private PostgreSQL database.
* To rebuild it from your own copy of the glossary PDF, see `scripts/build-dataset/README.md`.

`app.db` (local SQLite database) is created here when you run the server without `DATABASE_URL`; it is git-ignored too.
