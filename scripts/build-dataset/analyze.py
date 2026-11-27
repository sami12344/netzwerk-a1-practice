"""Derive the automatic fields for each entry: headword vs printed example, noun article/plural,
verb infinitive, spoken target, default English sense, entry-number-on-page.
Writes work/entries_base.json and work/view_XX.txt (compact reading views, 100 entries each)."""
import json, re, sys

W = sys.argv[1]
E = json.load(open(W + '/entries_raw.json', encoding='utf-8'))

UML = {'a': 'ä', 'o': 'ö', 'u': 'ü', 'A': 'Ä', 'O': 'Ö', 'U': 'Ü'}


def umlaut(word):
    # last 'au' / 'aa' / a / o / u in the word gets the umlaut
    m = None
    for mm in re.finditer(r'(au|Au|aa|Aa|a|o|u|A|O|U)', word):
        # skip the u of 'eu', 'qu'
        if mm.group(0) in ('u', 'U') and mm.start() > 0 and word[mm.start() - 1] in 'eEqQ':
            continue
        m = mm
    if not m:
        return word
    g = m.group(0)
    if g.lower() == 'au':
        rep = ('Äu' if g[0] == 'A' else 'äu')
    elif g.lower() == 'aa':
        rep = ('Ä' if g[0] == 'A' else 'ä')
    else:
        rep = UML[g]
    return word[:m.start()] + rep + word[m.end():]


def plural_of(sing, nota):
    nota = nota.strip().replace('¨', '"').replace('“', '"').replace('”', '"')
    if not nota:
        return None
    if nota[0] not in '-"':
        return nota  # full printed plural
    uml = nota.startswith('"')
    suf = nota.lstrip('"').lstrip('-')
    base = umlaut(sing) if uml else sing
    return base + suf


def split_examples(runs, text):
    """Return (head, example) using italic runs that open with '('."""
    s = ''
    flags = []
    for k, t in runs:
        s += t
        flags += [('i' in k)] * len(t)
    # find italic segments beginning with '('
    ex_parts = []
    head_chars = []
    i = 0
    n = len(s)
    in_ex = False
    depth = 0
    buf = ''
    for i, ch in enumerate(s):
        if not in_ex and ch == '(' and flags[i]:
            in_ex = True; depth = 0; buf = ''
        if in_ex:
            buf += ch
            if ch == '(':
                depth += 1
            elif ch == ')':
                depth -= 1
                if depth == 0:
                    ex_parts.append(buf); in_ex = False
        else:
            head_chars.append(ch)
    if in_ex and buf:
        ex_parts.append(buf)
    head = re.sub(r'\s+', ' ', ''.join(head_chars)).strip()
    exs = [re.sub(r'\s+', ' ', p).strip() for p in ex_parts]
    exs = [p[1:-1].strip() if p.startswith('(') and p.endswith(')') else p.strip('()').strip() for p in exs]
    return head, exs


NOUN_RE = re.compile(r'^(der/die|die/der|der/das|das/der|die/das|das/die|der|die|das)\s+([A-ZÄÖÜ][^,()]*?)\s*(?:,\s*([^()]+?))?\s*(\((?:Sg|Pl)\.[^)]*\))?\s*$')

