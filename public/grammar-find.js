// Finds the A1 grammar of a sentence from the words the lexicon has already explained. Rules only, no network, no AI:
// a point is named only when the words leave no doubt, so a sentence can have fewer points than a teacher would see.
// Result: points [{ id: lesson, rank: 1 special | 2 common | 3 basic, w: [token indexes], en, bn }] and the shape of the sentence.
// In en and bn, {word} is German.

const set = (s) => new Set(s.split(' '));
const ACC = set('für ohne durch gegen'), DAT = set('mit nach aus zu von bei seit gegenüber'), TWO = set('in an auf über unter vor hinter neben zwischen');
const SHORT = { am: ['an', 'dem'], im: ['in', 'dem'], zum: ['zu', 'dem'], zur: ['zu', 'der'], vom: ['von', 'dem'], beim: ['bei', 'dem'], ins: ['in', 'das'], ans: ['an', 'das'], aufs: ['auf', 'das'] };
const MODAL = set('können müssen wollen dürfen sollen möchten mögen'), COPULA = set('sein heißen werden bleiben');
const SEIN = set('gehen fahren kommen fliegen laufen bleiben sein werden stehen schlafen reisen wandern schwimmen passieren steigen fallen wachsen springen rennen ziehen sterben joggen wachen landen');
const GIVE = set('helfen gefallen gehören danken schmecken passen geben schenken zeigen bringen antworten gratulieren fehlen schreiben erklären kaufen sagen empfehlen leidtun wehtun tun gehen stehen schicken');
const GIVE2 = set('helfen gefallen gehören danken schmecken passen geben schenken zeigen bringen antworten gratulieren fehlen erklären empfehlen schicken');
const ALWAYS3 = set('helfen gefallen gehören danken schmecken passen antworten gratulieren fehlen'); // never with an accusative person
const WEAK = /^(Herrn|(Name|Kollege|Kunde|Junge|Student|Patient|Mensch|Tourist|Polizist|Praktikant|Nachbar|Assistent|Dozent|Präsident|Experte)n?(en)?)$/; // den Kunden: one or several
const SAME = set('bekommen gefallen vergessen erhalten verlassen behalten beraten'); // participle = dictionary form
const MOVE = set('gehen fahren kommen laufen fliegen stellen legen hängen setzen bringen steigen ziehen reisen wandern joggen einladen laden werfen tragen ausflug spazieren wollen möchten müssen können');
const DAY = /^(mo|diens|donners|frei|sams|sonn)(n?tag)?(tag)?(s?(morgen|vormittag|mittag|nachmittag|abend))?$|^mittwoch(morgen|vormittag|mittag|nachmittag|abend)?$|^sonnabend$/;
const DAYS = (t) => /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)/.test(t) && DAY.test(t) || /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|sonnabend)(morgen|vormittag|mittag|nachmittag|abend)?$/.test(t);
const PARTS = set('morgen vormittag mittag nachmittag abend wochenende tag'), MONTHS = set('januar februar märz april mai juni juli august september oktober november dezember'), SEASONS = set('frühling frühjahr sommer herbst winter');
const SPAN = set('tag tage woche wochen monat monate monaten monats jahr jahre jahren stunde stunden minute minuten uhr wochenende wochenenden mal moment sekunden');
const WHEN = set('heute morgen gestern jetzt dann später bald übermorgen vorgestern abends morgens mittags nachts nachmittags immer oft manchmal');
const ASK = { wer: 'who', was: 'what', wo: 'where', woher: 'where from', wohin: 'where to', wann: 'when', wie: 'how', warum: 'why', wen: 'whom', wem: 'to whom', welche: 'which', welcher: 'which', welches: 'which', welchen: 'which', welchem: 'which', worum: 'about what', womit: 'with what', wofür: 'for what', worüber: 'about what' };
const ASK_BN = { wer: 'কে', was: 'কী', wo: 'কোথায়', woher: 'কোথা থেকে', wohin: 'কোন দিকে', wann: 'কখন', wie: 'কীভাবে/কেমন', warum: 'কেন', wen: 'কাকে', wem: 'কাকে/কার', welche: 'কোন', welcher: 'কোন', welches: 'কোন', welchen: 'কোন', welchem: 'কোন', worum: 'কী নিয়ে', womit: 'কী দিয়ে', wofür: 'কিসের জন্য', worüber: 'কী নিয়ে' };
const SUB = set('weil dass wenn ob obwohl damit'), JOIN = { und: ['and', 'এবং'], oder: ['or', 'অথবা'], aber: ['but', 'কিন্তু'], denn: ['because', 'কারণ'], sondern: ['but (instead)', 'বরং'] };
const WHO = { ich: '1s', du: '2s', er: '3s', es: '3s', man: '3s', wir: '1p', ihr: '2p' };
const OWNER = { mein: ['my', 'আমার', 'ich'], dein: ['your (friend)', 'তোমার', 'du'], sein: ['his, its', 'তার (ছেলে)', 'er'], ihr: ['her or their', 'তার (মেয়ে) বা তাদের', 'sie'], Ihr: ['your (polite)', 'আপনার', 'Sie'], unser: ['our', 'আমাদের', 'wir'], euer: ['your (friends)', 'তোমাদের', 'ihr'] };
const PERSON = { '1s': 'ich', '2s': 'du', '3s': 'er/sie/es', '1p': 'wir', '2p': 'ihr', '3p': 'sie/Sie' };
const GEN = { m: 'der', f: 'die', n: 'das', p: 'die' };

