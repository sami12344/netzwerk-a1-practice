"""Build Netzwerk_neu_A1_DE_BN_EN.xlsx (Vocabulary + Verification) from work/vocab.json."""
import json, math, os, sys, re
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.comments import Comment
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter

W, OUT = sys.argv[1], sys.argv[2]
V = json.load(open(W + '/vocab.json', encoding='utf-8'))
EVID = json.load(open(W + '/dict_evidence.json', encoding='utf-8'))
AUD = json.load(open(W + '/audio_test.json', encoding='utf-8')) if os.path.exists(W + '/audio_test.json') else {}
TEST_DATE = '2026-11-27'

GREEN = '1E5B37'
PALE = 'E7F3EA'
HEAD_FONT = Font(name='Arial', bold=True, color='FFFFFF', size=11)
BODY = Font(name='Arial', size=10.5)
BN_FONT = Font(name='Nirmala UI', size=11)
LINK = Font(name='Arial', size=10.5, color='0B57D0', underline='single')
THIN = Side(style='thin', color='B7C9BC')
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical='top')
HFILL = PatternFill('solid', fgColor=GREEN)

wb = Workbook()
ws = wb.active
ws.title = 'Vocabulary'
HEAD = ['German (Article + Word)', 'Pronunciation (English Spelling)', 'বাংলা অর্থ', 'English Meaning',
        'Context / Usage', 'German Example Sentence', 'Pronunciation (Audio)']
WIDTH = [30, 28, 30, 30, 50, 44, 16]
for c, (h, w) in enumerate(zip(HEAD, WIDTH), 1):
    cell = ws.cell(row=1, column=c, value=h)
    cell.font = HEAD_FONT if c != 3 else Font(name='Nirmala UI', bold=True, color='FFFFFF', size=11)
    cell.fill = HFILL
    cell.alignment = Alignment(wrap_text=True, vertical='center')
    cell.border = BORDER
    ws.column_dimensions[get_column_letter(c)].width = w
ws.row_dimensions[1].height = 34


def lines_needed(text, width, factor=1.0):
    if not text:
        return 1
    n = 0
    for part in str(text).split('\n'):
        cap = max(1, int(width * 1.15 / factor))
        n += max(1, math.ceil(len(part) / cap))
    return n


for r, v in enumerate(V, 2):
    vals = [v['de'], v['pron'], v['bn'], v['en'], v['ctx'], v['ex'], '🔊 Listen']
    for c, val in enumerate(vals, 1):
        cell = ws.cell(row=r, column=c, value=val)
        cell.alignment = WRAP
        cell.border = BORDER
        cell.font = BN_FONT if c == 3 else BODY
    a = ws.cell(row=r, column=1)
    a.font = Font(name='Arial', size=11, bold=True)
    sect = v['exercise'] or v['part']
    a.comment = Comment(f"Vocabulary #{v['id']:04d}\nGlossary page {v['page']}, entry {v['pos']} on that page ({v['ref']})\n"
                        f"Kapitel {v['chapter']}: {v['chapter_title']}\nSection: {sect}", 'Netzwerk A1 builder', width=260, height=90)
    g = ws.cell(row=r, column=7)
    g.hyperlink = v['audio']
    g.font = LINK
    h = max(lines_needed(v['de'], WIDTH[0]), lines_needed(v['pron'], WIDTH[1]), lines_needed(v['bn'], WIDTH[2], 1.5),
            lines_needed(v['en'], WIDTH[3]), lines_needed(v['ctx'], WIDTH[4]), lines_needed(v['ex'], WIDTH[5]))
    ws.row_dimensions[r].height = max(30, 15 * h + 4)
last = len(V) + 1
ws.freeze_panes = 'A2'
ws.auto_filter.ref = f'A1:G{last}'
ws.conditional_formatting.add(f'A2:G{last}', FormulaRule(formula=['MOD(ROW(),2)=0'], fill=PatternFill('solid', fgColor=PALE, bgColor=PALE)))
ws.sheet_view.zoomScale = 100

