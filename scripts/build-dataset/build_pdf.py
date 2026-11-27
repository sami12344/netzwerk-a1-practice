"""Build Netzwerk_neu_A1_DE_BN_EN_Print.pdf from work/vocab.json.
Two-pass: render HTML with headless Chrome, find chapter start pages, re-render with real contents page numbers,
then stamp running header/footer (chapter, first-last entry, page x of y) and bookmarks with PyMuPDF."""
import json, html, os, re, subprocess, sys, shutil
import pymupdf

W, OUT, TMP = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(TMP, exist_ok=True)
V = json.load(open(W + '/vocab.json', encoding='utf-8'))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
COL = {1: '#1E5B37', 2: '#1F4E79', 3: '#6B2C7E', 4: '#8A4300', 5: '#86203D', 6: '#00606A', 7: '#4A5420', 8: '#2D3A8C',
       9: '#7A5200', 10: '#563A94', 11: '#9E2238', 12: '#2A6458'}
PALE = {1: '#EAF4EC', 2: '#E9F0F8', 3: '#F3EAF6', 4: '#FBF0E6', 5: '#F8E9EE', 6: '#E5F3F4', 7: '#F0F3E6', 8: '#EAECF8',
        9: '#F9F2E3', 10: '#EFEBF8', 11: '#F9E8EB', 12: '#E7F2EF'}
e = lambda s: html.escape(str(s or ''))

chapters = {}
for v in V:
    c = chapters.setdefault(v['chapter'], dict(title=v['chapter_title'], first=v['id'], last=v['id'], start_page=v['page']))
    c['last'] = v['id']

CSS = """
@page { size: A4 portrait; margin: 17mm 13mm 15mm 13mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #111; background: #fff; }
.bn { font-family: 'Nirmala UI', 'Vrinda', sans-serif; }
h1 { font-size: 30pt; margin: 0 0 4mm; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: center; border: 1.2pt solid #1E5B37; padding: 18mm; break-after: page; }
.cover .band { height: 9mm; background: linear-gradient(90deg,#1E5B37,#1F4E79,#6B2C7E,#8A4300,#86203D,#00606A); margin-bottom: 10mm; }
.cover p { font-size: 12pt; line-height: 1.5; max-width: 150mm; }
.page { break-after: page; }
h2 { font-size: 17pt; color: #1E5B37; margin: 0 0 4mm; }
table.toc { width: 100%; border-collapse: collapse; font-size: 11pt; }
table.toc th { background: #1E5B37; color: #fff; text-align: left; padding: 2.2mm 2.5mm; }
table.toc td { border-bottom: 0.6pt solid #b9c8bd; padding: 2mm 2.5mm; }
table.toc td.n { white-space: nowrap; font-variant-numeric: tabular-nums; }
table.key { width: 100%; border-collapse: collapse; font-size: 10pt; }
table.key td { border: 0.5pt solid #c7d3ca; padding: 1.3mm 2mm; vertical-align: top; }
table.key td:first-child { font-weight: 700; white-space: nowrap; width: 26mm; }
.note { font-size: 10pt; color: #333; line-height: 1.45; }
.chapter { break-before: page; }
.chband { color: #fff; padding: 4mm 5mm; border-radius: 1.5mm; margin-bottom: 4mm; break-after: avoid; }
.chband .k { font-size: 10pt; letter-spacing: .08em; text-transform: uppercase; opacity: .95; }
.chband .t { font-size: 19pt; font-weight: 700; margin-top: 1mm; }
.chband .r { font-size: 10pt; margin-top: 1mm; }
.grid { display: block; }
.pair { display: flex; gap: 4mm; margin-bottom: 3.2mm; break-inside: avoid; page-break-inside: avoid; align-items: stretch; }
.pair > .card { flex: 1 1 0; min-width: 0; }
.pair > .spacer { flex: 1 1 0; }
.part { font-weight: 700; font-size: 11.5pt; padding: 1.2mm 2.5mm; border-left: 2.2mm solid; margin: 1mm 0 3.2mm; break-after: avoid; page-break-after: avoid; }
.card { border: 0.9pt solid #777; border-radius: 1.6mm; padding: 2.3mm 3mm 2.6mm; break-inside: avoid; page-break-inside: avoid; background: #fff; }
.top { display: flex; align-items: center; gap: 2mm; font-size: 8.5pt; margin-bottom: 1.2mm; }
.no { color: #fff; font-weight: 700; padding: .35mm 1.6mm; border-radius: 1mm; font-size: 9pt; letter-spacing: .02em; }
.ref { color: #444; }
.lk { margin-left: auto; font-weight: 700; text-decoration: none; border: 0.7pt solid; border-radius: 1mm; padding: .2mm 1.6mm; font-size: 8.5pt; }
.de { font-size: 15pt; font-weight: 700; line-height: 1.2; }
.pl { font-size: 9.5pt; color: #333; margin-top: .3mm; }
.pr { font-size: 10.5pt; color: #222; margin-top: .8mm; }
.pr b { font-weight: 600; }
.row { margin-top: 1.1mm; line-height: 1.33; }
.lab { display: inline-block; font-size: 7.2pt; font-weight: 700; letter-spacing: .05em; padding: .1mm 1mm; border-radius: .7mm; margin-right: 1.2mm; vertical-align: 1px; color: #fff; }
.bnrow { font-size: 12pt; line-height: 1.45; }
.ctx { font-size: 10pt; color: #222; }
.ex { font-style: italic; border-left: 1.4mm solid; padding: .6mm 0 .6mm 2mm; margin-top: 1.3mm; }
"""


