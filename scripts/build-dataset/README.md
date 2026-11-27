# Dataset build pipeline

Turns your own copy of `NWn_A1_Glossar_Deutsch-Englisch.pdf` into the numbered dataset used by the website, the Excel workbook and the printable PDF.
Needs Python 3.12+ with `pymupdf` and `openpyxl`, and Google Chrome (for the printable PDF).

| Step | Script | Output |
|---|---|---|
| 1 | `dump_lines.py <glossar.pdf> <work>` | every line from the PDF's glyph layer, keeping stressed vowels (`[x]` short, `{x}` long) that copy-paste drops |
| 2 | `parse_entries.py <work>` | 1,976 entries: a new glossary table row starts wherever the label column has a glyph |
| 3 | `analyze.py <work>` | headword vs printed example, article, plural expansion (incl. umlauts), spoken target |
| 4 | `build_dataset.py <work>` | merges `work/content/c_*.txt` (pronunciation, Bengali, usage, example, overrides) into `work/vocab.json` and runs checks (ids, stress vs printed mark, example contains the word) |
| 5 | `build_xlsx.py <work> <out.xlsx>` | Vocabulary + Verification workbook |
| 6 | `build_pdf.py <work> <out.pdf> <tmp>` | A4 study cards (Chrome headless + PyMuPDF for page ranges, bookmarks, page numbers) |
| – | `audio_test.py <work>` | opens a sample of Google speech links and logs the responses |

The content files written for each entry (`work/content`) and the generated dataset are kept privately, not in this repository.
The respelling conventions are in `docs/pronunciation-key.md`.