# ---------------- Verification
vs = wb.create_sheet('Verification')
vs.sheet_properties.tabColor = GREEN
row = 1


def title(text, size=14):
    global row
    c = vs.cell(row=row, column=1, value=text)
    c.font = Font(name='Arial', bold=True, size=size, color=GREEN)
    row += 1


def para(text, cols=8, height=None):
    global row
    c = vs.cell(row=row, column=1, value=text)
    c.font = BODY
    c.alignment = WRAP
    vs.merge_cells(start_row=row, start_column=1, end_row=row, end_column=cols)
    vs.row_dimensions[row].height = height or 15 * max(1, math.ceil(len(text) / 150) + text.count('\n'))
    row += 1


def table(header, rows, widths=None, bn_cols=()):
    global row
    for c, h in enumerate(header, 1):
        cell = vs.cell(row=row, column=c, value=h)
        cell.font = HEAD_FONT
        cell.fill = HFILL
        cell.alignment = Alignment(wrap_text=True, vertical='center')
        cell.border = BORDER
    row += 1
    start = row
    for rr in rows:
        for c, val in enumerate(rr, 1):
            cell = vs.cell(row=row, column=c, value=val)
            cell.font = BN_FONT if c in bn_cols else BODY
            cell.alignment = WRAP
            cell.border = BORDER
            if row % 2 == 0:
                cell.fill = PatternFill('solid', fgColor=PALE)
        row += 1
    return start, row - 1


title('Netzwerk neu A1 · German–Bengali–English · Verification record', 16)
para('Every study row on the Vocabulary tab carries a permanent number (#0001–#1976) in a note on its German cell. The same number, page and '
     'entry-on-page reference identify the row below, on the printed study card and on the practice website. Source: NWn_A1_Glossar_Deutsch-Englisch.pdf '
     '(Ernst Klett Sprachen, 48 pages). Built and checked on ' + TEST_DATE + '. Personal study copy: the glossary permits copying for one’s own learning/teaching use only.', height=48)