def card(v):
    c = COL[v['chapter']]
    lines = v['de'].split('\n')
    pl = ''.join(f'<div class="pl">{e(x)}</div>' for x in lines[1:])
    sect = v['exercise'] or v['part']
    return (f'<div class="card" style="border-top:2.2mm solid {c}">'
            f'<div class="top"><span class="no" style="background:{c}">#{v["id"]:04d}</span>'
            f'<span class="ref">S.{v["page"]} · {v["pos"]} · {e(sect)}</span>'
            f'<a class="lk" style="color:{c};border-color:{c}" href="{e(v["audio"])}">▶ Listen</a></div>'
            f'<div class="de">{e(lines[0])}</div>{pl}'
            f'<div class="pr">Say: <b>{e(v["pron"])}</b></div>'
            f'<div class="row bnrow bn"><span class="lab" style="background:{c}">BN</span>{e(v["bn"])}</div>'
            f'<div class="row"><span class="lab" style="background:{c}">EN</span>{e(v["en"])}</div>'
            f'<div class="row ctx"><span class="lab" style="background:#555">USE</span>{e(v["ctx"])}</div>'
            f'<div class="ex" style="border-color:{c};background:{PALE[v["chapter"]]}">{e(v["ex"])}</div>'
            f'</div>')


def build_html(toc_pages):
    out = ['<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Netzwerk neu A1 · DE–BN–EN</title>',
           f'<style>{CSS}</style></head><body>']
    out.append('<div class="cover"><div class="band"></div><h1>Netzwerk neu A1</h1>'
               '<div style="font-size:18pt;font-weight:600;color:#1E5B37">German · বাংলা · English — study cards</div>'
               '<p>All 1,976 entries of the <i>Netzwerk neu A1</i> German–English glossary, in book order, with the article and plural, an English-spelling '
               'pronunciation, the meaning in Bangladeshi Bengali and English, a usage note and a short German example sentence.</p>'
               '<p>Every card has a permanent number (<b>#0001–#1976</b>). The same number is used in the spreadsheet and on the practice website, '
               'so on paper you can find the audio of any card on the website. In the digital PDF, <b>▶ Listen</b> opens the spoken German.</p>'
               '<p class="note">Personal study copy built from the Klett glossary (© Ernst Klett Sprachen GmbH, Stuttgart 2020), which may be copied for one’s own learning and teaching. '
               'Bengali, usage notes and most example sentences are AI-written and were checked automatically and by hand, not by a native-speaker teacher.</p></div>')
    # contents + key
    rows = ''.join(f'<tr><td><b>Kapitel {k}</b></td><td>{e(c["title"])}</td><td class="n">#{c["first"]:04d} – #{c["last"]:04d}</td>'
                   f'<td class="n">{c["last"] - c["first"] + 1}</td><td class="n">{c["start_page"]}</td><td class="n">{toc_pages.get(k, ("000", "000"))[0]} – {toc_pages.get(k, ("000", "000"))[1]}</td></tr>'
                   for k, c in sorted(chapters.items()))
    out.append('<div class="page"><h2>Contents</h2><table class="toc"><tr><th>Chapter</th><th>Title</th><th>Entry numbers</th><th>Entries</th><th>Glossary page</th><th>PDF pages</th></tr>'
               + rows + '<tr><td colspan="3"><b>Total</b></td><td class="n"><b>1976</b></td><td></td><td></td></tr></table>'
               '<p class="note" style="margin-top:5mm">Each vocabulary page shows its first and last entry number at the top, so you can print just the pages for your next '
               'practice set (for example #0031–#0060). Cards keep the glossary order; “S.20 · 17 · 1a” means glossary page 20, 17th entry on that page, exercise 1a.</p>'
               '<h2 style="margin-top:7mm">Pronunciation key</h2><table class="key">'
               + ''.join(f'<tr><td>{e(a)}</td><td>{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in [
                   ('CAPITALS', 'stressed syllable', 'die Oma → dee OH-mah'),
                   ('ah · ay · eh', 'father · day (no glide) · bed', 'Tag tahk · gehen GAY-en'),
                   ('ee · i · oh · o · oo', 'see · sit · go (rounded) · hot · food', 'Kino KEE-noh · du doo'),
                   ('ue', 'ü: say “ee” and round your lips as for “oo”', 'Tür tuer'),
                   ('oe', 'ö: say “eh” and round your lips as for “oh”', 'hören HOE-ren'),
                   ('y / ow / oy', 'ei as in my · au as in how · eu as in boy', 'mein mine · Haus hows · neu noy'),
                   ('uh · ah (end)', 'final -e as in sofa · final -er, open “a”, r not rolled', 'danke DAHN-kuh · Koffer KOF-ah'),
                   ('kh', 'ach-sound after a, o, u, au: back of the tongue near the soft palate, breathe out', 'Buch bookh'),
                   ('hh', 'ich-sound elsewhere: tongue raised flat to the hard palate, a whispered “h” as in huge', 'ich ihh · Mädchen MAYT-hhen'),
                   ('ch · sh · ts · z', 'church · sch · German z · s before a vowel', 'Deutsch doych · zehn tsayn · sie zee'),
                   ('v · f · y · kv', 'German w · v · j · qu', 'Wein vine · Vater FAH-tah · ja yah'),
                   ('der / die / das', 'masculine / feminine / neuter; die is also the plural of all three', 'der Koffer · die Oma · das Wort · die Omas')])
               + '</table></div>')
    for k, c in sorted(chapters.items()):
        col = COL[k]
        out.append(f'<section class="chapter"><div class="chband" style="background:{col}"><div class="k">Chapter {k} of 12</div>'
                   f'<div class="t">Kapitel {k}: {e(c["title"])}</div><div class="r">Entries {c["first"]}–{c["last"]} · {c["last"] - c["first"] + 1} words · glossary page {c["start_page"]}</div></div><div class="grid">')
        groups = []
        for v in [x for x in V if x['chapter'] == k]:
            if not groups or groups[-1][0] != v['part']:
                groups.append((v['part'], []))
            groups[-1][1].append(v)
        for part, items in groups:
            out.append(f'<div class="part" style="border-color:{col};background:{PALE[k]}">{e(part)}</div>')
            for j in range(0, len(items), 2):
                pair = items[j:j + 2]
                out.append('<div class="pair">' + ''.join(card(x) for x in pair) + ('<div class="spacer"></div>' if len(pair) == 1 else '') + '</div>')
        out.append('</div></section>')
    out.append('</body></html>')
    return ''.join(out)


