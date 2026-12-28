// How a German word sounds, spelled for readers of English and of Bengali.
// Rule-based and therefore approximate: it is used for word forms that have no hand-written respelling.
// The English key matches the study cards (docs/pronunciation-key.md): kh = ach-sound, hh = ich-sound, ue = ü, oe = ö.

const V = 'aeiouäöüy';
const isV = (c) => c != null && c !== '' && V.includes(c);
const UNSTRESSED = /^(be|ge|er|ver|ent|emp|zer|miss)(?=[bcdfghjklmnpqrstvwxyzäöü]?[^aeiouäöü]*[aeiouäöü])/;

/** One word -> phones: { c: consonant } or { v: vowel, long } */
export function phones(word) {
  const w = String(word).toLowerCase().normalize('NFC').replace(/[^a-zäöüß]/g, '').replace(/^mädch/, 'määdch').replace(/^städt/, 'schtädt').replace(/^nächst/, 'nääkst');
  const out = [];
  const C = (c) => out.push({ c }), Vw = (v, long) => out.push({ v, long: !!long });
  let i = 0;
  const pre = (w.match(/^(be|ge|er|ver|ent|emp|zer|zu|an|auf|aus|ein|mit|vor|ab|nach|her|hin|weg|um)(?=s[pt][aeiouäöür])/) || [''])[0].length;
  const longAt = (k, len) => { // vowel at k (length len): open syllable or a single final consonant
    const a = w[k + len], b = w[k + len + 1];
    if (a === 'h' && !isV(b)) return true;
    if (a === undefined) return true;
    if (isV(a)) return true;
    if (a === 'ß') return true;
    if (a === 'c' || a === 'x' || (a === 's' && b === 'c')) return false;
    if (b === undefined) return w.length > 3 && !/^(un|in|ab|an|am|im|von|mit|bis|des|was|das)$/.test(w) && 'dgbtlrmns'.includes(a) && !/(en|er|el|es|et|em|in|us|um|as|is)$/.test(w.slice(k));
    return isV(b);
  };
  while (i < w.length) {
    const c = w[i], n = w[i + 1], rest = w.slice(i), end = i + 1 >= w.length;
    const start = i === 0 || i === pre;
    if (rest.startsWith('tsch') && !(i === 2 && w.startsWith('ent'))) { C('tsh'); i += 4; continue; }
    if (rest.startsWith('sch')) { C('sh'); i += 3; continue; }
    if (rest.startsWith('chs')) { C('k'); C('s'); i += 3; continue; }
    if (rest.startsWith('ch')) { const p = w[i - 1]; C('aou'.includes(p) ? 'kh' : i === 0 ? 'k' : 'hh'); i += 2; continue; }
    if (rest.startsWith('ck')) { C('k'); i += 2; continue; }
    if (start && (rest.startsWith('st') || rest.startsWith('sp'))) { C('sh'); C(n); i += 2; continue; }
    if (rest.startsWith('tion')) { C('ts'); C('y'); Vw('o', true); C('n'); i += 4; continue; }
    if (rest.startsWith('qu')) { C('k'); C('v'); i += 2; continue; }
    if (rest.startsWith('ph')) { C('f'); i += 2; continue; }
    if (rest.startsWith('th')) { C('t'); i += 2; continue; }
    if (rest.startsWith('tz')) { C('ts'); i += 2; continue; }
    if (rest.startsWith('ng') && !isV(w[i + 2]) || rest === 'ng' || /^ng(en|er|s|t)$/.test(rest)) { C('ng'); i += 2; continue; }
    if (rest.startsWith('nk')) { C('ng'); C('k'); i += 2; continue; }
    if (!isV(c) && c === n) { C({ s: 's', z: 'ts', v: 'f', w: 'v' }[c] || (i + 2 >= w.length ? { b: 'p', d: 't', g: 'k' }[c] || c : c)); i += 2; continue; }
    if (/^(ei|ai|ey|ay)/.test(rest)) { Vw('ai'); i += 2; continue; }
    if (/^(eu|äu)/.test(rest)) { Vw('oi'); i += 2; continue; }
    if (rest.startsWith('au')) { Vw('au'); i += 2; continue; }
    if (rest.startsWith('ie')) { if (rest === 'ie' && /[ln]$/.test(w.slice(0, i)) && w.length > 5) { Vw('i'); Vw('@'); } else Vw('i', true); i += 2; if (w[i] === 'h' && !isV(w[i + 1])) i++; continue; }
    if (/^(aa|ee|oo|ää)/.test(rest)) { Vw(c === 'ä' ? 'e' : c, true); i += 2; continue; }
    if (rest === 'ig') { Vw('i'); C('hh'); i += 2; continue; }
    if (rest === 'er' && i > 0) { Vw('A'); i += 2; continue; }
    if (rest === 'e' && i > 0) { Vw('@'); i++; continue; }
    if (/^(en|el|em|es|et|est|ens|ern|ens)$/.test(rest) && i > 1) { Vw(rest === 'ern' ? 'A' : 'e'); i += rest === 'ern' ? 2 : 1; continue; }
    if (isV(c)) {
      const first = i === 0 || (i === 1);
      const un = first && UNSTRESSED.test(w) && (w[i] === 'e');
      if (un && w.startsWith('ver')) { Vw('e'); i++; continue; }
      const long = !un && longAt(i, 1);
      Vw({ ä: 'e', y: 'ü' }[c] || c, long); i++;
      if (w[i] === 'h' && !isV(w[i + 1])) i++;
      continue;
    }
    if (c === 'h') { if (i === 0 || (isV(n) && !isV(w[i - 1])) || /(heit|haus|hof|halt|holen|hören|haft)/.test(rest)) C('h'); i++; continue; }
    if (c === 's') { C(isV(n) && (i === 0 || isV(w[i - 1]) || 'lnr'.includes(w[i - 1])) ? 'z' : 's'); i++; continue; }
    if (c === 'ß') { C('s'); i++; continue; }
    if (c === 'z') { C('ts'); i++; continue; }
    if (c === 'v') { C(/^(vi|va|ver[bs]|vo[kl]a|universi|november|visum|video|villa|vase|verb|klavier|interview|privat|aktiv)/.test(w) && !/^(viel|vier|vater|verst|versp|verb[ir])/.test(w) ? 'v' : 'f'); i++; continue; }
    if (c === 'w') { C('v'); i++; continue; }
    if (c === 'j') { C('y'); i++; continue; }
    if (c === 'c') { C(/[eiäö]/.test(n || '') ? 's' : 'k'); i++; continue; }
    if (c === 'x') { C('k'); C('s'); i++; continue; }
    if (c === 'r') { out.push({ c: 'r', soft: i > 0 && isV(w[i - 1]) && !isV(n) }); i++; continue; }
    if ('bdg'.includes(c) && (end || /^[bdg](s?t|st|s|t)$/.test(rest))) { C({ b: 'p', d: 't', g: 'k' }[c]); i++; continue; }
    C(c); i++;
  }
  return out;
}