const clean = (t) => String(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const lemma = (a) => a.lemma.replace(/\|/g, '');
/** The persons and the tense a verb form can stand for. */
function form(u, low) {
  const k = u.key === 'sep' ? u.formKey : u.key, n = (u.note && u.note.en) || '';
  const P = (p, tense = 'pres') => ({ p: new Set(p), tense });
  if (k === 'sep') { const b = u.a.lemma.split('|').at(-1), stem = b.replace(/e?n$/, ''); return low === b ? P(['1p', '3p'], 'base') : low === `${stem}e` ? P(['1s']) : /st$/.test(low) ? P(['2s']) : /t$/.test(low) ? P(['3s']) : P([], 'imp'); }
  if (/^past participle/.test(n) || k === 'part') return P([], 'part');
  if (/^past/.test(n)) return P(/du$/.test(n) ? ['2s'] : /ihr$/.test(n) ? ['2p'] : /wir/.test(n) ? ['1p', '3p'] : ['1s', '3s'], 'pret');
  if (/^(könnte|würde|hätte|wäre|möchte)/.test(low) && !/^möchte/.test(low)) return P(/st$/.test(low) ? ['2s'] : /n$/.test(low) ? ['1p', '3p'] : /t$/.test(low) ? ['2p'] : ['1s', '3s'], 'polite');
  if (/^ich- and/.test(n)) return P(['1s', '3s']); if (/^ich/.test(n)) return P(['1s']); if (/^du/.test(n)) return P(['2s']); if (/^er/.test(n)) return P(['3s']); if (/^wir/.test(n)) return P(['1p', '3p']); if (/^ihr/.test(n)) return P(['2p']);
  if (k === 'v1') return P(['1s']); if (k === 'v2') return P(['2s']); if (k === 'v3') return P(['3s']); if (k === 'v23') return P(['3s', '2p']); if (k === 'v5') return P(['2p']);
  if (k === 'vimp') return P([], 'imp');
  if (k === 'pret') return P(/est$|st$/.test(low) ? ['2s'] : /en$/.test(low) ? ['1p', '3p'] : /et$/.test(low) ? ['2p'] : ['1s', '3s'], 'pret');
  if (k === 'base') return P(['1p', '3p'], 'base');
  return P([], 'other');
}
/** Same letters as the participle: "hat … bezahlt", "hat … bekommen", "hat … telefoniert". */
const alsoPart = (u, low) => (/^(be|ge|er|ver|ent|emp|zer|miss|unter|über)(?=.{4})/.test(lemma(u.a)) && (/t$/.test(low) || SAME.has(lemma(u.a)) && /en$/.test(low))) || /iert$/.test(low);
const endings = { '': { m: ['nom'], n: ['nom', 'acc'] }, e: { f: ['nom', 'acc'], p: ['nom', 'acc'] }, en: { m: ['acc'], p: ['dat'] }, em: { m: ['dat'], n: ['dat'] }, er: { f: ['dat'] } };
const THE = { der: { m: ['nom'], f: ['dat'] }, die: { f: ['nom', 'acc'], p: ['nom', 'acc'] }, das: { n: ['nom', 'acc'] }, den: { m: ['acc'], p: ['dat'] }, dem: { m: ['dat'], n: ['dat'] } };
/** What kind of companion stands before the noun: [kind, stem, ending table]. */
function companion(low, raw) {
  if (THE[low]) return ['the', low, THE[low]];
  let m = /^(k?ein|mein|dein|sein|ihr|unser|euer|eur)(e|en|em|er)?$/.exec(low);
  if (m) { const stem = m[1] === 'eur' ? 'euer' : m[1]; return [stem === 'ein' ? 'a' : stem === 'kein' ? 'no' : 'own', stem === 'ihr' && /^I/.test(raw) ? 'Ihr' : stem, endings[m[2] || '']]; }
  m = /^(dies|welch|jed)(er|e|es|en|em)$/.exec(low);
  if (m) return ['this', m[1], { er: { m: ['nom'], f: ['dat'] }, e: { f: ['nom', 'acc'], p: ['nom', 'acc'] }, es: { n: ['nom', 'acc'] }, en: { m: ['acc'], p: ['dat'] }, em: { m: ['dat'], n: ['dat'] } }[m[2]]];
  return null;
}

/** Words that open a sentence without being the person in it. */
const FRONT = new Set('heute morgen gestern jetzt dann danach zuerst später hier dort da abends morgens mittags nachmittags manchmal oft leider vielleicht am um im in zum nach von seit'.split(' '));
/** toks: the printed words of one sentence; units: what lexicon.explain made of them; parts: takes a long word apart (optional). */
export function findGrammar(toks, units, parts = null) {
  const T = toks.map((raw, i) => ({ i, raw, t: clean(raw), low: clean(raw).toLowerCase(), u: null }));
  for (const u of units) for (const i of u.at) if (T[i]) T[i].u = u;
  const out = [], add = (id, rank, w, en, bn) => { const at = [...new Set(w)].filter((i) => i >= 0 && i < T.length).sort((a, b) => a - b); if (at.length && !out.some((p) => p.id === id && p.w.join() === at.join())) out.push({ id, rank, w: at, en, bn }); };
  const pos = (x) => (x && x.u && x.u.a ? x.u.a.pos : ''), word = (i) => (T[i] ? T[i].t : ''), low = (i) => (T[i] ? T[i].low : ''), isNoun = (x) => pos(x) === 'noun';
  const verbs = units.filter((u) => u.a && u.a.pos === 'verb').map((u) => { const i = u.at[0]; return { u, i, last: u.at.at(-1), low: low(i), inf: lemma(u.a), ...form(u, low(i)) }; });
  const verbAt = new Map(verbs.map((v) => [v.i, v]));
  const said = (v) => v.u.at.map(word).join(' … ');

  // ---------------------------------------------------------------- clauses
  const numStop = (x) => { const n = T[x.i + 1]; return !n || (/^[A-ZÄÖÜ]/.test(n.t) && !MONTHS.has(n.low) && !/^(noun|name)$/.test(pos(n))); };
  let segs = [], cur = []; const stop = (x) => (/^\d+\.$/.test(x.raw) ? numStop(x) : /[,;:.!?)…]["“”»«]*$/.test(x.raw) || /^[–—-]$/.test(x.raw));
  for (const x of T) { cur.push(x.i); if (stop(x)) { segs.push(cur); cur = []; } }
  if (cur.length) segs.push(cur);
  const many = (x) => x.u.key === 'pl' || /^(Pl|only plural)$/.test(x.u.a.number || '');
  const nomBefore = (i) => { const p = T[i - 1]; return !!p && !/[,.;:!?]$/.test(p.raw) && (/^(wir|sie)$/.test(p.low) || (isNoun(p) && many(p))); };
  const nomAfter = (i) => { const p = T[i + 1]; if (!p || /[,.;:!?]$/.test(T[i].raw)) return false; if (/^(wir|sie)$/.test(p.low)) return true; if (low(i + 2) === 'und' && /^[A-ZÄÖÜ]/.test(p.t) && p.t !== 'Sie' && asked(i)) return true; if (!/^(die|diese|meine|deine|seine|ihre|unsere|eure|alle|viele)$/.test(p.low)) return false; const q = [T[i + 2], T[i + 3]].find((y) => isNoun(y)); return !!q && many(q) && asked(i); };
  const asked = (i) => { for (let k = i - 1; k >= Math.max(0, i - 4); k--) { if (/[,.;:!?]$/.test(T[k].raw)) return false; if (ASK[T[k].low]) return true; } return i === 0 && /\?/.test(T.map((y) => y.raw).join('')); }; // "Was kosten die Tomaten?"
  const pair = (i) => { const a = T[i - 1], b = T[i - 2]; return !!a && !!b && b.low === 'und' && /noun|name|pron/.test(pos(a)); }; // "Tom und Mia kochen"
  const sure = (v) => !!v && (v.p.size > 0 && v.tense !== 'base' || (v.tense === 'base' && (nomBefore(v.i) || nomAfter(v.i) || pair(v.i))));
  const has = (s, f) => s.some((i) => f(verbAt.get(i)));
  segs = segs.flatMap((s) => { // "Ich koche und er liest": two clauses; "kochen und essen": one
    const res = []; let from = 0;
    for (let k = 1; k < s.length - 1; k++) if (JOIN[low(s[k])] && has(s.slice(from, k), sure) && has(s.slice(k + 1), sure)) { res.push(s.slice(from, k)); from = k; }
    res.push(s.slice(from)); return res;
  }).reduce((r, s) => { const p = r.at(-1); if (p && !has(s, sure) && has(p, sure) && /,$/.test(T[p.at(-1)].raw)) p.push(...s); else r.push([...s]); return r; }, []);
  const finalMark = (s) => { for (let i = s.at(-1); i < T.length; i++) { const m = /([.!?:])["“”»«)]*$/.exec(T[i].raw); if (m && (!/^\d+\.$/.test(T[i].raw) || numStop(T[i]))) return m[1] === ':' ? '' : m[1]; } return ''; };
  const clauseOf = new Map(), clauses = [];
  for (const s of segs) {
    const c = { s, mark: finalMark(s), vs: s.map((i) => verbAt.get(i)).filter(Boolean), V: null, kind: 'part', subject: null, inv: false };
    let a = 0; while (a < s.length - 1 && (!T[s[a]].t || /^[\d().]+$/.test(T[s[a]].raw) || pos(T[s[a]]) === 'sign')) a++;
    c.start = s[a]; c.join = JOIN[low(s[a])] && s.length > a + 2 ? s[a] : null; if (c.join != null) c.start = s[a + 1];
    c.V = c.vs.find(sure) || null; s.forEach((i) => clauseOf.set(i, c)); clauses.push(c);
  }

  // ---------------------------------------------------------------- the shape of every clause
  for (const c of clauses) {
    const { s, V } = c, next = (i) => T[i + 1]; let first = T[c.start]; const lo = first.low;
    const late = s.map((i) => verbAt.get(i)).find((v) => v && v.tense === 'base' && v.i > c.start && /^[A-ZÄÖÜ]/.test(word(v.i)) && next(v.i) && next(v.i).t === 'Sie' && !MODAL.has(v.inf)); // a heading runs into "Hören Sie"
    if (late && c.mark !== '?') c.start = late.i;
    const two = verbAt.get(c.start), and = two && two.tense === 'base' && low(c.start + 1) === 'und' && verbAt.get(c.start + 2); // "Lesen und hören Sie"
    if (and && and.tense === 'base' && next(and.i) && next(and.i).t === 'Sie' && c.mark !== '?') c.start = and.i;
    const firstVerb = verbAt.get(c.start), sieNext = next(c.start) && next(c.start).t === 'Sie' && !/[,.;:!?]$/.test(T[c.start].raw);
    c.sub = SUB.has(lo);
    if (c.sub) { add('konnektor', 2, [c.start, ...(c.vs.length ? [c.vs.at(-1).i] : [])], `{${first.t}} sends the verb to the end. That is the next level; at A1 just understand it.`, `{${first.t}} থাকলে ক্রিয়া বাক্যের শেষে যায়। এটা পরের লেভেলের বিষয়; A1-এ শুধু বুঝলেই চলবে।`); continue; }
    first = T[c.start];
    if (firstVerb && (firstVerb.tense === 'base' || first.low === 'seien') && sieNext && c.mark !== '?' && !MODAL.has(firstVerb.inf)) {
      c.kind = 'bitte'; c.V = firstVerb; c.subject = 'Sie';
      add('imperativ', 1, [...firstVerb.u.at, c.start + 1], `A polite request: verb first, then {Sie}.`, `ভদ্র অনুরোধ বা নির্দেশ: ক্রিয়া আগে, তারপর {Sie}।`); continue;
    }
    if (firstVerb && c.mark !== '?' && s.length > 1 && !/[-/]/.test(first.raw)) {
      const sub = T[c.start + 1] && /^(ich|du|er|es|wir|ihr|sie|man)$/.test(T[c.start + 1].low), bang = c.mark === '!' || s.some((i) => low(i) === 'bitte');
      const same = firstVerb.tense === 'imp' || (firstVerb.p.has('1s') && /e$/.test(firstVerb.low)) ;
      if (!sub && bang && same && firstVerb.tense !== 'polite' && !MODAL.has(firstVerb.inf)) { c.kind = 'bitte'; c.V = firstVerb; c.subject = 'du'; add('imperativ', 1, firstVerb.u.at, `You ask one friend: {${said(firstVerb)}!} No {du}, no {-st}.`, `একজন বন্ধুকে বলা হচ্ছে: {${said(firstVerb)}!} {du} ও {-st} থাকে না।`); continue; }
      if (!sub && c.mark === '!' && firstVerb.p.has('2p') && firstVerb.tense === 'pres') { c.kind = 'bitte'; c.V = firstVerb; c.subject = 'ihr'; add('imperativ', 1, firstVerb.u.at, `You ask several friends: the {ihr}-form without {ihr}.`, `কয়েকজন বন্ধুকে বলা হচ্ছে: {ihr}-এর রূপ, কিন্তু {ihr} ছাড়া।`); continue; }
    }
    if (!V) continue;
    const k = s.indexOf(V.i), head = s.slice(s.indexOf(c.start), k), after = /[,.;:!?]$/.test(T[V.i].raw) ? null : T[V.i + 1];
    const p2 = (i) => pos(T[i]), fits = (x) => x && (WHO[x.low] ? V.p.has(WHO[x.low]) : x.low === 'sie' ? V.p.has('3s') || V.p.has('3p') : false);
    const ownIhr = (x) => x && x.low === 'ihr' && x.i + 1 < T.length && isNoun(T[x.i + 1]);
    if (fits(after) && !ownIhr(after)) c.subject = after.t; else if (head.length === 1 && fits(first)) c.subject = first.t;
    const ask = head.find((i) => ASK[low(i)]), q = ask != null && head.indexOf(ask) <= 1 && (c.mark === '?' || (!c.mark && s === segs[0]));
    if (q && head.length <= 5 && (head.indexOf(ask) === 0 || pos(T[head[0]]) === 'prep')) {
      c.kind = 'wfrage'; const w = low(ask), many = w === 'wie' && /^(viel|viele|lange|oft|alt|groß|spät|teuer)$/.test(low(ask + 1)) && head.includes(ask + 1);
      add('wfrage', 1, [ask, ...(many ? [ask + 1] : []), ...V.u.at], many ? `Question word first ({${word(ask)} ${word(ask + 1)}}), verb second.` : `Question word first ({${word(ask)}} = ${ASK[w]}), verb second.`, many ? `প্রশ্নশব্দ আগে ({${word(ask)} ${word(ask + 1)}}), ক্রিয়া দ্বিতীয়।` : `প্রশ্নশব্দ আগে ({${word(ask)}} = ${ASK_BN[w]}), ক্রিয়া দ্বিতীয়।`);
    } else if (!head.length && c.mark === '?' && s.length > 1) {
      c.kind = 'janein'; add('janein', 1, [...V.u.at, ...(fits(after) ? [after.i] : [])], `A yes/no question: the verb {${word(V.i)}} comes first.`, `হ্যাঁ/না প্রশ্ন: ক্রিয়া {${word(V.i)}} সবার আগে।`);
    } else if (head.length && head.length <= 7 && s.length - s.indexOf(c.start) > 2 && ask == null) {
      const open = T[head[0]], p = pos(open), subj = WHO[open.low] || open.low === 'sie' || (head.length === 1 && /noun|name/.test(p));
      const noise = head.some((i, k2) => k2 > 0 && /^[A-ZÄÖÜ]/.test(word(i)) && !/^(noun|name)$/.test(p2(i)) && !(p2(i) === 'abbr' && /^\p{Lu}{2}/u.test(word(i))) || WHO[low(i)] && head.length > 1) || (after && /^[A-Z]/.test(after.t) && after.t !== 'Sie' && WHO[after.low]);
      c.inv = !subj && !noise && fits(after) && !ownIhr(after); c.kind = noise ? 'part' : 'satz'; if (noise) continue;
      const lead = head.map(word).join(' ');
      if (c.inv) add('verb2', 1, [...head, V.i, after.i], `{${lead}} stands first, so the person ({${after.t}}) comes after the verb. The verb keeps place 2.`, `{${lead}} আগে এসেছে, তাই কর্তা ({${after.t}}) ক্রিয়ার পরে। ক্রিয়া দ্বিতীয় স্থানেই থাকে।`);
      else if (FRONT.has(open.low) && head.every((i, k2) => !k2 || p2(i) !== 'verb') && after && after.i < s.at(-1) + 1 && /^(art|pron|name|noun)$/.test(pos(after)) && !/^(den|dem|mich|dich|sich|mir|dir|uns|euch|.*(einen|einem))$/.test(after.low)) add('verb2', 1, [...head, V.i], `{${lead}} stands first, so the verb comes next, then who or what. The verb keeps place 2.`, `{${lead}} আগে এসেছে, তাই এরপর ক্রিয়া, তার পরে কর্তা। ক্রিয়া দ্বিতীয় স্থানেই থাকে।`);
      else add('verb2', 3, [V.i], `A normal sentence: the verb {${word(V.i)}} is the second part.`, `সাধারণ বাক্য: ক্রিয়া {${word(V.i)}} দ্বিতীয় স্থানে।`);
    }
  }

  // ---------------------------------------------------------------- verbs
  for (const v of verbs) {
    const c = clauseOf.get(v.i); if (!c) continue;
    const V = c.V, isV = V === v, a = v.u.a, w = v.u.at, who = [...v.p].map((x) => PERSON[x]).join(', '), txt = word(v.i);
    if (isV && c.kind !== 'bitte') {
      const rest = c.vs.filter((x) => x.i > v.i && x !== v), end = rest.at(-1);
      if ((v.inf === 'haben' || v.inf === 'sein') && v.tense !== 'pret' && end && (end.tense === 'part' || alsoPart(end.u, end.low) && end.tense !== 'imp')) {
        const main = lemma(end.u.a).replace(/^(ab|an|auf|aus|ein|mit|nach|vor|weg|zurück|um|los|hin|her|weiter|zusammen|spazieren)(?=.{4})/, ''), go = SEIN.has(main) || SEIN.has(lemma(end.u.a));
        if (v.inf === 'haben') { add('perfekt', 1, [v.i, end.i], `The past: {${txt}} in place 2, {${word(end.i)}} at the end.`, `অতীত: {${txt}} দ্বিতীয় স্থানে, {${word(end.i)}} শেষে।`); end.done = v.aux = true; } else if (go) { add('perfektsein', 1, [v.i, end.i], `The past with {sein}: {${lemma(end.u.a)}} means going from A to B, a change, or staying.`, `{sein} দিয়ে অতীত: {${lemma(end.u.a)}} মানে এক জায়গা থেকে আরেক জায়গায় যাওয়া, পরিবর্তন, বা থেকে যাওয়া।`); end.done = v.aux = true; }
      }
      if (MODAL.has(v.inf) && v.tense !== 'pret') {
        const inf = rest.filter((x) => x.tense === 'base' && !MODAL.has(x.inf)).at(-1);
        if (inf) { add('modal', 1, [v.i, ...inf.u.at], `{${txt}}${v.low === v.inf ? '' : ` (from {${v.inf}})`} in place ${c.kind === 'janein' ? 1 : 2}, the second verb {${word(inf.i)}} at the end.`, `{${txt}}${v.low === v.inf ? '' : ` ({${v.inf}})`} ${c.kind === 'janein' ? 'প্রথম' : 'দ্বিতীয়'} স্থানে, আসল ক্রিয়া {${word(inf.i)}} শেষে।`); inf.done = true; } else add('modal', 1, [v.i], `{${txt}}: ${who}-form of {${v.inf}}, here without a second verb.`, `{${txt}}: {${v.inf}}-এর {${who}} রূপ; এখানে দ্বিতীয় ক্রিয়া নেই।`);
        if (v.tense === 'polite') add('modal', 1, [v.i], `{${txt}} is very polite: could.`, `{${txt}} খুব ভদ্রভাবে বলা।`);
      } else if (v.tense === 'polite') add('modal', 2, [v.i], `{${txt}} is a polite form: “would”. Learn it as a fixed phrase, for example {Ich hätte gern …}`, `{${txt}} ভদ্র রূপ। একটি গোটা বাক্যাংশ হিসেবে শিখুন, যেমন {Ich hätte gern …}`);
      else if (v.tense === 'pret') add('praeteritum', v.inf === 'sein' || v.inf === 'haben' ? 1 : 2, [v.i], v.inf === 'sein' || v.inf === 'haben' ? `The past of {${v.inf}}: {${txt}}, with {${who}}.` : `{${txt}} is a past form of {${v.inf}}, mostly in written stories. At A1 just understand it.`, v.inf === 'sein' || v.inf === 'haben' ? `{${v.inf}}-এর অতীত: {${txt}}, {${who}}-এর সাথে।` : `{${txt}} = {${v.inf}}-এর অতীত রূপ, বেশি লেখায় দেখা যায়। A1-এ শুধু বুঝলেই চলবে।`);
      else if ((v.inf === 'sein' || v.inf === 'haben') && !v.aux) add('seinhaben', 2, [v.i], `{${txt}}: the ${who}-form of {${v.inf}}. Irregular, learn it by heart.`, `{${txt}}: {${v.inf}}-এর {${who}} রূপ। অনিয়মিত, মুখস্থ করুন।`);
      else if (!v.aux && v.p.size) {
        const simple = a.lemma.split('|').at(-1), stem = simple.replace(/e?n$/, ''), v0 = /(au|[aeiouäöü])(?=[^aeiouäöü]*$)/.exec(stem), v1 = new RegExp(`^${stem}`, 'i').test(v.low), one = v.p.has('2s') || v.p.has('3s');
        const change = one && v.tense === 'pres' && v0 && !v1 && v.low.slice(0, v0.index) === stem.slice(0, v0.index) && !/^(wissen|tun)$/.test(simple), ending = v1 ? v.low.slice(stem.length) : '';
        if (change) add('vokal', 1, [v.i], `The vowel changes with {du} and {er/sie/es}: {${simple}} → {${txt.toLowerCase()}}.`, `{du} ও {er/sie/es}-এর সাথে স্বর বদলায়: {${simple}} → {${txt.toLowerCase()}}।`);
        else if (v.tense !== 'base' && ending) add('praesens', 2, [v.i], `{${stem}} + {-${ending}}: the ${who}-form of {${v.inf}}.`, `{${stem}} + {-${ending}}: {${v.inf}}-এর {${who}} রূপ।`);
        else if (v.tense === 'base') add('praesens', 2, [v.i], `With {${c.subject && /^(wir|sie|Sie)$/.test(c.subject) ? c.subject : 'wir, sie'}} the verb looks like the dictionary form: {${simple}}.`, `{${c.subject && /^(wir|sie|Sie)$/.test(c.subject) ? c.subject : 'wir, sie'}}-এর সাথে ক্রিয়া মূল রূপেই থাকে: {${simple}}।`);
      }
    }
    if (v.u.key === 'sep' && w.length > 1) add('trennbar', 1, w, `One verb in two pieces: {${v.inf}}. {${word(w.at(-1))}} goes to the end.`, `একটি ক্রিয়া, দুই টুকরো: {${v.inf}}। {${word(w.at(-1))}} শেষে যায়।`);
    else if (a.lemma.includes('|') && (v.tense === 'base' || v.tense === 'part')) add('trennbar', 2, [v.i], v.tense === 'part' ? `{${v.inf}} splits: {ge} stands between the two parts, {${txt}}.` : `{${a.lemma.replace('|', '·')}} can split: {ich ${'…'} ${a.lemma.split('|')[0]}}. Here it stays together.`, v.tense === 'part' ? `{${v.inf}} বিভাজ্য: {ge} দুই অংশের মাঝে বসে, {${txt}}।` : `{${a.lemma.replace('|', '·')}} ভাগ হতে পারে, এখানে একসাথে আছে।`);
    if (v.tense === 'part' || v.done && alsoPart(v.u, v.low)) { if (v.tense === 'part' || v.done) { const ge = /ge/.test(v.low.slice(0, 8)) && v.low.slice(0, 4) !== v.inf.slice(0, 4), t = /t$/.test(v.low); if (v.done || v.tense === 'part') if (!MODAL.has(v.inf)) add('partizip', v.done ? 1 : 2, [v.i], `{${txt}} is the past form of {${v.inf}}: ${ge ? (t ? '{ge … t}, regular' : '{ge … en}, learn it by heart') : 'without {ge-}'}.`, `{${txt}} = {${v.inf}}-এর Partizip: ${ge ? (t ? '{ge … t}, নিয়মিত' : '{ge … en}, মুখস্থ করুন') : '{ge-} ছাড়া'}।`); } }
  }

  // ---------------------------------------------------------------- nouns with their companion, and prepositions
  const groups = [];
  for (const x of T) {
    const d = x.t && companion(x.low, x.t); if (!d || !x.u || !x.u.a || !/^(art|pron|q)$/.test(pos(x))) continue;
    let j = x.i; const cut = (i) => /[,.;:!?]$/.test(T[i].raw); let ok = !cut(j);
    while (ok && T[j + 1] && j - x.i < 4 && (pos(T[j + 1]) === 'adj' || pos(T[j + 1]) === 'num' || /^\d+\.?$/.test(T[j + 1].raw)) && !/^(nicht|auch|gern|hier|heute|sehr|schon|noch)$/.test(T[j + 1].low)) { j++; if (cut(j) && !/^\d+\.$/.test(T[j].raw)) ok = false; }
    const n = ok && T[j + 1]; if (!n || !isNoun(n) || !/^[A-ZÄÖÜ]/.test(n.t)) continue;
    const a = n.u.a, art = (a.article || '').split('/')[0]; let g = { der: 'm', die: 'f', das: 'n' }[art]; if (!g) continue;
    if (/^(pl|datpl)$/.test(n.u.key) || a.number === 'Pl' || a.number === 'only plural') g = 'p';
    let cs = d[2] && d[2][g]; const same = a.pluralWord === (a.noun || a.lemma) || a.plural === '-' || a.plural === '–';
    if (!cs && g !== 'p' && g !== 'f' && d[2] && d[2].p && (same || d[2].p[0] === 'dat')) { g = 'p'; cs = d[2].p; }
    if (!cs) continue;
    const weak = WEAK.test(n.t) && d[2] === endings.en || WEAK.test(n.t) && x.low === 'den'; if (weak) cs = ['acc', 'dat'];
    const prev = T[x.i - 1], pr = prev && !/[,.;:!?]$/.test(prev.raw) && pos(prev) === 'prep' ? prev : null, pw = pr ? pr.low : '';
    if (ACC.has(pw)) cs = cs.filter((k) => k === 'acc'); else if (DAT.has(pw)) cs = cs.filter((k) => k === 'dat'); else if (TWO.has(pw) || pw === 'um') cs = cs.filter((k) => k !== 'nom');
    if (!cs.length) continue;
    if (weak && cs.length > 1) cs = units.some((u) => u.a && u.a.pos === 'verb' && /^(helfen|danken|gefallen|gehören|antworten|zeigen|geben)$/.test(lemma(u.a))) ? ['dat'] : ['acc']; if (weak) g = cs[0] === 'acc' ? 'm' : 'p';
    groups.push({ d, x, n, g, cs, pr, pw, w: Array.from({ length: n.i - x.i + 1 }, (_, k) => x.i + k), c: clauseOf.get(x.i) });
  }
  const sureCase = (gr) => gr.cs.length === 1 ? gr.cs[0] : null;
  for (const gr of groups) { // nominative or accusative? only where the sentence decides it
    if (gr.pr || sureCase(gr)) continue;
    const c = gr.c, V = c && c.V; if (!V) continue;
    const others = groups.filter((o) => o !== gr && o.c === c && !o.pr), pl = gr.g === 'p';
    if (COPULA.has(V.inf) && !V.aux) gr.cs = ['nom'];
    else if (c.subject || c.kind === 'bitte' || (V.p.size && !V.p.has('3s') && !V.p.has('3p')) || others.some((o) => sureCase(o) === 'nom')) gr.cs = ['acc'];
    else if (V.p.size === 1 && V.p.has('3s') && pl) gr.cs = ['acc'];
    else if (others.some((o) => sureCase(o) === 'acc') || (!others.length && gr.w[0] < V.i && V.i - gr.n.i === 1)) gr.cs = ['nom'];
  }
  const taken = new Set();
  for (const gr of groups) {
    const { d, x, n, g, pr, pw, w, c } = gr, cs = sureCase(gr), N = n.u.a.noun || n.u.a.lemma, full = w.map(word).join(' '), all = pr ? [pr.i, ...w] : w, V = c && c.V, der = `${GEN[g]} ${g === 'p' ? n.t : N}`, time = DAYS(n.low) || SPAN.has(n.low) || MONTHS.has(n.low) || SEASONS.has(n.low) || PARTS.has(n.low);
    if (d[0] === 'no') add('nicht', 1, [x.i, n.i], `{${x.t}} = no, not any. It has the same endings as {ein}.`, `{${x.t}} = কোনো … নেই/না। প্রত্যয় {ein}-এর মতোই।`);
    if (d[0] === 'own') { const o = OWNER[d[1]]; add('possessiv', 1, [x.i, n.i], `{${x.t}} = ${o[0]} ({${o[2]}}). The ending fits {${der}}.`, `{${x.t}} = ${o[1]} ({${o[2]}})। শেষ অংশ {${der}}-এর সাথে মেলে।`); }
    if (d[0] === 'this') add('welcher', d[1] === 'jed' ? 2 : 1, [x.i, n.i], d[1] === 'jed' ? `{${x.t}} = every. The ending copies {der, die, das}.` : `{${x.t}} = ${d[1] === 'welch' ? 'which' : 'this'}. The ending copies the article of {${der}}.`, d[1] === 'jed' ? `{${x.t}} = প্রতি। শেষ অংশ {der, die, das}-এর মতো।` : `{${x.t}} = ${d[1] === 'welch' ? 'কোন' : 'এই'}। শেষ অংশ {${der}}-এর আর্টিকেলের মতো।`);
    if (d[0] === 'a') add('einkein', 3, [x.i, n.i], `{${x.t}} = a, one of many: {${der}}.`, `{${x.t}} = একটি (অনেকের মধ্যে): {${der}}।`);
    if (d[0] === 'the' && !pr && g !== 'p' && cs !== 'acc' && cs !== 'dat') add('artikel', 3, [x.i, n.i], cs === 'nom' ? `{${full}}: who or what does it? The subject keeps the normal article.` : `{${der}}: learn the article with the word.`, cs === 'nom' ? `{${full}}: কে বা কী? কর্তার আর্টিকেল বদলায় না।` : `{${der}}: আর্টিকেলসহ শব্দটি শিখুন।`);
    if (!cs) continue;
    const change = { m: { acc: d[0] === 'the' ? '{der} → {den}' : `{der} → {${x.low}}`, dat: `{der} → {${x.low}}` }, n: { dat: `{das} → {${x.low}}` }, f: { dat: `{die} → {${x.low}}` }, p: { dat: `{die} → {${x.low}}${n.u.key === 'datpl' ? ', noun + {-n}' : ''}` } }[g][cs] || '';
    if (pr) {
      pr.used = true;
      const isTime = (time && (pw === 'vor' || pw === 'nach' || pw === 'an' || pw === 'in')) || /^(nach|vor)$/.test(pw) && /^(essen|kurs|arbeit|schule|unterricht|frühstück|pause|prüfung|mittagessen|abendessen|film|training)$/.test(n.low);
      if (isTime) add('zeit', 1, all, `{${pw}} answers {wann?} and takes the dative here${change ? `: ${change}` : ''}.`, `{${pw}} এখানে {wann?} (কখন)-এর উত্তর, সাথে Dativ${change ? `: ${change}` : ''}।`);
      else if (ACC.has(pw)) add('akkprep', 1, all, `{${pw}} always takes the accusative${change ? `: ${change}` : ''}.`, `{${pw}}-এর পরে সবসময় Akkusativ${change ? `: ${change}` : ''}।`);
      else if (pw === 'seit') add('datprep', 1, all, `{seit} = since, for. It still goes on, so the verb stays in the present. Dative: ${change}.`, `{seit} = … ধরে/থেকে। এখনও চলছে, তাই ক্রিয়া বর্তমান কালে। Dativ: ${change}।`);
      else if (DAT.has(pw)) add('datprep', 1, all, `{${pw}} always takes the dative: ${change}.`, `{${pw}}-এর পরে সবসময় Dativ: ${change}।`);
      else if (TWO.has(pw)) {
        const go = V && (MOVE.has(V.inf) || c.vs.some((v) => MOVE.has(v.inf) && !MODAL.has(v.inf)));
        if (cs === 'dat') add('wechsel', 1, all, `{${pw}} + dative: {wo?} It is already there (${change}).`, `{${pw}} + Dativ: {wo?} (কোথায়) জায়গাতেই আছে (${change})।`);
        else if (pw === 'über' && !go) add('wechsel', 2, all, '{über} + accusative = about (a topic).', '{über} + Akkusativ = কোনো বিষয় নিয়ে।');
        else add('wechsel', 1, all, go ? `{${pw}} + accusative: {wohin?} There is a direction.` : `{${pw}} + accusative here: the thing goes there, or the verb asks for it.`, go ? `{${pw}} + Akkusativ: {wohin?} (কোন দিকে) গতি আছে।` : `এখানে {${pw}} + Akkusativ: জিনিসটি সেখানে যায়, বা ক্রিয়াটি এটাই চায়।`);
      }
    } else if (cs === 'acc' && time && /^(m|f|n)$/.test(g) && (d[0] === 'this' || d[0] === 'the' && V && !['haben'].includes(V.inf))) { if (d[0] === 'this') add('zeit', 1, w, `{${full}}: time without a small word. It stands in the accusative.`, `{${full}}: সময় বোঝাতে এখানে {am/im} লাগে না; Akkusativ বসে।`); } else if (cs === 'acc') {
      const gibt = V && V.inf === 'geben' && c.s.some((i) => low(i) === 'es');
      add('akkusativ', g === 'm' ? 1 : 2, w, g === 'm' ? `{${full}} is the object (accusative): ${change}.${gibt ? ' {Es gibt} always takes it.' : ''}` : `{${full}} is the object (accusative). {die}, {das} and the plural stay the same.`, g === 'm' ? `{${full}} কর্ম (Akkusativ): ${change}।${gibt ? ' {Es gibt}-এর পরে সবসময় এটাই হয়।' : ''}` : `{${full}} কর্ম (Akkusativ)। {die}, {das} ও বহুবচনে কিছু বদলায় না।`);
    } else if (cs === 'dat' && V && c.vs.some((v) => GIVE2.has(v.inf)) && !/^(und|oder)$/.test(low(x.i - 1)) && !(V.inf === 'geben' && c.s.some((i) => low(i) === 'es')) && (ALWAYS3.has(V.inf) || x.i > V.i)) {
      const v = c.vs.find((y) => GIVE2.has(y.inf)); add('dativ', 1, w, `{${full}}: to whom? The verb {${v.inf}} takes the dative (${change}).`, `{${full}}: কাকে? {${v.inf}} ক্রিয়ার সাথে Dativ (${change})।`);
    }
  }
  for (const x of T) {
    const lo = x.low, n1 = T[x.i + 1], n2 = T[x.i + 2], cut = /[,.;:!?]$/.test(x.raw) && !/^\d+\.$/.test(x.raw), c = clauseOf.get(x.i), V = c && c.V;
    if (!x.t) continue;
    const sh = SHORT[lo], phrase = x.u && x.u.key === 'phrase';
    if (sh && n1 && !cut) {
      const ord = /^\d{1,2}\.(\d{1,2}\.?(\d{2,4})?)?[,.)]?$/.test(n1.raw) || /(te|ste)n$/.test(n1.low) && /^(erst|zweit|dritt|viert|fünft|sechst|siebt|acht|neunt|zehnt|elft|zwölft|.*(zehnt|zigst|ßigst))en$/.test(n1.low);
      const noun = isNoun(n1) ? n1 : n2 && isNoun(n2) && !/[,.;:!?]$/.test(n1.raw) ? n2 : null;
      if (/^(am|vom|zum|im)$/.test(lo) && ord) { const date = n2 && (MONTHS.has(n2.low) || /^\d+\.$/.test(n2.raw)), thing = n2 && isNoun(n2) && !date && !/[,.;:!?]$/.test(n1.raw); add('datum', 1, [x.i, n1.i, ...(date ? [n2.i] : [])], thing ? `First, second, third …: after {${x.t}} the number ends in {-ten} or {-sten}.` : `A date: after {${x.t}} the number ends in {-ten} or {-sten}.`, thing ? `প্রথম, দ্বিতীয়, তৃতীয় …: {${x.t}}-এর পরে শেষে {-ten} বা {-sten}।` : `তারিখ: {${x.t}}-এর পরে সংখ্যার শেষে {-ten} বা {-sten}।`); } else if (lo === 'am' && (DAYS(n1.low) || PARTS.has(n1.low) && /^[A-Z]/.test(n1.t) || noun && (DAYS(noun.low) || PARTS.has(noun.low)))) add('zeit', 1, [x.i, (noun || n1).i], `{am} + day or part of the day. {Wann?}`, `দিন বা দিনের অংশের সাথে {am}। {Wann?} = কখন?`);
      else if (lo === 'im' && (MONTHS.has(n1.low) || SEASONS.has(n1.low) || noun && (MONTHS.has(noun.low) || SEASONS.has(noun.low)))) add('zeit', 1, [x.i, (noun || n1).i], '{im} + month or season. {Wann?}', 'মাস বা ঋতুর সাথে {im}। {Wann?} = কখন?');
      else if (lo === 'am' && /(st|sten|ßten)$/.test(n1.low) && pos(n1) !== 'noun') add('gern', 2, [x.i, n1.i], `{am …-sten} = the most: {${x.t} ${n1.t}}.`, `{am …-sten} = সবচেয়ে বেশি: {${x.t} ${n1.t}}।`);
      else if (!phrase && noun && !/^(infin|nominal)/.test(noun.u.key)) {
        const art = (noun.u.a.article || '').split('/')[0], fit = sh[1] === 'der' ? art === 'die' : sh[1] === 'das' ? art === 'das' : art === 'der' || art === 'das', N = noun.u.a.noun || noun.u.a.lemma;
        if (fit) { if (/^(zum|zur|vom|beim)$/.test(lo)) add('datprep', 1, [x.i, noun.i], `{${lo}} = {${sh.join(' ')}}. {${sh[0]}} takes the dative: {${art} ${N}} → {${sh[1]}}.`, `{${lo}} = {${sh.join(' ')}}। {${sh[0]}}-এর পরে Dativ: {${art} ${N}} → {${sh[1]}}।`); else if (sh[1] === 'dem') add('wechsel', 1, [x.i, noun.i], `{${lo}} = {${sh.join(' ')}}: {wo?} It is there (dative).`, `{${lo}} = {${sh.join(' ')}}: {wo?} কোথায় আছে (Dativ)।`); else add('wechsel', 1, [x.i, noun.i], `{${lo}} = {${sh.join(' ')}}: {wohin?} There is a direction (accusative).`, `{${lo}} = {${sh.join(' ')}}: {wohin?} কোন দিকে (Akkusativ)।`); }
      }
      continue;
    }
    if (/^(zu|nach)$/.test(lo) && n1 && n1.low === 'hause') { add('datprep', 1, [x.i, n1.i], lo === 'zu' ? '{zu Hause} = at home: {wo?}' : '{nach Hause} = (going) home: {wohin?}', lo === 'zu' ? '{zu Hause} = বাড়িতে: {wo?} কোথায়?' : '{nach Hause} = বাড়ির দিকে: {wohin?} কোথায় যাচ্ছে?'); continue; }
    if (pos(x) === 'prep' && !x.used && n1 && !cut && !phrase) {
      const num = /^\d/.test(n1.t) || pos(n1) === 'num' || /^(halb|viertel|kurz)$/.test(n1.low);
      if (lo === 'um' && num) add('zeit', 1, [x.i, n1.i, ...(n2 && /^(uhr|nach|vor)$/.test(n2.low) ? [n2.i] : [])], '{um} + clock time. {Wann?}', 'ঘড়ির সময়ের সাথে {um}। {Wann?} = কখন?');
      else if (lo === 'von') { const b = T.slice(x.i + 1, x.i + 7).find((y) => y.low === 'bis'); if (b && (num || DAYS(n1.low) || MONTHS.has(n1.low))) add('zeit', 1, [x.i, n1.i, b.i, b.i + 1], '{von … bis} = from … to.', '{von … bis} = … থেকে … পর্যন্ত।'); else if (/name|pron/.test(pos(n1)) && !/^(mir|dir|ihm|ihnen|uns|euch|ihr)$/.test(n1.low)) add('datprep', 2, [x.i, n1.i], `{von ${n1.t}}: of or from ${n1.t}.`, `{von ${n1.t}}: ${n1.t}-এর, বা ${n1.t}-এর কাছ থেকে।`); } else if (lo === 'bis' && !(n2 && isNoun(n2) && !SPAN.has(n2.low)) && (num || DAYS(n1.low) || WHEN.has(n1.low))) { if (!T.slice(Math.max(0, x.i - 6), x.i).some((y) => y.low === 'von')) add('zeit', 1, [x.i, n1.i], '{bis} = until.', '{bis} = পর্যন্ত।'); } else if (lo === 'ab' && (num || DAYS(n1.low) || WHEN.has(n1.low) || MONTHS.has(n1.low))) add('zeit', 1, [x.i, n1.i], '{ab} = starting from.', '{ab} = … থেকে শুরু করে।');
      else if (ACC.has(lo) && /^(mich|dich|ihn|uns|euch|sie|es)$/.test(n1.low)) { add('akkprep', 1, [x.i, n1.i], `{${lo}} takes the accusative: {${n1.t}}.`, `{${lo}}-এর পরে Akkusativ: {${n1.t}}।`); taken.add(n1.i); } else if (DAT.has(lo) && /^(mir|dir|ihm|ihnen|uns|euch|ihr)$/.test(n1.low) && !(n1.low === 'ihr' && n2 && isNoun(n2))) { add('datprep', 1, [x.i, n1.i], `{${lo}} takes the dative: {${n1.t}}.`, `{${lo}}-এর পরে Dativ: {${n1.t}}।`); taken.add(n1.i); } else if (lo === 'zu' && pos(n1) === 'adj' && !num && n1.u.key === 'base') add('gern', 1, [x.i, n1.i], `{zu} before an adjective = too: {zu ${n1.low}}.`, `বিশেষণের আগে {zu} = অতিরিক্ত: {zu ${n1.low}}।`);
      else if (lo === 'nach' && pos(n1) === 'name') add('datprep', 1, [x.i, n1.i], '{nach} + town or country: {wohin?}', 'শহর বা দেশের নামের সাথে {nach}: {wohin?} কোথায় যাচ্ছে?');
      else if (lo === 'aus' && pos(n1) === 'name') add('datprep', 1, [x.i, n1.i], '{aus} + town or country: {woher?}', 'শহর বা দেশের নামের সাথে {aus}: {woher?} কোথা থেকে?');
      else if (lo === 'in' && pos(n1) === 'name') add('wechsel', 2, [x.i, n1.i], '{in} + town or country, no article: {wo?}', 'শহর বা দেশের নামের সাথে {in}, আর্টিকেল ছাড়া: {wo?} কোথায়?');
      else if (lo === 'seit') add('datprep', 1, [x.i, n1.i], '{seit} = since, for. It is still going on, so the verb stays in the present.', '{seit} = … থেকে/ধরে। এখনও চলছে, তাই ক্রিয়া বর্তমান কালে।');
      else if (lo === 'vor' && (num || /^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)/.test(n1.low)) && n2 && SPAN.has(n2.low)) add('zeit', 1, [x.i, n1.i, n2.i], `{vor ${n1.t} ${n2.t}} = … ago.`, `{vor ${n1.t} ${n2.t}} = … আগে।`);
      else if ((ACC.has(lo) || /^(mit|bei)$/.test(lo)) && /noun|name|adj|num/.test(pos(n1)) && /^[A-ZÄÖÜ\d]/.test(n1.t)) { const k = ACC.has(lo) ? 'akkprep' : 'datprep'; add(k, 2, [x.i, n1.i], `{${lo}} always goes with the ${k === 'akkprep' ? 'accusative' : 'dative'}. Without an article you do not see it.`, `{${lo}}-এর সাথে সবসময় ${k === 'akkprep' ? 'Akkusativ' : 'Dativ'}। আর্টিকেল না থাকলে তা দেখা যায় না।`); }
    }
    // ------------------------------------------------------------ pronouns and small words
    if (pos(x) === 'pron' || WHO[lo]) {
      if (/^(mich|dich|ihn)$/.test(lo) && !taken.has(x.i)) add('akkpron', 1, [x.i], `{${x.t}} is the object form of {${{ mich: 'ich', dich: 'du', ihn: 'er' }[lo]}}.`, `{${x.t}} = {${{ mich: 'ich', dich: 'du', ihn: 'er' }[lo]}}-এর কর্ম রূপ (Akkusativ)।`);
      else if (/^(mir|dir|ihm|ihnen)$/.test(lo) && !taken.has(x.i)) { const v = c && c.vs.find((y) => GIVE.has(y.inf)), from = { mir: 'ich', dir: 'du', ihm: 'er', ihnen: /^I/.test(x.t) ? 'Sie' : 'sie' }[lo]; add('datpron', 1, [x.i, ...(v && v.inf !== 'gehen' ? [v.i] : [])], v && v.inf !== 'gehen' ? `{${v.inf}} takes the dative: {${from}} → {${x.t}}.` : `{${x.t}} is the dative of {${from}}: to or for whom?`, v && v.inf !== 'gehen' ? `{${v.inf}}-এর সাথে Dativ: {${from}} → {${x.t}}।` : `{${x.t}} = {${from}}-এর Dativ রূপ: কাকে/কার?`); } else if (/^(uns|euch)$/.test(lo) && !taken.has(x.i)) { const v = c && c.vs.find((y) => GIVE.has(y.inf) && !/^(kaufen|schreiben|gehen|sagen)$/.test(y.inf)); if (v) add('datpron', 1, [x.i, v.i], `{${v.inf}} takes the dative: {${lo === 'uns' ? 'wir' : 'ihr'}} → {${lo}}.`, `{${v.inf}}-এর সাথে Dativ: {${lo === 'uns' ? 'wir' : 'ihr'}} → {${lo}}।`); else add('akkpron', 1, [x.i], `{${x.t}} is the object form of {${lo === 'uns' ? 'wir' : 'ihr'}}.`, `{${x.t}} = {${lo === 'uns' ? 'wir' : 'ihr'}}-এর কর্ম রূপ।`); } else if (lo === 'man') add('esman', 1, [x.i, ...(V ? [V.i] : [])], '{man} = people, anyone. The verb is like with {er}.', '{man} = মানুষ, যে কেউ। ক্রিয়া {er}-এর মতো।');
      else if (lo === 'es' && V && V.inf === 'geben' && /^(gibt|gab)$/.test(V.low)) add('esman', 1, [x.i, V.i], '{es gibt} = there is, there are. It never changes.', '{es gibt} = আছে। এর রূপ বদলায় না।');
      else if (WHO[lo] && lo !== 'ihr' || x.t === 'Sie' || lo === 'sie') { if (c && c.subject === x.t) add('pronomen', 3, [x.i], x.t === 'Sie' && (V && !V.p.has('3s')) && x.i !== c.start ? '{Sie} with a capital letter = the polite “you”.' : `{${lo}} says who does it.`, x.t === 'Sie' && (V && !V.p.has('3s')) && x.i !== c.start ? 'বড় হাতের {Sie} = আপনি (ভদ্র)।' : `{${lo}} বলে কে কাজটি করে।`); }
    }
    if (pos(x) === 'name' && x.u.note && /^belonging/.test(x.u.note.en) && n1 && isNoun(n1)) add('possessiv', 1, [x.i, n1.i], `Name + {-s} = whose: {${x.t} ${n1.t}}. No apostrophe.`, `নাম + {-s} = কার: {${x.t} ${n1.t}}। অ্যাপস্ট্রফি লাগে না।`);
    if (lo === 'nicht') add('nicht', 1, [x.i], '{nicht} says no to a verb, an adjective or a place. Before a noun without an article it would be {kein}.', '{nicht} ক্রিয়া, বিশেষণ বা জায়গাকে না করে। আর্টিকেল ছাড়া বিশেষ্যের আগে হতো {kein}।');
    if (/^gerne?$/.test(lo) && V && c.s.length > 2) add('gern', 1, [x.i, V.i], V.tense === 'polite' ? `{${word(V.i)} gern} = would like.` : `Verb + {gern} = to like doing it.`, V.tense === 'polite' ? `{${word(V.i)} gern} = (ভদ্রভাবে) চাই।` : 'ক্রিয়া + {gern} = কাজটি করতে ভালো লাগে।');
    if (lo === 'lieber' && V && c.s.length > 2) add('gern', 1, [x.i, V.i], '{gern} → {lieber}: to prefer doing it.', '{gern} → {lieber}: বেশি পছন্দ।');
    if (x.u && x.u.key === 'comp' && lo !== 'lieber') add('gern', 2, [x.i], `{${lo}} compares: more ${x.u.a.en.split(/[,;]/)[0]}.`, `{${lo}} তুলনা বোঝায়: আরও বেশি।`);
    if (lo === 'sehr' && n1 && pos(n1) === 'adj') add('gern', 2, [x.i, n1.i], '{sehr} + adjective = very.', '{sehr} + বিশেষণ = খুব।');
    if (pos(x) === 'adj' && x.u.key === 'adj' && n1 && isNoun(n1) && !cut && !/^(jede|nächst|letzt)/.test(lo)) add('gern', 3, [x.i, n1.i], `Before a noun an adjective gets an ending: {${x.t} ${n1.t}}. At A1 it is enough to understand it.`, `বিশেষ্যের আগে বিশেষণের শেষে প্রত্যয় বসে: {${x.t} ${n1.t}}। A1-এ বুঝলেই যথেষ্ট।`);
    if (/^(nächste|letzte|nächsten|letzten)[nsr]?$/.test(lo) && n1 && SPAN.has(n1.low) && !(T[x.i - 1] && pos(T[x.i - 1]) === 'prep')) add('zeit', 1, [x.i, n1.i], `{${x.t} ${n1.t}}: time without a small word.`, `{${x.t} ${n1.t}}: এখানে {am/im} লাগে না।`);
    if (lo === 'halb' && n1 && (pos(n1) === 'num' || /^\d/.test(n1.t))) add('zeit', 1, [x.i, n1.i], `{halb ${n1.t}}: half way to ${n1.t}, so half an hour before it.`, `{halb ${n1.t}}: ${n1.t}-টা বাজার আধা ঘণ্টা আগে।`);
    if (lo === 'viertel' && n1 && /^(vor|nach)$/.test(n1.low)) add('zeit', 1, [x.i, n1.i, ...(n2 ? [n2.i] : [])], `{Viertel ${n1.low}} = a quarter ${n1.low === 'vor' ? 'to' : 'past'}.`, `{Viertel ${n1.low}} = ${n1.low === 'vor' ? 'পৌনে' : 'সোয়া'}।`);
    if (/^\d{1,2}\.$/.test(x.raw) && n1 && MONTHS.has(n1.low) && !(T[x.i - 1] && SHORT[low(x.i - 1)])) add('datum', 1, [x.i, n1.i], 'A date. The dot after the number means: first, second, third …', 'তারিখ। সংখ্যার পরের ডটের মানে: প্রথম, দ্বিতীয়, তৃতীয় …');
    if (/^(der|den|die|das)$/.test(lo) && n1 && (/^\d{1,2}\.$/.test(n1.raw) && n2 && MONTHS.has(n2.low) || /^(erste|zweite|dritte|vierte|fünfte|sechste|siebte|achte|neunte|zehnte|elfte|zwölfte|[a-zäöüß]+(zehnte|zigste|ßigste))n?$/.test(n1.low))) add('datum', 1, [x.i, n1.i], 'An ordinal number: {-te} up to 19, {-ste} from 20.', 'ক্রমবাচক সংখ্যা: ১৯ পর্যন্ত {-te}, ২০ থেকে {-ste}।');
    if (JOIN[lo] && c) { const full = c.join === x.i && V && clauses.indexOf(c) > 0; if (lo === 'denn' ? full : lo !== 'und' ? T.length > 2 : full) add('konnektor', lo === 'und' ? 3 : 1, [x.i], full ? `{${lo}} = ${JOIN[lo][0]}. It joins two sentences and the word order stays normal.` : `{${lo}} = ${JOIN[lo][0]}.`, full ? `{${lo}} = ${JOIN[lo][1]}। দুটি বাক্য জোড়ে, শব্দক্রম বদলায় না।` : `{${lo}} = ${JOIN[lo][1]}।`); }
    if (isNoun(x)) {
      const a = x.u.a, art = (a.article || '').split('/')[0], N = a.noun || a.lemma;
      if (/^(pl|datpl)$/.test(x.u.key) && art && !(WEAK.test(x.t) && groups.some((g) => g.n === x && g.g === 'm'))) add('plural', 3, [x.i], `Several: {${art} ${N}} → {die ${a.pluralWord || x.t}}${x.u.key === 'datpl' ? ', here with the dative {-n}' : ''}.`, `বহুবচন: {${art} ${N}} → {die ${a.pluralWord || x.t}}${x.u.key === 'datpl' ? ', এখানে Dativ-এর {-n}' : ''}।`);
      const ps = parts && N.length > 8 ? parts(x.u) : null;
      if (ps && ps.length > 1 && ps.at(-1).art && !ps.at(-1).plural && ps.at(-1).art === art) add('komposita', 3, [x.i], `A long word: the last part, {${ps.at(-1).art} ${ps.at(-1).word}}, decides the article and the basic meaning.`, `লম্বা শব্দ: শেষ অংশ {${ps.at(-1).art} ${ps.at(-1).word}} আর্টিকেল ও মূল অর্থ ঠিক করে।`);
    }
  }
  // ---------------------------------------------------------------- time before place
  for (const c of clauses) if (c.kind === 'satz' && c.V) {
    const after = c.s.filter((i) => i > c.V.i), tp = out.find((p) => p.id === 'zeit' && p.w.every((i) => after.includes(i))), wh = after.find((i) => /^(heute|morgen|gestern|jetzt|abends|morgens|nachmittags)$/.test(low(i)) && !/^[A-Z]/.test(word(i))), t = tp ? tp.w : wh != null ? [wh] : null;
    const place = t && out.find((p) => (p.id === 'wechsel' || p.id === 'datprep' && /^(nach|zum|zur|zu)$/.test(low(p.w[0]))) && p.w[0] > t.at(-1) && after.includes(p.w[0]));
    if (place) add('wortstellung', 1, [...t, ...place.w], `Time before place: first {${t.map(word).join(' ')}}, then {${place.w.map(word).join(' ')}}.`, `আগে সময়, পরে জায়গা: প্রথমে {${t.map(word).join(' ')}}, তারপর {${place.w.map(word).join(' ')}}।`);
  }
  const main = clauses.find((c) => c.kind !== 'part') || null;
  return { points: out.sort((a, b) => a.rank - b.rank || a.w[0] - b.w[0]), kind: main ? main.kind : 'part', clauses: clauses.filter((c) => c.kind !== 'part').map((c) => ({ kind: c.kind, verb: c.V ? c.V.i : null, words: c.s })) };
}

/** One entry per lesson for a whole sentence: the words of all its points together, the clearest explanation first. */
export function byLesson(points) {
  const m = new Map();
  for (const p of points) { const g = m.get(p.id); if (g) { g.list.push(p); g.w = [...new Set([...g.w, ...p.w])].sort((a, b) => a - b); } else m.set(p.id, { id: p.id, rank: p.rank, w: [...p.w], list: [p] }); }
  return [...m.values()];
}
/** What to say about one tapped word: the special points first, and the ones about few words before the ones about many. */
export const forWord = (points, at) => points.filter((p) => p.w.some((i) => at.includes(i))).sort((a, b) => a.rank - b.rank || a.w.length - b.w.length);