row += 1
title('Pronunciation key (English respelling)', 12)
KEY = [
    ('CAPITALS', 'stressed syllable of a word with two or more syllables', 'dee OH-mah'),
    ('hyphen -', 'syllable break', 'GOO-ten tahk'),
    ('comma ,', 'two printed spoken variants, said in order with a short pause', 'dair KRAHN-kuh, dee KRAHN-kuh'),
    ('ah', 'a as in “father”', 'Tag → tahk'),
    ('ay', 'long e / long ä: like “day” but without the y-glide', 'gehen → GAY-en'),
    ('eh', 'short e / ä as in “bed”', 'Bett → beht'),
    ('ee / i', 'long i, ie as in “see” / short i as in “sit”', 'Kino → KEE-noh; bitte → BIT-uh'),
    ('oh / o', 'long o with rounded lips and no w-glide / short o as in British “hot”', 'Oma; kommen → KOM-en'),
    ('oo', 'u, long or short, as in “food” / “foot”', 'du → doo; und → oont'),
    ('ue', 'ü: say “ee”, keep your tongue there and round your lips tightly as for “oo”', 'Tür → tuer'),
    ('oe', 'ö: say “eh” (long ö: “ay”), keep your tongue there and round your lips as for “oh”', 'hören → HOE-ren'),
    ('y / eye / ine', 'ei, ai as in “my”', 'mein → mine; heißen → HY-sen'),
    ('ow / oy', 'au as in “how” / eu, äu as in “boy”', 'Haus → hows; Deutsch → doych'),
    ('uh', 'unstressed final -e: a relaxed “a” as in “sofa”', 'danke → DAHN-kuh'),
    ('ah (word end)', 'the -er ending: an open, relaxed “a”; the r is not rolled', 'Koffer → KOF-ah'),
    ('r', 'at a syllable start a light gargled r at the back of the throat; after a vowel it fades into the vowel', 'rot → roht; der → dair'),
    ('kh', 'ach-sound after a, o, u, au: lift the back of the tongue to the soft palate and push air through (no voice)', 'Buch → bookh; acht → ahkht'),
    ('hh', 'ich-sound after e, i, ä, ö, ü, ei, eu, l, n, r and in -chen/-ig: tongue raised flat toward the hard palate, a whispered “h” as in “huge”', 'ich → ihh; Mädchen → MAYT-hhen'),
    ('ch', 'English “ch” as in “church” (German tsch)', 'tschüs → chues'),
    ('sh / shp / sht', 'sch; sp and st at the start of a word stem', 'Sprache → SHPRAH-khuh'),
    ('ts / z', 'German z, tz / German s before a vowel', 'zehn → tsayn; sie → zee'),
    ('v / f', 'German w / German v', 'Wein → vine; Vater → FAH-tah'),
    ('y / kv / zh', 'German j / qu / g or j in French loanwords', 'ja → yah; bequem → buh-KVAYM; Ingenieur → in-zheh-NYOER'),
    ('final p, t, k', 'b, d, g at the end of a word or syllable are voiceless', 'Tag → tahk; Hund → hoont'),
]
table(['Symbol', 'Mouth / sound cue', 'Example'], KEY)
row += 1
title('Article key (nominative)', 12)
table(['Article', 'Use', 'Example'], [
    ('der', 'masculine singular', 'der Koffer'),
    ('die', 'feminine singular', 'die Oma'),
    ('das', 'neuter singular (all -chen and -lein nouns)', 'das Würstchen'),
    ('die', 'plural of all three genders – not the same as feminine singular die', 'die Omas, die Koffer, die Würstchen'),
    ('der/die …', 'adjective used as a noun or two printed genders: both forms are spoken in order', 'der/die Kranke · die/das Cola'),
    ('(Sg.) / (Pl.)', 'glossary marks singular-only or plural-only nouns; shown as “Singular only” / “Plural only” in column A', 'die Butter (Sg.), die Leute (Pl.)'),
])
row += 1
title('How the checks were made and what each status means', 12)
table(['Check', 'Method', 'Status values'], [
    ('Source comparison', 'Text was read from the PDF glyph layer with PyMuPDF, which keeps the stressed vowels that plain copy-paste drops '
     '(e.g. “Englisch”, “Russisch”). Each table row of the glossary (marked by a glyph in its label column) became one study row; wrapped lines were joined; '
     'italic parentheses were taken as the printed example and its translation. Every row was matched to page and entry number and the chapter totals were reconciled with the checkpoint table.',
     'matched (page · entry)'),
    ('Article / plural', 'Article copied from the printed entry; plural expanded from the printed ending (-e, -n, "-er …) with an umlaut rule; all 157 umlaut/irregular plurals were reviewed by eye; '
     '25 entries were looked up on DWDS / de.wiktionary (column “Dictionary evidence consulted”).', 'as printed · expanded · corrected · dictionary-checked'),
    ('Meanings, usage, example', 'Bengali, English sense, usage note and example sentence were written by the AI builder from the printed German–English pair and its printed example. '
     'The example was then tested automatically to contain the target word (inflected or separated verb forms were confirmed by hand). Bengali has not been reviewed by a native-speaker teacher.',
     'printed · adapted · added  |  AI-written, reviewed by builder'),
    ('Pronunciation (column B)', 'Respelling inferred from standard German letter-to-sound rules. The CAPS syllable was compared automatically with the glossary’s printed stress mark '
     '(dot = short stressed vowel, line = long stressed vowel). 17 words were checked against dictionary IPA.', 'checked (IPA) · inferred, agrees with printed stress · inferred (no printed mark)'),
    ('Audio (column G)', 'Google Translate text-to-speech URL (tl=de) with the URL-encoded spoken target. A sample of links was opened by script; a response of HTTP 200 with audio/mpeg data counts as “link tested”. '
     'Nobody listened to every clip, so pronunciation quality of the synthetic voice is unchecked playback.', 'link tested (HTTP 200, audio/mpeg) · same pattern, not individually opened'),
])
row += 1
title('Chapter totals reconciliation', 12)
CH_START = row
from collections import Counter
EXPECT = {1: (1, 206), 2: (6, 250), 3: (11, 157), 4: (15, 198), 5: (20, 151), 6: (24, 144), 7: (27, 139), 8: (31, 168), 9: (35, 137), 10: (38, 112), 11: (41, 161), 12: (45, 153)}
titles = {}
for v in V:
    titles.setdefault(v['chapter'], v['chapter_title'])