def render(htm, pdf):
    fn = os.path.join(TMP, 'book.html')
    open(fn, 'w', encoding='utf-8').write(htm)
    if os.path.exists(pdf):
        os.remove(pdf)
    prof = os.path.join(TMP, 'chrome-profile')
    cmd = [CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', f'--user-data-dir={prof}',
           '--virtual-time-budget=30000', '--run-all-compositor-stages-before-draw', f'--print-to-pdf={pdf}', 'file:///' + fn.replace('\\', '/')]
    subprocess.run(cmd, check=True, timeout=600, capture_output=True)
    return pymupdf.open(pdf)


def chapter_pages(doc):
    starts = {}
    for i, p in enumerate(doc):
        t = p.get_text()
        for m in re.finditer(r'CHAPTER (\d+) OF 12', t):
            starts.setdefault(int(m.group(1)), i + 1)
    res = {}
    ks = sorted(starts)
    for j, k in enumerate(ks):
        end = (starts[ks[j + 1]] - 1) if j + 1 < len(ks) else doc.page_count
        res[k] = (starts[k], end)
    return res


raw = os.path.join(TMP, 'pass1.pdf')
doc = render(build_html({}), raw)
cp = chapter_pages(doc)
n1 = doc.page_count
doc.close()
toc = {k: (f'{a}', f'{b}') for k, (a, b) in cp.items()}
raw2 = os.path.join(TMP, 'pass2.pdf')
doc = render(build_html(toc), raw2)
cp2 = chapter_pages(doc)
assert cp2 == cp, (cp, cp2)
# ---- per-page entry ranges, stamping
N = doc.page_count
page_ids = {}
for i, p in enumerate(doc):
    ids = [int(x) for x in re.findall(r'#(\d{4})\b', p.get_text())]
    if i >= 2:
        page_ids[i] = ids