/** Phones -> syllables { on, v, off } */
function split(ph) {
  const res = [];
  let cur = { on: [], v: null, off: [] }, i = 0;
  while (i < ph.length) {
    const p = ph[i];
    if (p.v) { if (cur.v) { res.push(cur); cur = { on: [], v: null, off: [] }; } cur.v = p; i++; continue; }
    let j = i; const run = [];
    while (j < ph.length && !ph[j].v) run.push(ph[j++]);
    if (!cur.v) cur.on.push(...run);
    else if (j >= ph.length) cur.off.push(...run);
    else {
      let cut = run.length - 1;
      if (cut > 0 && (run[cut - 1].c === 'sh' || ('ptkbdgf'.includes(run[cut - 1].c) && 'rl'.includes(run[cut].c)))) cut--;
      if (run[0].c === 'ng') cut = Math.max(1, cut);
      cur.off.push(...run.slice(0, cut)); res.push(cur); cur = { on: run.slice(cut), v: null, off: [] };
    }
    i = j;
  }
  if (cur.v || cur.on.length) res.push(cur);
  return res;
}
const EN_C = { hh: 'hh', kh: 'kh', sh: 'sh', tsh: 'ch', ts: 'ts', ng: 'ng', y: 'y', r: 'r' };
const EN_V = { a: ['ah', 'ah'], e: ['eh', 'ay'], i: ['i', 'ee'], o: ['o', 'oh'], u: ['oo', 'oo'], ö: ['oe', 'oe'], ü: ['ue', 'ue'], ai: ['y', 'y'], au: ['ow', 'ow'], oi: ['oy', 'oy'], '@': ['uh', 'uh'], A: ['ah', 'ah'] };