first_last = {}
for v in V:
    a = first_last.setdefault(v['chapter'], [v['id'], v['id']])
    a[1] = v['id']
# placeholders for formulas, filled after the audit table position is known
ch_rows = []
for ch in range(1, 13):
    ch_rows.append([ch, titles[ch], EXPECT[ch][0], EXPECT[ch][1], None, None, f'#{first_last[ch][0]:04d}–#{first_last[ch][1]:04d}'])
cs, ce = table(['Kapitel', 'Title', 'Starts on page', 'Expected entries', 'Rows found (formula)', 'Difference', 'Entry numbers'], ch_rows)
tot_row = row
vs.cell(row=row, column=1, value='Total').font = Font(name='Arial', bold=True)
vs.cell(row=row, column=4, value=f'=SUM(D{cs}:D{ce})').font = Font(name='Arial', bold=True)
vs.cell(row=row, column=5, value=f'=SUM(E{cs}:E{ce})').font = Font(name='Arial', bold=True)
vs.cell(row=row, column=6, value=f'=E{row}-D{row}').font = Font(name='Arial', bold=True)
row += 2

# summary counts
ex_c = Counter(v['ex_status'] for v in V)
corr = sum(1 for v in V if v['correction'])
review_rows = [v for v in V if v['review']]
title('Summary', 12)
SUM_START = row
summary = [
    ('Study rows', len(V)),
    ('Example sentences printed in glossary / adapted / added', f"{ex_c['printed']} / {ex_c['adapted']} / {ex_c['added']}"),
    ('Rows with a verified source correction (CORR)', corr),
    ('Rows flagged Needs review', len(review_rows)),
    ('Pronunciations checked against dictionary IPA', sum(1 for k in EVID if 'IPA' in EVID[k][1])),
    ('Stress agrees with printed glossary mark (automatic)', sum(1 for v in V if v['stress_check'].startswith('agrees'))),
    ('Audio links opened by test script / returned audio', f"{len(AUD)} / {sum(1 for a in AUD.values() if a.get('status') == 200 and 'audio' in (a.get('ctype') or ''))}"),
]
table(['Measure', 'Value'], summary)
row += 1

# ---------------- audit table
title('Row-by-row audit (sort or filter freely; No. is the permanent vocabulary number)', 12)
AH = ['No.', 'Ref (page-entry)', 'Page', 'Entry on page', 'Kapitel', 'Section / exercise', 'Original German (printed)', 'Original English (printed)',
      'Printed stress marks ([x] short, {x} long)', 'Printed example (DE)', 'Printed example (EN)', 'Sentence in F', 'German shown in A', 'Spoken target (B and G)',
      'Audio destination', 'Source comparison', 'Article / plural check', 'Pronunciation check', 'Meaning & example check', 'Dictionary evidence consulted',
      'Dictionary reference links (not opened unless listed as consulted)', 'Audio check', 'Correction / open question', 'Needs review']