chap_of_page = {}
for k, (a, b) in cp.items():
    for pg in range(a, b + 1):
        chap_of_page[pg - 1] = k
for i, p in enumerate(doc):
    W_, H_ = p.rect.width, p.rect.height
    # hide the machine marker text in chapter bands by painting over? (it is rendered as part of the band label, keep visible as 'CHAPTER-START')
    if i in page_ids and page_ids[i]:
        k = chap_of_page.get(i)
        lo, hi = min(page_ids[i]), max(page_ids[i])
        head = f'Netzwerk neu A1 · Kapitel {k}: {chapters[k]["title"]}'
        rng = f'Entries #{lo:04d} to #{hi:04d}'
        p.insert_text((36.8, 30), head, fontname='helv', fontsize=8.5, color=(0.2, 0.2, 0.2))
        tw = pymupdf.get_text_length(rng, fontname='hebo', fontsize=10)
        p.insert_text((W_ - 36.8 - tw, 30.5), rng, fontname='hebo', fontsize=10, color=(0, 0, 0))
        p.draw_line((36.8, 35), (W_ - 36.8, 35), color=(0.6, 0.6, 0.6), width=0.5)
    foot = f'Page {i + 1} of {N}'
    tw = pymupdf.get_text_length(foot, fontname='helv', fontsize=9)
    p.insert_text(((W_ - tw) / 2, H_ - 18), foot, fontname='helv', fontsize=9, color=(0.2, 0.2, 0.2))
    p.insert_text((36.8, H_ - 18), 'German · Bengali · English study cards', fontname='helv', fontsize=7.5, color=(0.4, 0.4, 0.4))
tocl = [[1, 'Cover', 1], [1, 'Contents and pronunciation key', 2]]
for k, (a, b) in sorted(cp.items()):
    tocl.append([1, f'Kapitel {k}: {chapters[k]["title"]} (#{chapters[k]["first"]:04d}–#{chapters[k]["last"]:04d})', a])
doc.set_toc(tocl)
doc.set_metadata({'title': 'Netzwerk neu A1 – German · Bengali · English study cards', 'author': 'Built for personal study',
                  'subject': '1,976 numbered vocabulary cards from the Netzwerk neu A1 glossary', 'keywords': 'Deutsch, Bengali, A1, Netzwerk neu'})
doc.save(OUT, garbage=3, deflate=True)
json.dump(dict(pages=N, chapters=cp, page_ids={str(k): v for k, v in page_ids.items()}), open(os.path.join(W, 'pdf_map.json'), 'w'))
print('pages', N, 'chapters', cp)
