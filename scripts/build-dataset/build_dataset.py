"""Merge parsed source entries + written content + overrides into the master dataset (vocab.json)
and run automatic consistency checks. Usage: python build_dataset.py <workdir>"""
import json, re, sys, glob, unicodedata
from urllib.parse import quote

W = sys.argv[1]
base = json.load(open(W + '/entries_base.json', encoding='utf-8'))
TTS = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=de&client=tw-ob&q='

# ---------- content
content = {}
problems = []
for fn in sorted(glob.glob(W + '/content/c_*.txt')):
    for ln, line in enumerate(open(fn, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line.strip():
            continue
        parts = line.split('|')
        if len(parts) < 5 or len(parts) > 8:
            problems.append(f'{fn}:{ln} has {len(parts)} fields')
            continue
        parts += [''] * (8 - len(parts))
        i = int(parts[0])
        if i in content:
            problems.append(f'duplicate id {i}')
        content[i] = dict(zip(['id', 'pron', 'bn', 'ctx', 'ex', 'en', 'spoken', 'note'], parts))
missing = [e['id'] for e in base if e['id'] not in content]
if missing:
    problems.append(f'missing content ids: {missing[:20]} (+{len(missing)})')

overrides = {}
for line in open(W + '/overrides.txt', encoding='utf-8'):
    if not line.strip() or line.startswith('#'):
        continue
    i, f, v = line.rstrip('\n').split('|', 2)
    overrides.setdefault(int(i), {})[f] = v.replace('\\n', '\n')

# ---------- helpers
VOW = re.compile(r'(aa|ee|oo|ie|ei|ai|au|eu|äu|ey|ay|[aeiouyäöü])', re.I)


def syll_index_marked(token_marked):
    """index (0-based) of the vowel group carrying the first stress mark in a Gm token"""
    m = re.search(r'[\[{]', token_marked)
    if not m:
        return None
    before = re.sub(r'[\[\]{}]', '', token_marked[:m.start()])
    return len(VOW.findall(before))


def caps_index(pron_word):
    syl = pron_word.split('-')
    idx = [k for k, s in enumerate(syl) if re.sub(r"[^A-Za-z]", '', s) and re.sub(r"[^A-Za-z]", '', s).isupper()]
    return idx[0] if len(idx) == 1 else (None if not idx else -1), len(syl)


def norm(s):
    s = s.lower()
    for a, b in (('ä', 'a'), ('ö', 'o'), ('ü', 'u'), ('ß', 'ss')):
        s = s.replace(a, b)
    return s


def tokens(s):
    return [t for t in re.findall(r"[A-Za-zÄÖÜäöüß]+", s)]


ARTS = {'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'sich'}

out = []
stress_mismatch = []
example_flags = []
for e in base:
    c = content.get(e['id'], {})
    ov = overrides.get(e['id'], {})
    printed_de = [x for x in e['g_ex'] if x.strip()]
    printed_en = e['e_ex']
    ex_raw = c.get('ex', '').strip()
    if ex_raw in ('=', '=1', '=2'):
        k = 1 if ex_raw == '=2' else 0
        if len(printed_de) <= k:
            problems.append(f"id {e['id']}: '=' but no printed example")
            ex, status = '', 'missing'
        else:
            ex, status = printed_de[k], 'printed'
    else:
        ex = ex_raw
        status = 'adapted' if printed_de else 'added'
    spoken = (c.get('spoken') or ov.get('spoken') or e['spoken_auto']).strip()
    display = ov.get('display') or e['display_auto']
    if e.get('abbr') and e['kind'] == 'noun':
        first, *rest = display.split('\n')
        display = '\n'.join([f"{first} ({e['abbr']})"] + rest)
    elif e.get('abbr'):
        display = f"{display} (= {e['abbr']})"
    en = (c.get('en') or e['en_auto']).strip()
    note = c.get('note', '').strip()
    review = []
    if note.startswith('REVIEW'):
        review.append('English meaning / example (see note)')
    # lemma for links
    if e['kind'] == 'noun':
        lemma = e['noun']
    elif e['kind'] == 'verb':
        lemma = e['g_head'].split(',')[0].replace('|', '').strip()
    else:
        lemma = re.sub(r'\(.*?\)', '', e['g_head']).replace('|', '').strip()
    lemma_one = lemma if ' ' not in lemma else None
    links = {
        'dwds': ('https://www.dwds.de/wb/' + quote(lemma_one)) if lemma_one else ('https://www.dwds.de/?q=' + quote(lemma)),
        'duden': 'https://www.duden.de/suchen/dudenonline/' + quote(lemma),
    }
    # ---- stress check (single-word heads only)
    stress = 'n/a'
    gm_tokens = [t for t in re.findall(r"[\w\[\]{}|\-]+", e['Gm']) if re.search(r'[\[{]', t)]
    p_words = [w for w in c.get('pron', '').replace(',', ' ').split() if w not in ('dair', 'dee', 'dahs', 'zihh')]
    if gm_tokens and len(p_words) == 1 and len(gm_tokens) >= 1:
        gi = syll_index_marked(gm_tokens[0].replace('|', ''))
        ci, n = caps_index(p_words[0])
        if gi is not None and ci is not None and ci >= 0:
            if n == 1:
                stress = 'agrees (one syllable)'
            elif gi == ci:
                stress = 'agrees with printed stress mark'
            else:
                stress = f'differs (printed vowel group {gi + 1}, respelling syllable {ci + 1})'
                stress_mismatch.append((e['id'], e['Gm'], c.get('pron')))
    # ---- example contains target?
    tgt = [t for t in tokens(spoken) if t.lower() not in ARTS]
    ex_tok = [norm(t) for t in tokens(ex)]
    ok = False
    for t in tgt:
        nt = norm(t)
        stem = nt[:4] if len(nt) >= 5 else nt
        if any(x.startswith(stem) or (len(nt) >= 6 and nt[2:6] in x) for x in ex_tok):
            ok = True
            break
    if not ok and tgt:
        example_flags.append((e['id'], spoken, ex))
    rec = dict(
        id=e['id'], ref=e['ref'], page=e['page'], pos=e['pos_on_page'], chapter=e['chapter'],
        chapter_title=e['chapter_title'], part=e['part'], exercise=e['exercise'],
        de=display, pron=c.get('pron', ''), bn=c.get('bn', ''), en=en, ctx=c.get('ctx', ''),
        ex=ex, ex_status=status, spoken=spoken, audio=TTS + quote(spoken),
        kind=e['kind'], article=e['art'], noun=e['noun'], plural=e['plural'], number=e['number'],
        orig_de=e['G'], orig_en=e['E'], stress_marked=e['Gm'], learn_word=e['bold'],
        printed_ex_de=' // '.join(printed_de), printed_ex_en=' // '.join(printed_en),
        note=note, correction=note.startswith('CORR'), review=review, links=links,
        stress_check=stress, ex_contains_target=ok,
    )
    out.append(rec)

# Unicode normalisation (NFC) everywhere
for r in out:
    for k, v in list(r.items()):
        if isinstance(v, str):
            r[k] = unicodedata.normalize('NFC', v)

json.dump(out, open(W + '/vocab.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('records', len(out))
print('problems', len(problems))
for p in problems[:50]:
    print('  ', p)
print('stress mismatches', len(stress_mismatch))
for s in stress_mismatch:
    print('  S', s)
print('example flags', len(example_flags))
for s in example_flags:
    print('  X', s)
from collections import Counter
print(Counter(r['ex_status'] for r in out))
print(Counter(r['stress_check'].split(' (')[0] for r in out))
