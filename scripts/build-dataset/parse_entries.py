"""Segment dumped lines into bilingual glossary entries.

Rules (derived from the PDF layout):
  * a new table row (entry) starts 14.1 pt below the previous row; wrapped lines inside a row are 12.1 pt apart
  * 'Kapitel N: title' (14 pt) starts a chapter; label-column text without an English column is a part heading
  * a label like '1a', '8a ÜB', '10b' in the label column sets the current exercise for the following rows
"""
import json, re, sys

W = sys.argv[1]
lines = json.load(open(W + '/lines.json', encoding='utf-8'))

LABEL_RE = re.compile(r'^\s*(\d{1,2}[a-h]?(?:\s*ÜB)?)\s*$')

entries = []
chapter = 0
chapter_title = ''
part = ''
exercise = ''
cur = None
prev_y = None
prev_page = None


def close():
    global cur
    if cur is not None:
        entries.append(cur)
    cur = None


def join(a, b):
    if not a:
        return b
    if not b:
        return a
    a2 = a.rstrip()
    b2 = b.strip()
    if re.search(r'[A-Za-zÄÖÜäöüß]-$', a2) and b2[:1].isupper():
        return a2 + b2  # e.g. E-Mail- / Adresse
    return a2 + ' ' + b2


for r in lines:
    G = r['G']
    E = r['E']
    Lt = r['L']
    whole = (Lt + G).strip()
    # page header
    if r['y'] < 80 and whole.startswith('Deutsch'):
        continue
    if r['page'] == 1 and r['y'] < 110:
        continue
    if not whole and not E.strip():
        close()
        prev_y = r['y']; prev_page = r['page']
        continue
    # chapter heading
    if r['Lsize'] and r['Lsize'] > 13.5 and whole.startswith('Kapitel'):
        close()
        m = re.match(r'Kapitel\s*(\d+)\s*:\s*(.*)', whole)
        chapter = int(m.group(1)); chapter_title = m.group(2).strip()
        part = chapter_title; exercise = ''
        prev_y = r['y']; prev_page = r['page']
        continue
    # part heading: label col text continuing into G col, no English
    label_txt = Lt.strip()
    if label_txt and not LABEL_RE.match(Lt) and not E.strip():
        close()
        part = whole.strip()
        exercise = ''
        if part.lower().startswith('kurz und klar'):
            part = 'kurz und klar'
        prev_y = r['y']; prev_page = r['page']
        continue
    gap = (r['y'] - prev_y) if (prev_y is not None and prev_page == r['page']) else 99
    # every table row carries a glyph (label or a space) in the label column; wrapped lines do not
    new_row = r['Lx'] is not None or cur is None
    if label_txt:
        exercise = re.sub(r'\s+', ' ', LABEL_RE.match(Lt).group(1)).strip()
    if new_row:
        close()
        cur = dict(page=r['page'], y=r['y'], chapter=chapter, chapter_title=chapter_title, part=part,
                   exercise=exercise, G='', Gm='', E='', Gruns=[], Eruns=[], nlines=0)
    cur['G'] = join(cur['G'], G)
    cur['Gm'] = join(cur['Gm'], r['Gm'])
    cur['E'] = join(cur['E'], E)
    cur['Gruns'] += r['Gruns']
    cur['Eruns'] += r['Eruns']
    cur['nlines'] += 1
    prev_y = r['y']; prev_page = r['page']
close()

# drop rows without German or English text (should not happen)
bad = [e for e in entries if not e['G'].strip() or not e['E'].strip()]
for e in entries:
    e['G'] = re.sub(r'\s+', ' ', e['G']).strip()
    e['Gm'] = re.sub(r'\s+', ' ', e['Gm']).strip()
    e['E'] = re.sub(r'\s+', ' ', e['E']).strip()
    e['bold'] = any('b' in k and t.strip() for k, t in e['Gruns'])
for i, e in enumerate(entries, 1):
    e['id'] = i
json.dump(entries, open(W + '/entries_raw.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
from collections import Counter
cnt = Counter(e['chapter'] for e in entries)
print('total', len(entries))
print(sorted(cnt.items()))
print('rows missing a side:', len(bad))
for e in bad[:40]:
    print('  BAD', e['page'], e['y'], repr(e['G'][:60]), '|', repr(e['E'][:60]))