out = []
page_counter = {}
for e in E:
    page_counter[e['page']] = page_counter.get(e['page'], 0) + 1
    e['pos_on_page'] = page_counter[e['page']]
    e['ref'] = f"S.{e['page']}-{e['pos_on_page']:02d}"
    for fld in ('G', 'Gm'):
        e[fld] = re.sub(r'(?<=\s)([ÄÖÜ]) (?=[a-zäöüß])', lambda m: m.group(1), e[fld])
    e['Gruns'] = [[k, re.sub(r'(?<=\s)([ÄÖÜ]) (?=[a-zäöüß])', lambda m: m.group(1), t)] for k, t in e['Gruns']]
    g_head, g_ex = split_examples(e['Gruns'], e['G'])
    e_head, e_ex = split_examples(e['Eruns'], e['E'])
    abbr = None
    keep = []
    for x in g_ex:
        xs = x.strip()
        if xs in ('Pl.', 'Sg.') or xs.startswith('Sg.') or xs.startswith('Pl.'):
            g_head = (g_head + ' (' + xs + ')').strip()
        elif xs == 'sich':
            g_head = (g_head + ' (sich)').strip()
        elif xs.startswith('='):
            abbr = xs.lstrip('=').strip()
        else:
            keep.append(x)
    # English examples that are only abbreviation notes or empty
    e_ex = [x for x in e_ex if x.strip() and not x.strip().startswith('=')]
    g_ex = keep
    # fallback: non-italic parenthetical sentence in the German head
    m2 = re.match(r'^(.*?)\s*\(([^()]*[ .?!][^()]*)\)\s*$', g_head)
    if not g_ex and m2 and not re.match(r'^\s*(\+|Sg|Pl|sich|=)', m2.group(2)):
        g_head = m2.group(1).strip()
        g_ex = [m2.group(2).strip()]
    e['abbr'] = abbr
    e['g_head'] = g_head
    e['g_ex'] = g_ex
    e['e_head'] = e_head
    e['e_ex'] = e_ex
    # --- type detection
    kind = 'other'
    art = None; noun = None; nota = None; plural = None; number = None
    m = NOUN_RE.match(g_head)
    if m:
        kind = 'noun'
        art, noun, nota, num = m.group(1), m.group(2).strip(), m.group(3), m.group(4)
        if num:
            number = 'Sg' if 'Sg' in num else 'Pl'
        if nota:
            plural = plural_of(noun, nota)
    elif re.search(r',\s*(er|sie|es|man)\s+\S+', g_head) or re.search(r'\|', g_head) or re.match(r'^(sich\s+)?[a-zäöü]+(e[nl]|ern|eln)\b', g_head) and False:
        kind = 'verb'
    e['kind'] = kind
    e['art'] = art; e['noun'] = noun; e['nota'] = nota; e['plural'] = plural; e['number'] = number
    # --- spoken target (auto default)
    if kind == 'noun':
        if '/' in art:
            a1, a2 = art.split('/')
            spoken = f"{a1} {noun}, {a2} {noun}"
        elif False:
            a1, a2 = art.split('/')
            spoken = f"{a1} {noun}, {a2} {noun}"
        else:
            spoken = f"{art} {noun}"
    elif kind == 'verb':
        spoken = g_head.split(',')[0].strip()
    else:
        spoken = g_head
    msich = re.match(r'^(.*?)\s*\(sich\)\s*$', spoken)
    if msich:
        spoken = 'sich ' + msich.group(1)
    spoken = re.sub(r'\(\+\s*[ADG]\.\)', '', spoken)
    spoken = re.sub(r'\((Sg|Pl)\.[^)]*\)', '', spoken)
    spoken = spoken.replace('|', '')
    spoken = re.sub(r'\s+', ' ', spoken).strip().rstrip(',').strip()
    e['spoken_auto'] = spoken
    # --- display A (auto)
    if kind == 'noun':
        first = f"{art} {noun}"
        if number == 'Pl':
            second = 'Plural only'
        elif number == 'Sg':
            second = 'Singular only'
        elif plural:
            pl_art = 'die'
            second = f"Plural · {pl_art} {plural}"
        else:
            second = ''
        e['display_auto'] = first + ('\n' + second if second else '')
    else:
        e['display_auto'] = g_head
    # default English sense: head without 'here:' marker
    en = re.sub(r'^\s*here\s*:\s*', '', e_head).strip()
    e['en_auto'] = en
    out.append(e)

json.dump(out, open(W + '/entries_base.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

# compact views
for start in range(0, len(out), 100):
    chunk = out[start:start + 100]
    with open(W + f'/view_{start // 100 + 1:02d}.txt', 'w', encoding='utf-8') as f:
        for e in chunk:
            exs = ' // '.join(f"{a} = {b}" for a, b in zip(e['g_ex'], e['e_ex'] + [''] * 5)) if e['g_ex'] else ''
            pl = f" [PL:{e['plural']}]" if e['plural'] else ''
            f.write(f"{e['id']} {e['exercise'] or e['part'][:12]}| {e['Gm'] if not e['g_ex'] else e['Gm'].split('(')[0].strip() if e['kind']!='other' else e['Gm']}{pl} || {e['e_head']}" + (f" || EX: {exs}" if exs else '') + "\n")
from collections import Counter
print(Counter(e['kind'] for e in out))
print('nouns with notation but no plural:', [e['id'] for e in out if e['kind'] == 'noun' and e['nota'] and not e['plural']])
