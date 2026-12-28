// Finds the right dictionary entry for a word exactly as it is printed: "liest" -> lesen, "Büchern" -> das Buch,
// "kreuzen ... an" -> ankreuzen. Built from the site's vocabulary plus the basic words in lexicon-basic.js.
// Everything here is rule-based. Where a result is worked out rather than looked up, it says so (source / note).
import { BASIC, EXTRA, PEOPLE, PLACES } from './lexicon-basic.js';
import { sayEnglish, sayBengali } from './sound.js';

const VOWEL = /[aeiouäöüy]/;
export const FORMS = {
  base: null,
  pl: ['plural form', 'বহুবচন রূপ'], datpl: ['dative plural (plural + n)', 'বহুবচনের ডেটিভ রূপ'], gen: ['genitive form', 'জেনিটিভ (সম্বন্ধ) রূপ'],
  v1: ['ich-form, present', '“ich” (আমি)-এর বর্তমান রূপ'], v2: ['du-form, present', '“du” (তুমি)-এর বর্তমান রূপ'], v3: ['er/sie/es-form, present', '“er/sie/es” (সে)-এর বর্তমান রূপ'],
  v23: ['er/sie/es- or ihr-form, present', '“er/sie/es” বা “ihr”-এর বর্তমান রূপ'], v5: ['ihr-form, present', '“ihr” (তোমরা)-এর বর্তমান রূপ'],
  vimp: ['command form (du)', 'আদেশসূচক রূপ (তুমি)'], part: ['past participle (Partizip II), used with haben/sein', 'পার্টিসিপ II — haben/sein-এর সাথে অতীত বোঝায়'],
  pret: ['past form (Präteritum)', 'অতীত রূপ (প্রেটেরিটুম)'], zuinf: ['infinitive with zu', 'zu-সহ মূল ক্রিয়া'],
  sep: ['separable verb: the prefix goes to the end', 'বিচ্ছেদযোগ্য ক্রিয়া: উপসর্গ বাক্যের শেষে যায়'],
  adj: ['adjective with an ending', 'বিশেষণ + শেষ প্রত্যয়'], comp: ['comparative form (more …)', 'তুলনামূলক রূপ (আরও …)'],
  phrase: ['fixed expression: understand it as a whole', 'পুরোটা একসাথে একটি অর্থ দেয়'],
  compound: ['compound noun, meaning worked out from its parts', 'যৌগিক শব্দ — অংশগুলো থেকে অর্থ বের করা'],
};
const PREFIX = ['zusammen', 'zurück', 'weiter', 'wieder', 'statt', 'nach', 'fern', 'raus', 'hoch', 'fest', 'teil', 'auf', 'aus', 'bei', 'ein', 'her', 'hin', 'los', 'mit', 'vor', 'weg', 'weh', 'leid', 'frei', 'dazu', 'dran', 'ab', 'an', 'um', 'zu'];
const NO_GE = /^(be|ge|er|ver|ent|emp|zer|miss|über|unter|wieder)(?=.{3})/;

const eInsert = (stem) => /[dt]$/.test(stem) || /[^aeiouäöülrh][mn]$/.test(stem);
/** All regular forms of a simple verb: [form, key] */
function conjugate(inf, er, part) {
  const out = [], stem = inf.replace(/e?n$/, ''), ins = eInsert(stem) ? 'e' : '';
  const e3 = er || `${stem}${ins}t`;
  out.push([/[^aeiou]el$/.test(stem) ? `${stem.slice(0, -2)}le` : `${stem}e`, 'v1'], [e3, 'v3']);
  const base = /t$/.test(e3) && e3 !== stem ? e3.slice(0, -1) : e3; // er liest -> lies, er tritt -> tritt
  out.push([/(s|ß|z|x)$/.test(base) ? `${base}t` : `${base}st`, 'v2']);
  const ihr = `${stem}${ins}t`;
  if (ihr !== e3) out.push([ihr, 'v5']);
  out.push([base !== stem && /[ei]/.test(base) ? base : stem, 'vimp']);
  const weak = !part || new RegExp(`${stem}${ins}t$`).test(part);
  if (weak) for (const t of ['te', 'test', 'ten', 'tet']) out.push([`${stem}${ins}${t}`, 'pret']);
  out.push([part || `${NO_GE.test(inf) || /ieren$/.test(inf) ? '' : 'ge'}${stem}${ins}t`, 'part']);
  return out;
}

