// Finds the right dictionary entry for a word exactly as it is printed: "liest" -> lesen, "Büchern" -> das Buch,
// "kreuzen ... an" -> ankreuzen. Built from the site's vocabulary plus the basic words in lexicon-basic.js.
// Everything here is rule-based. Where a result is worked out rather than looked up, it says so (source / note).
import { BASIC, EXTRA, PEOPLE, PLACES } from './lexicon-basic.js';
import { SHORT, LABEL, FORM_OF } from './lexicon-more.js';
import { MAIN, FORM_EN, ORDINAL, HERE } from './lexicon-sense.js';
import { inContext } from './lexicon-context.js';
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
  form: ['another form of the same word', 'একই শব্দের অন্য রূপ'],
  phrase: ['fixed expression: understand it as a whole', 'পুরোটা একসাথে একটি অর্থ দেয়'],
  compound: ['compound noun, meaning worked out from its parts', 'যৌগিক শব্দ — অংশগুলো থেকে অর্থ বের করা'],
};
const PREFIX = ['zusammen', 'zurück', 'weiter', 'wieder', 'statt', 'nach', 'fern', 'raus', 'hoch', 'fest', 'teil', 'auf', 'aus', 'bei', 'ein', 'her', 'hin', 'los', 'mit', 'vor', 'weg', 'weh', 'leid', 'frei', 'dazu', 'dran', 'ab', 'an', 'um', 'zu'];
const NO_GE = /^(be|ge|er|ver|ent|emp|zer|miss|über|unter|wieder)(?=.{3})/;

