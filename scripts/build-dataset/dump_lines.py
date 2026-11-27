"""Dump every visual line of the glossary PDF with column split, stress marks and style flags.

Output: work/lines.json  (list of dicts) and work/lines.txt (human readable)
Stress markup in German text:  [x] = short stressed vowel (dot below), {xx} = long stressed vowel (underline)
Style markup: bold runs wrapped in **..** are not inserted; instead each char keeps flags.
"""
import json, sys
import pymupdf

SRC = sys.argv[1]
OUT = sys.argv[2]

doc = pymupdf.open(SRC)
all_lines = []
for pno in range(doc.page_count):
    page = doc[pno]
    chars = []
    rd = page.get_text('rawdict')
    for b in rd['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                for c in s['chars']:
                    x0, y0, x1, y1 = c['bbox']
                    chars.append(dict(c=c['c'], x0=x0, x1=x1, oy=c['origin'][1], font=s['font'], size=round(s['size'], 2)))
    # underline drawings (long stress)
    unders = []
    for dr in page.get_drawings():
        r = dr['rect']
        if r.height < 1.6 and 1 < r.width < 40 and dr.get('fill') == (0.0, 0.0, 0.0):
            unders.append((r.x0, r.x1, r.y0))
    # drop header/footer
    body = [ch for ch in chars if 95 < ch['oy'] < 780 or (pno > 0 and 60 < ch['oy'] < 780)]
    body = [ch for ch in body if 'Arial' not in ch['font']]
    # baselines from normal-size chars
    normal = sorted(set(round(ch['oy'], 1) for ch in body if abs(ch['size'] - 11.0) < 0.05 or ch['size'] >= 13.9))
    baselines = []
    for y in normal:
        if not baselines or y - baselines[-1] > 3.0:
            baselines.append(y)
    def nearest(y):
        best = None
        for bl in baselines:
            if bl - 1.0 <= y <= bl + 3.5:
                if best is None or abs(y - bl) < abs(y - best):
                    best = bl
        return best
    lines = {}
    for ch in body:
        bl = nearest(ch['oy'])
        if bl is None:
            # stray
            bl = round(ch['oy'], 1)
            baselines.append(bl)
        lines.setdefault(bl, []).append(ch)
    for bl in sorted(lines):
        lc = sorted(lines[bl], key=lambda c: (c['x0'], 0 if c['c'] != ' ' else 1))
        # remove spurious spaces overlapping a previous non-space glyph
        clean = []
        for ch in lc:
            if ch['c'] == ' ' and clean and clean[-1]['c'] != ' ' and ch['x0'] < clean[-1]['x1'] - 0.3:
                continue
            if ch['c'] == ' ' and clean and clean[-1]['c'] == ' ' and abs(ch['x0'] - clean[-1]['x0']) < 0.5:
                continue
            clean.append(ch)
        cols = {'L': [], 'G': [], 'E': []}
        for ch in clean:
            col = 'L' if ch['x0'] < 115 else ('G' if ch['x0'] < 316 else 'E')
            # stress
            st = ''
            if col == 'G' and ch['c'].strip():
                if ch['size'] > 11.05 and ch['size'] < 13 and ch['oy'] - bl > 1.0:
                    st = 's'
                else:
                    cx = (ch['x0'] + ch['x1']) / 2
                    for (ux0, ux1, uy) in unders:
                        if ux0 - 0.5 <= cx <= ux1 + 0.5 and 0 <= uy - bl <= 4.5:
                            st = 'l'
            cols[col].append(dict(c=ch['c'], b='Bold' in ch['font'], i='Ital' in ch['font'], st=st, size=ch['size'], x=round(ch['x0'], 1)))
        def plain(lst):
            return ''.join(c['c'] for c in lst)
        def marked(lst):
            out = []
            i = 0
            while i < len(lst):
                c = lst[i]
                if c['st'] == 's':
                    out.append('[' + c['c'] + ']')
                elif c['st'] == 'l':
                    j = i
                    while j < len(lst) and lst[j]['st'] == 'l':
                        j += 1
                    out.append('{' + ''.join(x['c'] for x in lst[i:j]) + '}')
                    i = j
                    continue
                else:
                    out.append(c['c'])
                i += 1
            return ''.join(out)
        def styled(lst):
            # b = bold, i = italic, n = normal ; return run list
            runs = []
            for c in lst:
                k = ('b' if c['b'] else '') + ('i' if c['i'] else '') or 'n'
                if runs and runs[-1][0] == k:
                    runs[-1][1] += c['c']
                else:
                    runs.append([k, c['c']])
            return runs
        rec = dict(page=pno + 1, y=bl,
                   L=plain(cols['L']), G=plain(cols['G']), E=plain(cols['E']),
                   Gm=marked(cols['G']),
                   Gruns=styled(cols['G']), Eruns=styled(cols['E']), Lruns=styled(cols['L']),
                   Lx=cols['L'][0]['x'] if cols['L'] else None,
                   Gx=cols['G'][0]['x'] if cols['G'] else None,
                   Ex=cols['E'][0]['x'] if cols['E'] else None,
                   Lsize=max([c['size'] for c in cols['L']], default=None),
                   Gsize=max([c['size'] for c in cols['G']], default=None))
        all_lines.append(rec)

with open(OUT + '/lines.json', 'w', encoding='utf-8') as f:
    json.dump(all_lines, f, ensure_ascii=False, indent=0)
with open(OUT + '/lines.txt', 'w', encoding='utf-8') as f:
    for r in all_lines:
        f.write(f"p{r['page']:02d} y{r['y']:6.1f} |{r['L']!s:12.12}|{r['Gm']:<60}|{r['E']}\n")
print(len(all_lines), 'lines')