const strip = (s) => s.replace(/\s*\([^)]*\)/g, '').trim();
const POS = {
  noun: ['noun', 'বিশেষ্য'], verb: ['verb', 'ক্রিয়া'], adj: ['adjective / adverb', 'বিশেষণ / ক্রিয়া বিশেষণ'], prep: ['preposition', 'পদান্বয়ী অব্যয়'], pron: ['pronoun', 'সর্বনাম'],
  art: ['article', 'আর্টিকেল'], conj: ['conjunction', 'সংযোজক অব্যয়'], q: ['question word', 'প্রশ্নবোধক শব্দ'], num: ['number', 'সংখ্যা'], phrase: ['expression', 'বাক্যাংশ'], name: ['name', 'নাম'],
  part: ['particle', 'অব্যয়'], intj: ['interjection', 'আবেগসূচক শব্দ'], word: ['word', 'শব্দ'],
};
export const posLabel = (p) => POS[p] || POS.word;
const PREP = new Set('in an auf aus bei mit nach von zu für durch gegen ohne um über unter vor hinter neben zwischen seit ab bis pro außerhalb gegenüber'.split(' '));
const CONJ = new Set('und oder aber denn als wie dass weil sondern'.split(' '));
const QW = new Set('was wer wo wie wann warum woher wohin wen wem welche welcher welches'.split(' '));
const NUMW = new Set('null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig hundert einhundert tausend eintausend'.split(' '));
const PRONW = new Set('ich du er sie es wir ihr Sie mich dich ihn uns euch mir dir Ihnen man sich etwas nichts alles jemand alle beide'.split(' '));