const eInsert = (stem) => /[dt]$/.test(stem) || /[^aeiouäöülrhmn][mn]$/.test(stem); // atmet, öffnet - but stimmt, kennt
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
  part: ['particle', 'অব্যয়'], abbr: ['abbreviation', 'সংক্ষেপ'], sign: ['sign on the page', 'পাতার চিহ্ন'], intj: ['interjection', 'আবেগসূচক শব্দ'], word: ['word', 'শব্দ'], foreign: ['English word', 'ইংরেজি শব্দ'],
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
  const addNoun = (d, a = d) => {
    const n = d.noun, pl = d.pluralWord;
    add(n, a);
    if (a.article && !/^die$/.test(a.article) && !pl?.startsWith('__')) { add(`${n}s`, a, 'gen'); if (/(s|ß|z|x|d|t|g|b|ch|sch)$/.test(n)) add(`${n}es`, a, 'gen'); }
    if (pl && pl !== n) add(pl, a, 'pl');
    if (pl && !/[ns]$/.test(pl)) add(`${pl}n`, a, 'datpl');
    if (a.number === 'Pl' && !/[ns]$/.test(n)) add(`${n}n`, a, 'datpl');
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
    const isVerb = e.kind === 'verb' || (/^\(?to /.test(e.en) && /n$/.test(one) && !PREP.has(one)) || (/n$/.test(one) && /^(er|es) /.test(parts[1] || ''));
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
  const course = new Map();
  for (const a of byLemma.values()) course.set(`${a.pos === 'noun' ? 'noun' : a.pos === 'verb' ? 'verb' : 'word'}:${a.lemma}`, a);
  for (const x of EXTRA) {
    const same = course.get(`${x.pos === 'noun' ? 'noun' : x.pos === 'verb' ? 'verb' : 'word'}:${x.lemma}`);
    if (same) {
      if (x.pos === 'noun') { if (!same.pluralWord && x.pluralWord) { same.pluralWord = x.pluralWord; same.plural = `die ${x.pluralWord}`; same.number = null; } addNoun({ ...same, pluralWord: same.pluralWord || x.pluralWord }, same); } else if (x.pos === 'verb') addVerb(same, x.lemma, x.er, x.part);
      continue;
    }
    if (x.pos === 'noun') { addNoun(toCard({ ...x, noun: x.lemma, plural: x.pluralWord ? `die ${x.pluralWord}` : null, number: x.number || (x.pluralWord ? null : 'Sg') })); continue; }
    const a = toCard(x);
    if (x.pos === 'verb') addVerb(a, x.lemma, x.er, x.part);
    else if (/ /.test(x.lemma)) { const ws = x.lemma.toLowerCase().split(' '); phrases.set(ws[0], [...(phrases.get(ws[0]) || []), { words: ws, a }]); } else add(x.lemma, a);
  }
  const basics = new Map();
  for (const b of BASIC) {
    const old = byLemma.get(b.lemma);
    const a = toCard({ ...b, entryId: old ? old.entryId : undefined, lemma: b.lemma, source: 'dictionary' });
    let note = b.note, here = b.pos === 'verb' ? FORM_EN.get(b.form) || null : null; // "war" = was, "mich" = me
    const c = note && note.en.match(/^(accusative|dative|genitive): (.+)$/), u = note && note.en.match(/^(us|you), (accusative and dative)$/);
    if (c) { here = { en: c[2], bn: note.bn.replace(/^[^:]*:\s*/, '') }; note = { en: `${c[1]} form of ${b.lemma}`, bn: `${b.lemma}-এর ${note.bn.split(':')[0]} রূপ` }; }
    if (u) { here = { en: u[1] === 'you' ? 'you (several friends)' : u[1], bn: note.bn.replace(/\s*\([^)]*\)/, '') }; note = { en: `accusative and dative form of ${b.lemma}`, bn: `${b.lemma}-এর কর্ম ও ডেটিভ রূপ` }; }
    basics.set(b.form, [...(basics.get(b.form) || []), { a, key: 'note', note, here }]);
  }

  for (const [form, lemma, en, bn] of FORM_OF) { const old = byLemma.get(lemma); add(form, old || toCard({ lemma, pos: 'word', en, bn }), 'form'); }

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function direct(w, first) {
    const out = [...(basics.get(w) || []), ...(forms.get(w) || [])];
    if (first || !out.length || out.every((x) => x.key === 'gen')) {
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
    if (h && !(th && n != null)) { const rest = h[2] ? number(h[2])?.[0]?.a.value ?? ({ ...units, ...tens, eins: 1, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19 })[h[2]] : 0; n = rest == null ? null : units[h[1]] * 100 + rest; }
    if (n == null) return null;
    const bn = String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
    return [{ a: { lemma: w.toLowerCase(), pos: 'num', en: String(n), bn, value: n, source: 'worked out', pron: sayEnglish(w), pronBn: sayBengali(w) }, key: 'base' }];
  }
  function ordinal(w) {
    const o = w.match(/^(.+?)(e|en|er|es|em)$/), known1 = o && ORDINAL.get(o[1]);
    if (known1) return [{ a: { lemma: `${o[1]}e`, pos: 'num', ...known1, source: 'dictionary', pron: sayEnglish(w), pronBn: sayBengali(w) }, key: 'base', ord: true }];
    const m = w.match(/^(.+?)(ste|ten|te|ter|tes|tem|sten|ster|stes)$/);
    if (!m) return [];
    const irr = { ers: 'eins', drit: 'drei', sech: 'sechs', sieb: 'sieben', ach: 'acht' };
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
  const labels = new Map(), label = (k, w) => { const id = `${k}|${w}`; if (!labels.has(id)) labels.set(id, { lemma: w, ...LABEL[k], source: 'dictionary', pron: '', pronBn: '', label: k }); return labels.get(id); };
  const shorts = new Map([...SHORT].map(([k, a]) => [k, { ...a, pron: sayEnglish(k), pronBn: sayBengali(k) }]));
  /** Abbreviations, exercise letters and web addresses: printed on every page, but no dictionary words. */
  function signOf(word) {
    const t = String(word).trim(), w = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    if (!w) return null;
    if (/^(https?:|www\.)|@\w|\w\.(de|com|net|org|eu|ch|at)\b/i.test(t)) return [{ a: label('web', t.replace(/[(),;]+/g, '')), key: 'base' }];
    if (shorts.has(w) && (!forms.has(w) || /[A-Z]{2}/.test(w) || /\.$/.test(t)) && !(basics.has(w) && !/\.$/.test(t))) return [{ a: shorts.get(w), key: 'base' }];
    if (/^[\s,;(\u00a8"“”.]*[-\u2013.]+\(?[a-zäöü]{1,3}\)?[a-zäöü]{0,4}(\/-?[a-zA-Zäöü]{1,7})*\)?[,.;:)]*$/.test(t)) return [{ a: label('ending', t.replace(/[,.;:]+$/, '')), key: 'base' }];
    if (/^(be|ent|emp\(?f?\)?|er|ge|ver|zer|miss)-[,.;:)\s]*$/.test(t)) return [{ a: label('prefix', t.replace(/[,.;:]+$/, '')), key: 'base' }];
    if (/^\W*\d{1,2}[a-k]([-\u2013][a-k])?\W*$/.test(t)) return [{ a: label('task', t.replace(/[(),;.]+/g, '')), key: 'base' }];
    if (/^\d{1,2}\/\d{1,2}[a-k]?([-\u2013][a-k])?\W*$/.test(t) || /^\d{1,2}\/k\s?&\s?k/.test(t)) return [{ a: label('ref', t), key: 'base' }];
    if (/^[A-Za-zÄÖÜäöüß]$/.test(w) || /^[A-Z][-\u2013][A-Z]$/.test(w)) return [{ a: label('letter', w), key: 'base' }];
    if (/^(sch|scht|schp|st|sp|ei|eu|au|äu|ai|ie|ee|eh|ff|nn|mm|tt|ch|ck|ng|pf|qu|tz|en|er|el|es)$/.test(w) && !forms.has(w) && !basics.has(w)) return [{ a: label('sound', w), key: 'base' }];
    return null;
  }
  const headOf = (w) => { const h = w.split('-').slice(0, -1).join('-'), x = direct(h, true)[0], g = (t) => strip(String(t)).split(/[;,/]/)[0].replace(/^to /, '').trim(); return x ? { en: g(x.a.en), bn: g(x.a.bn) } : { en: h, bn: h }; };
  /** A label given by whoever prepared the page: a name, a place, a piece of a puzzle word. */
  const labelled = (k, w) => (LABEL[k] ? { a: label(k, w), key: 'base' } : null);
  /** Analyses for one printed word, best first. */
  function lookup(word, { first = false } = {}) {
    const sign = signOf(word);
    if (sign) return sign;
    const times = String(word).match(/^(\d+)[-\u2013]?mal[.,;:!?]*$/);
    if (times) return [{ a: { lemma: `${times[1]}-mal`, pos: 'num', en: times[1] === '1' ? 'once' : times[1] === '2' ? 'twice' : `${times[1]} times`, bn: `${times[1].replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])} বার`, source: 'dictionary', pron: sayEnglish('mal'), pronBn: sayBengali('mal') }, key: 'base' }];
    if (/^[^/|+]+([/|+][^/|+]+){1,7}$/.test(word) && !/^[^\p{L}(]/u.test(word) && !/[@.]\w/.test(word)) {
      const plain = String(word).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
      if (plain.includes('/')) { const e = direct(plain, first).filter((x) => x.a.pos === 'noun' || x.a.pos === 'phrase'); if (e.length) return e; } // "Ja-/Nein-Frage" is one entry
      if (word.includes('|')) { const whole = direct(plain.replace(/\|/g, '')); if (whole.length) return whole; } // "ein/eine", "trinke/esse": explain every side
      if (/\/in(nen)?[.,;:)]*$/.test(word)) return lookup(plain.split('/')[0], { first });
      const sides = plain.split(/[/|+]/).map((x) => x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')).filter((x) => x.length > 1 || /^[A-ZÄÖÜ]$/.test(x)), found = sides.map((x) => settle(lookup(x, { first }), x)[0]);
      if (found.length === 1 && found[0]) return [found[0]];
      if (found.length > 1 && found.every(Boolean)) {
        const uniq = (f) => [...new Set(found.map(f))], en = uniq((x) => (x.here || x.a).en), lem = uniq((x) => x.a.lemma.replace(/\|/g, ''));
        return [{ a: { ...found[0].a, entryId: lem.length === 1 ? found[0].a.entryId : undefined, lemma: lem.join(' / '), article: null, plural: null, number: null, en: en.join(' / '), bn: uniq((x) => (x.here || x.a).bn).join(' / ') }, key: 'note', note: { en: 'forms to choose from', bn: 'বিকল্প রূপ' } }];
      }
    }
    word = String(word).replace(/(\w)[\u2019']s$/, '$1'); // geht's -> geht (es)
    const w = String(word).replace(/^\(?\p{L}+-\)(?=\p{Lu})/u, '').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '').replace(/^\(?ein\)(?=hundert|tausend)/, 'ein').replace(/\((\p{L}+)$/u, '$1');
    if (!w) return [];
    let r = direct(w, first);
    if (r.length && r.every((x) => x.a.pos === 'verb' && /^v/.test(x.key))) r = [...r, ...adjective(w), ...(first ? adjective(w.toLowerCase()) : [])]; // "Liebe" Anna, die "offene" Tür
    if (ORDINAL.has(w.toLowerCase().replace(/(e|en|er|es|em)$/, '')) && !ORDINAL.has(w.toLowerCase())) r = [...ordinal(w.toLowerCase()), ...r.filter((x) => x.a.pos === 'verb')];
    if (!r.length) for (const p of PREFIX) if (w.startsWith(p) && /^[l\]|I!]/.test(w.slice(p.length))) { r = direct(p + w.slice(p.length + 1)); if (r.length) break; } // an|rufen read as "anlrufen"
    if (!r.length) r = number(w) || [];
    if (!r.length && /^[A-Za-zÄÖÜäöüß]+([-|·][a-zäöüß]+)+$/.test(w)) r = direct(w.replace(/[-|·]/g, ''), first); // printed in syllables: "Fe-ri-en"
    if (!r.length && w.includes('-')) { const tail = w.split('-').pop(); const t = direct(tail).filter((x) => x.a.pos === 'noun'); if (t.length) r = t.map((x) => ({ ...x, a: { ...x.a, lemma: w, noun: w, source: 'worked out', en: `${headOf(w).en} + ${x.a.en}`, bn: `${headOf(w).bn} + ${x.a.bn}`, plural: null }, key: 'compound' })); }
    if (!r.length) r = adjective(w.toLowerCase() === w ? w : first ? w.toLowerCase() : w);
    if (!r.length && /^[A-ZÄÖÜ].*-(Straße|Str|Platz|Allee|Gasse)$/.test(w)) r = [{ a: label('place', w), key: 'base' }];
    if (!r.length && (PLACES.has(w) || PEOPLE.has(w))) r = name(w); // Salzburg is a town, not salt + castle
    if (!r.length) r = compound(w);
    if (!r.length && first) r = adjective(w.toLowerCase());
    if (!r.length) r = ordinal(w.toLowerCase());
    if (!r.length) r = name(w);
    if (!r.length && /^[A-ZÄÖÜ][a-zäöüß]/.test(w)) r = adjective(w.toLowerCase()); // the Englische Garten, etwas Schönes
    if (!r.length && /(.)\1\1/.test(w)) r = direct(w.replace(/(.)\1{2,}/g, '$1'), true); // laaang, gaaaanz
    if (!r.length && /^[A-ZÄÖÜ].*(straße|strasse|gasse|allee|str)$/.test(w)) r = [{ a: label('place', w), key: 'base' }];
    if (!r.length && /^[A-ZÄÖÜ]{3,}$/.test(w)) r = lookup(w.charAt(0) + w.slice(1).toLowerCase(), { first: true });
    return r;
  }
  const known = (w) => lookup(w, { first: true }).length > 0;

  /**
   * Explains the words of one sentence in context.
   * tokens: ["Kreuzen", "Sie", "an."] -> units [{ at: [0, 2], a, key, senses }], in reading order.
   */
  /** whole: false leaves fixed expressions apart, so that every word keeps its own form (the grammar needs that). */
  function explain(tokens, labels = [], { whole = true } = {}) {
    const core = tokens.map((t) => String(t).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
    const taken = new Array(tokens.length).fill(false), units = [];
    const clauseEnd = (i) => { for (let k = i; k < tokens.length; k++) if (/[.!?;:,]["“”)]*$/.test(tokens[k])) return k; return tokens.length - 1; };
    // words the page was labelled with: names, puzzle words, pieces of a word
    labels.forEach((k, i) => { const x = k && labelled(k, String(tokens[i]).replace(/^[„"“(]+|[.,;:!?”")]+$/g, '')); if (x) { taken[i] = true; units.push({ at: [i], ...x, senses: [] }); } });
    const startsClause = (i) => i === 0 || /[.!?:]["“”)]*$/.test(tokens[i - 1]) || /^\d+[.)]?$/.test(tokens[i - 1]) || /^[„"“]/.test(tokens[i]);
    // endings (-nen), prefixes (ver-) and section numbers (2/k&k) are read from the raw text
    tokens.forEach((t, i) => { if (taken[i]) return; const x = /^\W*[-\u2013.]|^(be|ent|emp\(?f?\)?|er|ge|ver|zer|miss)-\W*$|\/k\s?&|^\W*\d{1,2}[a-k]([-\u2013][a-k])?\W*$|^\d{1,2}\/\d{1,2}[a-k]?([-\u2013][a-k])?\W*$|^[A-Z][-\u2013][A-Z]$|@|www\./.test(t) ? signOf(t) : null; if (x && x[0].a.label) { taken[i] = true; units.push({ at: [i], ...x[0], senses: [] }); } });
    // 0) a word cut at the end of a line: "Vorspei-" + "senplatte"
    for (let i = 0; i < core.length - 1; i++) {
      if (taken[i] || !/[A-Za-zÄÖÜäöüß]{2}[-\u2010\u00ad]$/.test(tokens[i]) || !/^[a-zäöüß]{2}/.test(tokens[i + 1]) || /^(und|oder|bis|sowie|bzw)\b/.test(tokens[i + 1])) continue;
      const whole = core[i] + core[i + 1], all = rank(lookup(whole, { first: startsClause(i) }), whole, i, core, startsClause(i));
      if (!all.length && (known(core[i]) || known(core[i + 1]))) continue;
      taken[i] = taken[i + 1] = true;
      units.push(all.length ? { at: [i, i + 1], ...all[0], joined: whole, senses: all.slice(1, 4) } : { at: [i, i + 1], a: null, word: whole, joined: whole, key: 'unknown', senses: [] });
    }
    // 1) fixed expressions such as "Auf Wiedersehen", "noch einmal"
    for (let i = 0; whole && i < core.length; i++) {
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
      // "Sehen Sie die Karte von Deutschland, Österreich und der Schweiz an." - a list with commas in between
      if (j < 0 && startsClause(i) && /^(Sie|Ihr|ihr)$/.test(core[i + 1] || '')) { const stop = tokens.findIndex((t, k) => k > i && /[.!?;:]["“”)]*$/.test(t)); if (stop > end && !taken[stop] && opts.some((o) => o.prefix === core[stop].toLowerCase())) j = stop; }
      if (j < 0) continue;
      const o = opts.find((x) => x.prefix === core[j].toLowerCase());
      taken[i] = taken[j] = true;
      units.push({ at: [i, j], a: o.a, key: 'sep', formKey: o.key, senses: [] });
    }
    // 3) every other word on its own
    core.forEach((w, i) => {
      if (taken[i] || !w) return;
      const all = rank(lookup(/^\d+[-\u2013]?mal\b/.test(tokens[i]) ? tokens[i] : w, { first: startsClause(i) }), w, i, core, startsClause(i), tokens);
      if (/^(Herrn?|Frau|Familie)$/.test(core[i - 1] || '') && /^[A-ZÄÖÜ][a-zäöüß]/.test(w) && !/^(Doktor|Professor|Direktor|Mann)/.test(w) && !/[.!?]$/.test(tokens[i - 1])) { // "Frau Koch" is a name, not a cook
        units.push({ at: [i], a: { lemma: w, pos: 'name', en: 'family name', bn: 'পারিবারিক নাম (পদবি)', source: 'dictionary', pron: sayEnglish(w), pronBn: sayBengali(w) }, key: 'base', senses: all.filter((x) => x.a.pos !== 'name').slice(0, 1) }); return;
      }
      if (!all.length) { units.push({ at: [i], a: null, word: w, key: 'unknown', senses: [] }); return; }
      units.push({ at: [i], ...all[0], senses: all.slice(1, 3) });
    });
    const place = (x) => PLACES.has(x) || /land$|reich$|^(USA|China|Japan|Syrien|Italien|Spanien|Polen|Hause)$/.test(x || ''), person = (x) => /^[A-ZÄÖÜ]/.test(x || '') && !(forms.get(x) || []).some((y) => y.a.pos === 'noun' && y.a.lemma !== 'Koch') || PEOPLE.has(x);
    for (const u of units) {
      if (!u.a || u.a.label || (u.at.length > 1 && u.key !== 'sep') || u.key === 'phrase') continue;
      const i = u.at[0], w = core[i];
      if (u.a.pos === 'art' && /^(der|die|das|den|dem|des)$/i.test(w)) { const n = agree(w.toLowerCase(), units, i); if (n) u.note = n; }
      const at = (k) => core[k] || String(tokens[k] || '').replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''), c = { w, i, core, tokens, prev: at(i - 1), next: at(i + 1), next2: at(i + 2), end: clauseEnd(i), last: i === core.length - 1, place, person, named: (x) => PEOPLE.has(x) };
      const hit = u.key === 'sep' ? null : HERE.find(([re, test]) => re.test(w) && test(c));
      if (hit && !(u.a.pos === 'noun' && !/^(Frau|Herrn?|Mann|Uhr|Karten?)$/.test(w))) { u.here = { en: hit[2], bn: hit[3] }; }
      else { const h = inContext(u.a.lemma, { ...c, key: u.key, units }); if (h && h.en !== u.a.en) u.here = h; }
    }
    return units.sort((a, b) => a.at[0] - b.at[0]);
  }
  /** Which case an article shows, read from the noun it belongs to: "der Stadt" is feminine dative. */
  function agree(art, units, i) {
    const k = units.find((u) => u.a && u.a.pos === 'noun' && u.at[0] > i && u.at[0] <= i + 3 && u.a.article);
    if (!k || units.some((u) => u.a && u.at[0] > i && u.at[0] < k.at[0] && !['adj', 'num', 'name'].includes(u.a.pos))) return null;
    const g = k.a.article.split('/')[0], pl = k.key === 'pl' || k.key === 'datpl' || k.a.number === 'Pl', sg = !pl || (k.a.pluralWord === k.a.noun && k.a.number !== 'Pl');
    const G = { der: ['masculine', 'পুংলিঙ্গ'], die: ['feminine', 'স্ত্রীলিঙ্গ'], das: ['neuter', 'ক্লীবলিঙ্গ'] }[g], K = { nom: ['nominative (subject)', 'কর্তা'], acc: ['accusative (object)', 'কর্ম'], na: ['nominative or accusative', 'কর্তা বা কর্ম'], dat: ['dative', 'ডেটিভ'], gen: ['genitive', 'জেনিটিভ'] };
    const c = art === g && sg ? (g === 'der' ? 'nom' : 'na') : pl && art === 'die' ? 'pl' : pl && art === 'den' ? 'pldat' : pl && art === 'der' ? 'plgen' : art === 'den' && g === 'der' ? 'acc' : art === 'dem' && g !== 'die' ? 'dat' : art === 'der' && g === 'die' ? 'dat' : art === 'des' && g !== 'die' ? 'gen' : null;
    if (!c) return null;
    if (c === 'pl') return { en: 'plural', bn: 'বহুবচন' }; if (c === 'pldat') return { en: 'plural, dative', bn: 'বহুবচন, ডেটিভ' }; if (c === 'plgen') return { en: 'plural, genitive', bn: 'বহুবচন, জেনিটিভ' };
    return { en: `${G[0]}, ${K[c][0]}`, bn: `${G[1]}, ${K[c][1]}` };
  }
  const mains = new Map();
  /** The overall meaning of a word the course lists several times ("Karte": card, ticket, map). */
  function main(a) {
    const m = MAIN.get(a.lemma.replace(/\|/g, ''));
    if (!m || a.source === 'worked out' || (m.pos !== '*' && m.pos !== a.pos) || (a.lemma === 'sein' && a.pos === 'pron') || a.pos === 'phrase') return a;
    const id = `${a.lemma}|${a.pos}|${a.article || ''}`;
    if (!mains.has(id)) mains.set(id, { ...a, en: m.en, bn: m.bn });
    return mains.get(id);
  }
  const settle = (list, w) => rank(list, w, 0, [w], true);
  /** Picks the sense that fits the sentence; the others stay visible as alternatives. */
  function rank(list, w, i, core, first, tokens = core) {
    const comma = /[,;:]$/.test(tokens[i] || '');
    const next = core[i + 1] || '', prev = core[i - 1] || '', out = [];
    const seen = new Set();
    const pts = (x) => {
      let s = 0;
      const p = x.a.pos, isCap = /^[A-ZÄÖÜ]/.test(w);
      if (isCap && !first && (p === 'noun' || p === 'name')) s += 4;
      if (isCap && first && p === 'noun' && /^(der|die|das|ein|eine)$/i.test(prev)) s += 4;
      // "Zahlen und Buchstaben", "Fragen zu Orten": nouns, unless the verb is meant: "Zahlen Sie", "Zahlen, bitte!", "Fragen und antworten Sie"
      if (isCap && first && p === 'noun' && /^(Zahlen|Fragen|Antworten|Bitten)$/.test(w) && (core.filter(Boolean).length > 1 || w === 'Zahlen') && !/^(Sie|wir|bitte)$/i.test(next) && !(/^(und|oder)$/.test(next) && /^\p{Ll}/u.test(core[i + 2] || ''))) s += 5;
      if (!isCap && p === 'noun') s -= 6;
      if (p === 'verb' && x.key === 'v3' && /^(er|sie|es|man|wer|das)$/i.test(prev + '')) s += 2;
      if (p === 'verb' && ['base'].includes(x.key) && /^(Sie|wir|sie)$/.test(next)) s += 2;
      if (w === 'Sie' && /formal/.test(x.a.en)) s += first ? 1 : 6;
      if (w === 'sie' || (w === 'Sie' && first)) { const verb = (y) => (forms.get(y) || basics.get(y) || forms.get(y.toLowerCase()) || basics.get(y.toLowerCase()) || []).some((z) => z.a.pos === 'verb'), v = verb(prev) ? prev : next, plural = /(en|n|sind)$/.test(v) && !/^(bin|kann)$/.test(v); if (/they/.test(x.a.en)) s += plural ? 3 : -1; if (/^(she|her)/.test(x.a.en)) s += plural ? -1 : 3; }
      if (/^ihr$/i.test(w)) { if (/informal plural/.test(x.a.en)) s += /t$/.test(next) ? 4 : -1; if (/her|their/.test(x.a.en)) s += /^[A-ZÄÖÜ]/.test(next) ? 3 : 0; if (w === 'Ihr' && !first && /your \(formal/.test(x.a.en)) s += 5; }
      if (/^(der|die|das|den|dem)$/i.test(w)) { if (p === 'art') s += /^[A-ZÄÖÜ]/.test(next) || /(e|en)$/.test(next) ? 3 : 0; if (/this, that/.test(x.a.en) && /^(ist|sind|war|macht|geht|stimmt)$/.test(next)) s += 6; }
      const near = (re, back, ahead) => core.slice(Math.max(0, i - back), i + ahead + 1).some((y, k) => k !== Math.min(i, back) && re.test(y));
      if (/^heiße$/i.test(w) && p === 'verb' && near(/^ich$/i, 3, 1)) s += 6; // "Ich heiße Mia" is not hot
      if (w === 'Achten' && p === 'verb' && next === 'Sie') s += 6;
      if (w === 'Frau' && p === 'noun' && /^(die|der|eine|einer|meine|meiner|deine|deiner|seine|seiner|Ihre|Ihrer|diese|dieser|keine|junge|alte)$/i.test(prev) && !/^[A-ZÄÖÜ]/.test(next)) s += 8; // the woman, not Ms
      if (x.key === 'note') s += p === 'pron' ? 3 : 2.6;
      if (x.key === 'base') s += 2;
      if (x.key === 'form') s += 1.5;
      if (x.key === 'gen') s -= 3;
      if (x.key === 'vimp') s += first && !comma && /^(mich|mir|uns|mal|doch|bitte|den|das|die|dein|deine|deinen|nicht|viel|auf|an|ein|eine|einen|dir|dich)$/.test(next) ? 2.5 : -1;
      if (x.key === 'v1') s += near(/^ich$/i, 4, 2) ? 2 : x.a.lemma === 'lieben' && isCap ? -5 : -2;
      if (x.key === 'v5') s += near(/^ihr$/i, 2, 2) ? 2 : -1;
      if (x.key === 'v3' && near(/^(er|sie|es|das|man|wer|was)$/i, 3, 2)) s += 1;
      if (x.key === 'part') s += core.some((y) => /^(hat|habe|hast|haben|habt|ist|bin|bist|sind|seid|war|hatte|wird|werden)$/i.test(y)) && (i === core.length - 1 || /^(und|oder|aber|hat|ist|haben|sind)$/.test(next)) ? 3 : 0;
      if (x.key === 'adj' && /^(der|die|das|den|dem|ein|eine|einen|einem|einer|meine?|deine?|Ihre?|viele)$/i.test(prev)) s += 3;
      if (x.key === 'adj' && /^[A-ZÄÖÜ]/.test(next)) s += 3;
      if (x.ord) s += near(/^(am|der|die|das|den|dem|vom|zum|im|bis|ihr|sein)$/i, 1, 0) || isCap ? 5 : 1;
      if (w.toLowerCase() === 'sein') { const noun = /^[A-ZÄÖÜ]/.test(next); if (p === 'verb') s += noun ? -3 : 3; }
      if (p === 'noun' && x.a.lemma === 'Bank') s += /bench/.test(x.a.en) === core.some((y) => /^(sitz|Park|Biergarten|Tisch|Garten|Sonne)/.test(y)) ? 1 : 0;
      if (x.a.lemma === 'lieb' && x.key === 'adj' && /^[A-ZÄÖÜ]/.test(next)) s += 2;
      if (x.a.source === 'glossary') s += 0.5;
      return s;
    };
    const noted = new Set(list.filter((x) => x.key === 'note').map((x) => `${x.a.lemma}|${x.a.pos}`)); // the hand-written form beats the computed one
    list = list.filter((x) => !/^(v|pret|part)/.test(x.key) || !noted.has(`${x.a.lemma}|${x.a.pos}`));
    for (const x of [...list].sort((a, b) => pts(b) - pts(a))) {
      const a = main(x.a), k = a.pos === 'noun' ? `${a.lemma}|${a.en}` : a.lemma;
      if (seen.has(k) || (out.length && (x.key === 'gen' || (x.key === 'vimp' && out[0].key === 'base')))) continue;
      seen.add(k); out.push(a === x.a ? x : { ...x, a });
    }
    return out;
  }
  return { lookup, known, explain, labelled, byLemma, size: forms.size };
}

/** Text that explains how the printed form relates to the dictionary form. */
export function formNote(unit) {
  if (unit.note && unit.key === 'note') return unit.note;
  if (unit.key === 'sep') { const f = FORMS[unit.formKey]; return { en: FORMS.sep[0] + (f && unit.formKey !== 'sep' ? ` (${f[0]})` : ''), bn: FORMS.sep[1] }; }
  const f = FORMS[unit.key];
  if (!f) return null;
  return { en: f[0] + (unit.note ? ` ${unit.note}` : '') + (unit.key === 'compound' && unit.a.parts ? `: ${unit.a.parts.join(' + ')}` : ''), bn: f[1] };
}