/** English respelling, e.g. "Büchern" -> "BUE-hhahn" */
export function sayEnglish(text) {
  return String(text).split(/\s+/).filter(Boolean).map((word) => {
    const w = word.toLowerCase().replace(/[^a-zäöüß]/g, '');
    if (!w) return word.replace(/[^\d]/g, '') || '';
    const syl = split(phones(w));
    const stress = syl.length > 1 ? (UNSTRESSED.test(w) ? 1 : /ieren$/.test(w) ? syl.length - 2 : /(tion|tät|ur|ist|ent|ei)$/.test(w) && syl.length > 2 ? syl.length - 1 : 0) : -1;
    return syl.map((s, k) => {
      let v = s.v ? EN_V[s.v.v][s.v.long ? 1 : 0] : '';
      if (s.v && s.v.v === 'ai') v = s.off.length ? 'i' : 'y';
      if (s.v && s.v.v === 'e' && !s.v.long && s.off.length && s.off[0].c !== 'r') v = 'e';
      const cons = (list) => list.map((p) => EN_C[p.c] || p.c).join('');
      let t = cons(s.on) + v + cons(s.off);
      if (s.v && s.v.v === 'ai' && s.off.length) t += 'e'; // mine, hice
      return k === stress ? t.toUpperCase() : t;
    }).join('-');
  }).filter(Boolean).join(' ');
}

const BN_C = { b: 'ব', d: 'ড', f: 'ফ', g: 'গ', h: 'হ', k: 'ক', l: 'ল', m: 'ম', n: 'ন', p: 'প', r: 'র', s: 'স', z: 'জ়', t: 'ট', v: 'ভ', sh: 'শ', tsh: 'চ', hh: 'শ', kh: 'খ', ts: 'ৎস' };
const BN_V = { a: ['আ', 'া'], e: ['এ', 'ে'], i: ['ই', 'ি'], I: ['ঈ', 'ী'], o: ['ও', 'ো'], u: ['উ', 'ু'], U: ['উ', 'ু'], ö: ['ও', '্যো'], ü: ['ইউ', '্যু'], '@': ['এ', 'ে'], A: ['আ', 'া'], ai: ['আই', 'াই'], au: ['আউ', 'াউ'], oi: ['অয়', 'য়'] };

/** Bengali spelling of the sound, e.g. "Guten Tag" -> "গুটেন টাক" (approximate: ö and ü have no Bengali letter). */
export function sayBengali(text) {
  return String(text).split(/\s+/).filter(Boolean).map((word) => {
    const w = word.toLowerCase().replace(/[^a-zäöüß]/g, '');
    if (!w) return word.replace(/[^\d]/g, '');
    let out = '';
    for (const s of split(phones(w))) {
      let on = '', glide = '';
      s.on.forEach((p, k) => {
        if (p.c === 'y') { glide = 'ই'; on += 'য়'; return; }
        if (p.c === 'ng') { on += 'ঙ'; return; }
        on += (k && on && !glide ? '্' : '') + (BN_C[p.c] || '');
      });
      out += glide + on;
      if (s.v) {
        const key = s.v.v === 'i' && s.v.long ? 'I' : s.v.v === 'u' && s.v.long ? 'U' : s.v.v;
        out += on ? BN_V[key][1] : BN_V[key][0];
      }
      s.off.forEach((p) => { out += p.c === 'ng' ? 'ং' : p.c === 'y' ? 'ই' : BN_C[p.c] || ''; });
    }
    return out;
  }).filter(Boolean).join(' ');
}