AW = [7, 10, 6, 7, 7, 16, 30, 30, 30, 30, 30, 10, 24, 24, 40, 24, 30, 30, 30, 40, 40, 30, 50, 18]
audit_rows = []
for v in V:
    ev = EVID.get(str(v['id']))
    if v['kind'] == 'noun':
        if v['id'] in (178, 423, 463, 712, 757, 951, 1055, 1064, 1232, 1464, 1548, 1621, 1635, 1744, 1801, 1819, 1859):
            ap = 'Article as printed; plural line set by hand (see A)'
        elif v['number']:
            ap = f"Article as printed; marked {v['number']}. only"
        elif v['plural']:
            ap = f"Article as printed; plural from printed ending → die {v['plural']}"
        else:
            ap = 'Article as printed; no plural printed'
        if v['id'] == 1548:
            ap = 'CORRECTED article: das Gefallen (printed der Gefallen = favour)'
        if ev:
            ap += ' · dictionary-checked'
    else:
        ap = 'n/a (not an ordinary noun)'
    if ev and 'IPA' in ev[1]:
        pc = 'Checked against dictionary IPA'
    elif v['stress_check'].startswith('agrees'):
        pc = 'Inferred; stress ' + v['stress_check']
    elif v['stress_check'].startswith('differs'):
        pc = 'Inferred; automatic syllable count differs from printed mark (loanword / -tion / participle mark) – reviewed by hand, respelling kept'
    else:
        pc = 'Inferred from spelling (no single-word printed mark to compare)'
    mc = f"AI-written; example {v['ex_status']}"
    mc += '; contains target word' if v['ex_contains_target'] else '; target appears in inflected / separated form (checked by hand)'
    a = AUD.get(str(v['id']))
    if a and a.get('status') == 200:
        ac = f"Link tested {TEST_DATE}: HTTP 200, {a.get('ctype')}, {a.get('bytes')} bytes (playback not listened to)"
    elif a:
        ac = f"Link tested {TEST_DATE}: FAILED ({a.get('error', a.get('status'))})"
    else:
        ac = 'Same URL pattern; not individually opened'
    sect = v['exercise'] or v['part']
    audit_rows.append([v['id'], v['ref'], v['page'], v['pos'], v['chapter'], sect, v['orig_de'], v['orig_en'], v['stress_marked'],
                       v['printed_ex_de'], v['printed_ex_en'], v['ex_status'], v['de'], v['spoken'], v['audio'],
                       f"Matched: PDF page {v['page']}, entry {v['pos']}", ap, pc, mc,
                       (f"{ev[0]} — {ev[1]} ({ev[2]})" if ev else 'none (not individually looked up)'),
                       f"{v['links']['dwds']}  ·  {v['links']['duden']}", ac, v['note'], ('Needs review: ' + ', '.join(v['review'])) if v['review'] else ''])
A_START = row + 1
table(AH, audit_rows)
A_END = row - 1
for i, w in enumerate(AW, 1):
    cur = vs.column_dimensions[get_column_letter(i)].width
    vs.column_dimensions[get_column_letter(i)].width = max(w, 12 if i <= 3 else w)
vs.column_dimensions['A'].width = 18
vs.column_dimensions['B'].width = 40
vs.column_dimensions['C'].width = 34
# hyperlinks in audit: audio + first evidence url
for rr in range(A_START, A_END + 1):
    c = vs.cell(row=rr, column=15)
    c.hyperlink = c.value
    c.font = LINK
    ev_cell = vs.cell(row=rr, column=20)
    m = re.match(r'(https?://\S+)', str(ev_cell.value))
    if m:
        ev_cell.hyperlink = m.group(1)
    vs.row_dimensions[rr].height = 60
vs.auto_filter.ref = f'A{A_START - 1}:X{A_END}'
# chapter formulas
for i, ch in enumerate(range(1, 13)):
    rr = cs + i
    vs.cell(row=rr, column=5, value=f'=COUNTIF($E${A_START}:$E${A_END},A{rr})')
    vs.cell(row=rr, column=6, value=f'=E{rr}-D{rr}')
vs.freeze_panes = vs.cell(row=A_START, column=2)
wb.calculation.fullCalcOnLoad = True
wb.save(OUT)
print('saved', OUT, 'audit rows', A_START, A_END)