export function createLexicon(vocab) {
  const forms = new Map(); // exact spelling -> analyses
  const phrases = new Map(); // first word (lower case) -> [{ words, a }]
  const seps = new Map(); // finite form without its prefix -> [{ prefix, a, key }]
  const byLemma = new Map();
  const add = (form, a, key = 'base') => {
    if (!form || form.length < 1) return;
    const list = forms.get(form) || [];
    if (!list.some((x) => x.a === a && x.key === key)) list.push({ a, key });
    forms.set(form, list);
  };
  const addVerb = (a, inf, er, part) => {
    const bar = inf.indexOf('|');
    if (bar > 0) {
      const pre = inf.slice(0, bar), simple = inf.slice(bar + 1);
      const p2 = part ? strip(part).replace(/^(hat|ist)\s+/, '') : null;
      const er2 = er ? strip(er).replace(/^(er|es)\s+/, '').replace(new RegExp(`\\s+${pre}$`), '') : null;
      add(pre + simple, a);
      add(`${pre}zu${simple}`, a, 'zuinf');
      const simplePart = p2 ? p2.replace(new RegExp(`^${pre}`), '') : null;
      for (const [f, k] of [[simple, 'sep'], ...conjugate(simple, er2, simplePart)]) {
        if (k === 'part') { add(p2 || pre + f, a, 'part'); continue; }
        const l = seps.get(f) || []; l.push({ prefix: pre, a, key: k }); seps.set(f, l);
      }
      return;
    }
    add(inf, a);
    conjugate(inf, er ? strip(er).replace(/^(er|es)\s+/, '') : null, part ? strip(part).replace(/^(hat|ist)\s+/, '') : null).forEach(([f, k]) => add(f, a, k));
  };
  const addNoun = (a) => {
    const n = a.noun, pl = a.pluralWord;
    add(n, a);
    if (a.article && !/^die$/.test(a.article) && !pl?.startsWith('__')) { add(`${n}s`, a, 'gen'); if (/(s|ß|z|x|d|t|g|b|ch|sch)$/.test(n)) add(`${n}es`, a, 'gen'); }
    if (pl && pl !== n) add(pl, a, 'pl');
    if (pl && !/[ns]$/.test(pl)) add(`${pl}n`, a, 'datpl');
  };
  const toCard = (o) => {
    const a = { source: 'dictionary', article: null, plural: null, number: null, ...o };
    if (!a.pron) a.pron = sayEnglish(a.article ? `${a.article.split('/')[0]} ${a.noun || a.lemma}` : a.lemma);
    a.pronBn = sayBengali(a.article ? `${a.article.split('/')[0]} ${a.noun || a.lemma}` : a.lemma.replace(/\|/g, ''));
    if (!byLemma.has(a.lemma)) byLemma.set(a.lemma, a);
    return a;
  };

  // ---------------------------------------------------------------- the glossary (1,976 entries)
  for (const e of vocab) {
    const head = e.de.split('\n')[0], first = strip(head);
    if (e.kind === 'noun') {
      const a = toCard({ entryId: e.id, lemma: e.noun, noun: e.noun, pos: 'noun', article: e.article, plural: e.plural ? `die ${e.plural}` : null, pluralWord: e.plural || null,
        number: e.number || (e.plural ? null : 'Sg'), en: e.en, bn: e.bn, m: e.m, pron: e.pron, ctx: e.ctx, chapter: e.chapter, source: 'glossary' });
      addNoun(a);
      if (e.number === 'Pl') a.plural = `die ${e.noun}`;
      continue;
    }
    const parts = head.replace(/\s*\([^)]*\)/g, '').split(/,\s*/), one = parts[0].trim();
    const isVerb = e.kind === 'verb' || (/^\(?to /.test(e.en) && /n$/.test(one)) || (/n$/.test(one) && /^(er|es) /.test(parts[1] || ''));
    const pos = isVerb ? 'verb' : / /.test(first) && !first.includes(',') ? 'phrase' : PREP.has(one) ? 'prep' : CONJ.has(one) ? 'conj' : QW.has(one) ? 'q' : NUMW.has(one) ? 'num'
      : PRONW.has(one) ? 'pron' : /^(der|die|das|ein|den|dem)$/.test(one) ? 'art' : /^(mein|dein|sein|ihr|unser|euer|Ihr|kein|jede|diese|andere)$/.test(one) ? 'pron' : /^[A-ZÄÖÜ]/.test(one) ? 'name' : 'adj';
    const a = toCard({ entryId: e.id, lemma: isVerb ? one : first, pos, en: e.en, bn: e.bn, m: e.m, pron: e.pron, ctx: e.ctx, chapter: e.chapter, source: 'glossary' });
    if (isVerb) { addVerb(a, one, parts.find((p) => /^(er|es) /.test(p)), parts.find((p) => /^(es )?(hat|ist) /.test(p))?.replace(/^es /, '')); continue; }
    if (/ /.test(one) && one.split(' ').length <= 4 && !one.includes('…')) {
      const ws = one.toLowerCase().split(' ');
      phrases.set(ws[0], [...(phrases.get(ws[0]) || []), { words: ws, a }]);
      continue;
    }
    parts.map((p) => strip(p)).filter((p) => p && !/ /.test(p)).forEach((p) => add(p, a));
  }
  // ---------------------------------------------------------------- extra everyday words, then the grammar words
  for (const x of EXTRA) {
    if (x.pos === 'noun') { addNoun(toCard({ ...x, noun: x.lemma, plural: x.pluralWord ? `die ${x.pluralWord}` : null, number: x.number || (x.pluralWord ? null : 'Sg') })); continue; }
    const a = toCard(x);
    if (x.pos === 'verb') addVerb(a, x.lemma, x.er, x.part);
    else if (/ /.test(x.lemma)) { const ws = x.lemma.toLowerCase().split(' '); phrases.set(ws[0], [...(phrases.get(ws[0]) || []), { words: ws, a }]); } else add(x.lemma, a);
  }
  const basics = new Map();
  for (const b of BASIC) {
    const old = byLemma.get(b.lemma);
    const a = toCard({ ...b, entryId: old ? old.entryId : undefined, lemma: b.lemma, source: 'dictionary' });
    basics.set(b.form, [...(basics.get(b.form) || []), { a, key: 'note', note: b.note }]);
  }

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function direct(w, first) {
    const out = [...(basics.get(w) || []), ...(forms.get(w) || [])];
    if (first || !out.length) {
      const low = w.charAt(0).toLowerCase() + w.slice(1);
      if (low !== w) for (const x of [...(basics.get(low) || []), ...(forms.get(low) || [])]) if (!out.includes(x)) out.push(x);
    }
    return out;
  }
  function adjective(w) {
    for (const end of ['en', 'em', 'er', 'es', 'e']) {
      if (!w.endsWith(end) || w.length - end.length < 3) continue;
      const stem = w.slice(0, -end.length);
      const hit = (forms.get(stem) || []).find((x) => x.a.pos === 'adj' && x.key === 'base') || (forms.get(`${stem}e`) || []).find((x) => x.a.pos === 'adj') || (/[^aeiou]l$/.test(stem) && (forms.get(`${stem.slice(0, -1)}el`) || []).find((x) => x.a.pos === 'adj'));
      if (hit) return [{ a: hit.a, key: 'adj', note: `-${end}` }];
      const part = (forms.get(stem) || []).find((x) => x.key === 'part');
      if (part) return [{ a: part.a, key: 'part', note: `-${end}` }];
    }
    if (/er$/.test(w)) { const hit = (forms.get(w.slice(0, -2)) || forms.get(w.slice(0, -1)) || []).find((x) => x.a.pos === 'adj'); if (hit) return [{ a: hit.a, key: 'comp' }]; }
    return [];
  }
  function number(w) {
    const units = { ein: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };
    const tens = { zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
    const m = w.toLowerCase().match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)$/);
    const h = w.toLowerCase().match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)hundert(?:und)?([a-zäöüß]*)$/);
    let n = m ? units[m[1]] + tens[m[2]] : null;
    const th = w.toLowerCase().replace(/[()]/g, '').match(/^([a-zäöüß]*?)tausend(?:und)?([a-zäöüß]*)$/);
    if (th && (th[1] || th[2])) { const part = (x) => (!x ? null : ({ ...units, ...tens, eins: 1, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, hundert: 100 })[x] ?? number(x)?.[0]?.a.value ?? null); const a = th[1] ? part(th[1]) : 1, b = th[2] ? part(th[2]) : 0; if (a != null && b != null) n = a * 1000 + b; }
    if (h) { const rest = h[2] ? number(h[2])?.[0]?.a.value ?? ({ ...units, ...tens, eins: 1, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 })[h[2]] : 0; n = rest == null ? null : units[h[1]] * 100 + rest; }
    if (n == null) return null;
    const bn = String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
    return [{ a: { lemma: w.toLowerCase(), pos: 'num', en: String(n), bn, value: n, source: 'worked out', pron: sayEnglish(w), pronBn: sayBengali(w) }, key: 'base' }];
  }
  function ordinal(w) {
    const m = w.match(/^(.+?)(ste|ten|te|ter|tes|tem|sten|ster|stes)$/);
    if (!m) return [];
    const irr = { ers: 'eins', drit: 'drei', sieb: 'sieben', ach: 'acht' };
    const base = irr[m[1]] || m[1], n = (forms.get(base) || []).find((x) => x.a.pos === 'num') || number(base)?.[0];
    if (!n) return [];
    const v = n.a.value ?? n.a.en, bn = n.a.bn;
    return [{ a: { lemma: `${base === m[1] ? base : m[1]}te`, pos: 'num', en: `${v} → ordinal number (…th)`, bn: `${bn} → ক্রমবাচক (${bn}তম)`, source: 'worked out', pron: sayEnglish(w), pronBn: sayBengali(w) }, key: 'base' }];
  }
  function compound(w) {
    if (!/^[A-ZÄÖÜ][a-zäöüß]{6,}$/.test(w)) return [];
    let best = null;
    for (let i = 3; i <= w.length - 3; i++) {
      const tail = cap(w.slice(i)), t = (forms.get(tail) || []).find((x) => x.a.pos === 'noun' && ['base', 'pl', 'datpl'].includes(x.key));
      if (!t || w.length - i < 3) continue;
      const headRaw = w.slice(0, i), tries = [headRaw, headRaw.replace(/s$/, ''), headRaw.replace(/n$/, ''), headRaw.replace(/en$/, ''), headRaw.replace(/e$/, ''), `${headRaw}e`, `${headRaw}en`];
      const h = tries.flatMap((x) => [...(forms.get(x) || []), ...(forms.get(x.toLowerCase()) || [])]).find((x) => ['noun', 'verb', 'adj', 'num', 'name', 'prep'].includes(x.a.pos) && x.a.lemma.length > 1);
      if (!h) continue;
      if (!best || w.length - i > best.len) best = { len: w.length - i, t, h, headRaw };
    }
    if (!best) return [];
    const { t, h, headRaw } = best, join = (x) => headRaw + x.toLowerCase(), sing = join(t.a.noun);
    const g = (s) => strip(String(s)).split(/[;,/]/)[0].replace(/^to /, '').trim();
    const a = { lemma: sing, noun: sing, pos: 'noun', article: t.a.article, plural: t.a.pluralWord ? `die ${join(t.a.pluralWord)}` : null, number: t.a.pluralWord ? null : t.a.number, source: 'worked out',
      en: `${g(h.a.en)} + ${g(t.a.en)}`, bn: `${g(h.a.bn)} + ${g(t.a.bn)}`, parts: [h.a.lemma.replace(/\|/g, ''), t.a.lemma], pron: sayEnglish(`${(t.a.article || '').split('/')[0]} ${sing}`), pronBn: sayBengali(`${(t.a.article || '').split('/')[0]} ${sing}`) };
    return [{ a, key: 'compound', also: t.key }];
  }

  /** Names of people and places, also with a genitive s ("Lauras"). */
  function name(w) {
    const n = PEOPLE.has(w) || PLACES.has(w) ? w : /s$/.test(w) && (PEOPLE.has(w.slice(0, -1)) || PLACES.has(w.slice(0, -1))) ? w.slice(0, -1) : /er$/.test(w) && PLACES.has(w.slice(0, -2)) ? w.slice(0, -2) : null;
    if (!n) return [];
    const place = PLACES.has(n);
    return [{ a: { lemma: n, pos: 'name', en: place ? 'place name' : 'name of a person', bn: place ? 'জায়গার নাম' : 'ব্যক্তির নাম', source: 'dictionary', pron: sayEnglish(n), pronBn: sayBengali(n) }, key: n === w ? 'base' : 'note', note: n === w ? null : /er$/.test(w) && place ? { en: `from / of ${n}`, bn: `${n}-এর` } : { en: `belonging to ${n} (-s)`, bn: `${n}-এর (-s)` } }];
  }
  /** Analyses for one printed word, best first. */
  function lookup(word, { first = false } = {}) {
    if (/^[^/|]+([/|][^/|]+){1,5}$/.test(word) && !/^\W/.test(word) && !/[@.]\w/.test(word)) {
      if (word.includes('|')) { const whole = direct(String(word).replace(/\|/g, '')); if (whole.length) return whole; } // "ein/eine", "trinke/esse": explain both sides
      const sides = String(word).split(/[/|]/), r = [sides[0], sides.at(-1)].map((x) => lookup(x, { first })[0]);
      if (/\/in(nen)?$/.test(word)) return lookup(sides[0], { first });
      if (r.every(Boolean)) return [{ a: { ...r[0].a, entryId: r[0].a.lemma === r[1].a.lemma ? r[0].a.entryId : undefined, lemma: r[0].a.lemma === r[1].a.lemma ? r[0].a.lemma : `${r[0].a.lemma.replace(/\|/g, '')} / ${r[1].a.lemma.replace(/\|/g, '')}`, article: null, plural: null, number: null,
        en: r[0].a.en === r[1].a.en ? r[0].a.en : `${r[0].a.en} / ${r[1].a.en}`, bn: r[0].a.bn === r[1].a.bn ? r[0].a.bn : `${r[0].a.bn} / ${r[1].a.bn}` }, key: 'note', note: { en: 'two forms to choose from', bn: 'দুটি বিকল্প রূপ' } }];
    }
    word = String(word).replace(/(\w)[\u2019']s$/, '$1'); // geht's -> geht (es)
    const w = String(word).replace(/^[^A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+$/g, '').replace(/^\(?ein\)(?=hundert|tausend)/, 'ein');
    if (!w) return [];
    let r = direct(w, first);
    if (!r.length) { const m = w.match(/^([a-zäöü]{2,8})l([a-zäöüß]{4,})$/); if (m && PREFIX.includes(m[1])) r = direct(m[1] + m[2]); } // an|rufen read as "anlrufen"
    if (!r.length) r = number(w) || [];
    if (!r.length && w.includes('-')) { const tail = w.split('-').pop(); const t = direct(tail).filter((x) => x.a.pos === 'noun'); if (t.length) r = t.map((x) => ({ ...x, a: { ...x.a, lemma: w, noun: w, source: 'worked out', en: `${w.split('-').slice(0, -1).join('-')} + ${x.a.en}`, bn: `${w.split('-').slice(0, -1).join('-')} + ${x.a.bn}`, plural: null }, key: 'compound' })); }
    if (!r.length) r = adjective(w.toLowerCase() === w ? w : first ? w.toLowerCase() : w);
    if (!r.length) r = compound(w);
    if (!r.length && first) r = adjective(w.toLowerCase());
    if (!r.length) r = ordinal(w.toLowerCase());
    if (!r.length) r = name(w);
    if (!r.length && /^[A-ZÄÖÜ]{3,}$/.test(w)) r = lookup(w.charAt(0) + w.slice(1).toLowerCase(), { first: true });
    return r;
  }
  const known = (w) => lookup(w, { first: true }).length > 0;

  /**
   * Explains the words of one sentence in context.
   * tokens: ["Kreuzen", "Sie", "an."] -> units [{ at: [0, 2], a, key, senses }], in reading order.
   */
  function explain(tokens) {
    const core = tokens.map((t) => String(t).replace(/^[^A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+$/g, ''));
    const taken = new Array(tokens.length).fill(false), units = [];
    const clauseEnd = (i) => { for (let k = i; k < tokens.length; k++) if (/[.!?;:,]["“”)]*$/.test(tokens[k])) return k; return tokens.length - 1; };
    const startsClause = (i) => i === 0 || /[.!?:]["“”)]*$/.test(tokens[i - 1]) || /^\d+[.)]?$/.test(tokens[i - 1]) || /^[„"“]/.test(tokens[i]);
    // 1) fixed expressions such as "Auf Wiedersehen", "noch einmal"
    for (let i = 0; i < core.length; i++) {
      if (taken[i]) continue;
      const c = (phrases.get(core[i].toLowerCase()) || []).filter((p) => p.words.every((w, k) => !taken[i + k] && (core[i + k] || '').toLowerCase() === w) && !p.words.slice(0, -1).some((_, k) => /[.!?,;:]$/.test(tokens[i + k])));
      const p = c.sort((a, b) => b.words.length - a.words.length)[0];
      if (!p) continue;
      p.words.forEach((_, k) => { taken[i + k] = true; });
      units.push({ at: p.words.map((_, k) => i + k), a: p.a, key: 'phrase', senses: [] });
    }
    // 2) separable verbs whose prefix stands at the end of the clause
    for (let i = 0; i < core.length; i++) {
      if (taken[i] || !core[i]) continue;
      const w = core[i], opts = seps.get(w) || (startsClause(i) ? seps.get(w.charAt(0).toLowerCase() + w.slice(1)) : null);
      if (!opts) continue;
      const end = clauseEnd(i);
      let j = -1;
      for (let k = end; k > i; k--) if (!taken[k] && opts.some((o) => o.prefix === core[k].toLowerCase())) { const nextWord = core[k + 1]; if (k === end || /^(und|oder|aber)$/.test(nextWord || '')) { j = k; break; } }
      if (j < 0) continue;
      const o = opts.find((x) => x.prefix === core[j].toLowerCase());
      taken[i] = taken[j] = true;
      units.push({ at: [i, j], a: o.a, key: 'sep', formKey: o.key, senses: [] });
    }
    // 3) every other word on its own
    core.forEach((w, i) => {
      if (taken[i] || !w) return;
      const all = rank(lookup(w, { first: startsClause(i) }), w, i, core, startsClause(i));
      if (!all.length) { units.push({ at: [i], a: null, word: w, key: 'unknown', senses: [] }); return; }
      units.push({ at: [i], ...all[0], senses: all.slice(1, 4) });
    });
    return units.sort((a, b) => a.at[0] - b.at[0]);
  }
  /** Picks the sense that fits the sentence; the others stay visible as alternatives. */
  function rank(list, w, i, core, first) {
    const next = core[i + 1] || '', prev = core[i - 1] || '', out = [];
    const seen = new Set();
    const pts = (x) => {
      let s = 0;
      const p = x.a.pos, isCap = /^[A-ZÄÖÜ]/.test(w);
      if (isCap && !first && (p === 'noun' || p === 'name')) s += 4;
      if (isCap && first && p === 'noun' && /^(der|die|das|ein|eine)$/i.test(prev)) s += 4;
      if (!isCap && p === 'noun') s -= 6;
      if (p === 'verb' && x.key === 'v3' && /^(er|sie|es|man|wer|das)$/i.test(prev + '')) s += 2;
      if (p === 'verb' && ['base'].includes(x.key) && /^(Sie|wir|sie)$/.test(next)) s += 2;
      if (w === 'Sie' && /formal/.test(x.a.en)) s += first ? 1 : 6;
      if (w === 'sie' || (w === 'Sie' && first)) { const plural = /(en|n|sind)$/.test(next); if (/they/.test(x.a.en)) s += plural ? 3 : -1; if (/^(she|her)/.test(x.a.en)) s += plural ? -1 : 3; }
      if (/^ihr$/i.test(w)) { if (/informal plural/.test(x.a.en)) s += /t$/.test(next) ? 4 : -1; if (/her|their/.test(x.a.en)) s += /^[A-ZÄÖÜ]/.test(next) ? 3 : 0; if (w === 'Ihr' && !first && /your \(formal/.test(x.a.en)) s += 5; }
      if (/^(der|die|das|den|dem)$/i.test(w)) { if (p === 'art') s += /^[A-ZÄÖÜ]/.test(next) || /(e|en)$/.test(next) ? 3 : 0; if (/this, that/.test(x.a.en) && /^(ist|sind|war|macht|geht|stimmt)$/.test(next)) s += 6; }
      if (x.key === 'note') s += 1;
      if (x.a.source === 'glossary') s += 0.5;
      return s;
    };
    for (const x of [...list].sort((a, b) => pts(b) - pts(a))) {
      const k = `${x.a.lemma}|${x.a.en}`;
      if (seen.has(k)) continue;
      seen.add(k); out.push(x);
    }
    return out;
  }
  return { lookup, known, explain, byLemma, size: forms.size };
}

/** Text that explains how the printed form relates to the dictionary form. */
export function formNote(unit) {
  if (unit.note && unit.key === 'note') return unit.note;
  if (unit.key === 'sep') { const f = FORMS[unit.formKey]; return { en: FORMS.sep[0] + (f && unit.formKey !== 'sep' ? ` (${f[0]})` : ''), bn: FORMS.sep[1] }; }
  const f = FORMS[unit.key];
  if (!f) return null;
  return { en: f[0] + (unit.note ? ` ${unit.note}` : '') + (unit.key === 'compound' && unit.a.parts ? `: ${unit.a.parts.join(' + ')}` : ''), bn: f[1] };
}
