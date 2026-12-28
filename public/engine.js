// Shared test engine: question generation, answer checking and scoring.
// Plain ES module with no dependencies, imported by the browser (public/app.js) and the server (server/server.js),
// so the score shown on screen and the score saved in the database come from the same rules.

export const TOTAL_ENTRIES = 1976;
export const MODES = ['mc', 'short', 'writing', 'mixed'];
export const MODE_LABEL = { mc: 'Multiple choice', short: 'Short answer', writing: 'Writing', mixed: 'Mixed' };

// Meaning languages. English and Bengali come with every entry; the others are optional per-entry fields e.m[code].
export const LANGS = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'ur', name: 'Urdu', native: 'اردو', rtl: true },
  { code: 'ar', name: 'Arabic', native: 'العربية', rtl: true },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'es', name: 'Spanish', native: 'Español' },
];
export const LANG_CODES = LANGS.map((l) => l.code);
export const isRtl = (code) => !!(LANGS.find((l) => l.code === code) || {}).rtl;

export function meaning(e, lang) {
  if (lang === 'en') return e.en;
  if (lang === 'bn') return e.bn;
  return (e.m && e.m[lang]) || e.en;
}

export function availableLangs(vocab) {
  return LANGS.filter((l) => l.code === 'en' || l.code === 'bn' || vocab.some((e) => e.m && e.m[l.code]));
}

// ---------------------------------------------------------------- utilities
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function headword(e) {
  return e.de.split('\n')[0];
}

export function pad(n) {
  return '#' + String(n).padStart(4, '0');
}

// ---------------------------------------------------------------- ranges
// Accepts either {from, to} or {start, count}. Returns {ok, from, to, count, label} or {ok:false, error}.
export function resolveRange(input, total = TOTAL_ENTRIES) {
  const isInt = (v) => typeof v === 'number' ? Number.isInteger(v) : /^\s*\d+\s*$/.test(String(v ?? ''));
  if (input.start !== undefined || input.count !== undefined) {
    if (!isInt(input.start)) return { ok: false, error: 'Starting word must be a whole number between 1 and ' + total + '.' };
    if (!isInt(input.count)) return { ok: false, error: 'Number of words must be a whole number of 1 or more.' };
    const start = Number(input.start), count = Number(input.count);
    if (start < 1 || start > total) return { ok: false, error: `Starting word must be between 1 and ${total}.` };
    if (count < 1) return { ok: false, error: 'Number of words must be at least 1.' };
    const to = Math.min(total, start + count - 1);
    return finish(start, to, to - start + 1 < count ? `(only ${to - start + 1} words remain)` : '');
  }
  if (!isInt(input.from)) return { ok: false, error: 'From word must be a whole number between 1 and ' + total + '.' };
  if (!isInt(input.to)) return { ok: false, error: 'To word must be a whole number between 1 and ' + total + '.' };
  const from = Number(input.from), to = Number(input.to);
  if (from < 1 || from > total) return { ok: false, error: `From word must be between 1 and ${total}.` };
  if (to < 1 || to > total) return { ok: false, error: `To word must be between 1 and ${total}.` };
  if (to < from) return { ok: false, error: 'To word must be the same as or after From word.' };
  return finish(from, to, '');

  function finish(from, to, note) {
    const count = to - from + 1;
    return { ok: true, from, to, count, label: `${from}–${to} (${count} word${count === 1 ? '' : 's'})${note ? ' ' + note : ''}` };
  }
}

export function blocks(size = 30, total = TOTAL_ENTRIES) {
  const out = [];
  for (let f = 1; f <= total; f += size) {
    const t = Math.min(total, f + size - 1);
    out.push({ from: f, to: t, label: `${f}–${t}` + (t - f + 1 < size ? ` (${t - f + 1} words)` : '') });
  }
  return out;
}

export function nextRange(from, to, total = TOTAL_ENTRIES) {
  const size = to - from + 1;
  const nf = to + 1;
  if (nf > total) return null;
  return { from: nf, to: Math.min(total, nf + size - 1) };
}

// ---------------------------------------------------------------- normalisation
export function normGerman(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/[\s.!?;:,]+$/g, '')
    .trim();
}

function foldUmlauts(s) {
  return s.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
}

export function normEnglish(s) {
  const base = String(s ?? '').normalize('NFC').toLowerCase().replace(/[‘’]/g, "'");
  const tidy = (x) => x.replace(/[!?.,;:"()]/g, ' ').replace(/\s+/g, ' ').trim();
  let out = tidy(base.replace(/\(.*?\)/g, ' '));
  if (!out) out = tidy(base); // e.g. "(es gibt)" alone: keep the words inside the brackets
  const stripped = out.replace(/^(to|a|an|the)\s+/, '');
  return stripped || out; // "the" stays "the"
}

// ---------------------------------------------------------------- accepted answers
function cleanHead(h) {
  let s = h.replace(/\(.*?\)/g, ' ').replace(/\|/g, '');
  const m = s.match(/^(.*?),\s*(er|sie|es|man)\s/);
  if (m) s = m[1];
  return s.replace(/\s+/g, ' ').trim().replace(/,$/, '');
}

export function acceptedGerman(e) {
  const out = new Set();
  const add = (x) => { const n = normGerman(x); if (n) out.add(n); };
  add(e.spoken);
  if (e.spoken.includes(', ')) e.spoken.split(', ').forEach(add);
  const h = cleanHead(headword(e));
  if (e.kind === 'noun') {
    if (e.article && e.article.includes('/')) {
      const [a1, a2] = e.article.split('/');
      add(`${a1} ${e.noun}`); add(`${a2} ${e.noun}`); add(`${e.article} ${e.noun}`);
    } else {
      add(`${e.article} ${e.noun}`);
    }
  } else {
    add(h);
    if (h.includes(', ')) h.split(', ').forEach(add);
  }
  return [...out];
}

export function articleRequired(e) {
  return e.kind === 'noun' && !!e.article;
}

export function checkGerman(e, answer) {
  const a = normGerman(answer);
  if (!a) return { correct: false, feedback: 'No answer given.' };
  const acc = acceptedGerman(e);
  if (acc.includes(a)) return { correct: true, feedback: 'Correct.' };
  const lower = acc.map((x) => x.toLowerCase());
  if (lower.includes(a.toLowerCase())) {
    return { correct: false, feedback: 'Check capital letters: German nouns and polite “Sie” start with a capital; other words do not (sie / Sie are different words).' };
  }
  if (e.kind === 'noun') {
    const parts = a.split(' ');
    const nounGiven = parts.length === 1 ? parts[0] : parts.slice(1).join(' ');
    const artGiven = parts.length === 1 ? null : parts[0];
    if (nounGiven.toLowerCase() === e.noun.toLowerCase() || foldUmlauts(nounGiven) === foldUmlauts(e.noun)) {
      const gender = { der: 'masculine', die: 'feminine', das: 'neuter' }[e.article] || 'see the card';
      if (!artGiven) return { correct: false, feedback: `Article missing: the answer is “${acc[0]}”. ${e.noun} takes ${e.article} (${gender}).` };
      if (['der', 'die', 'das', 'den', 'dem', 'des'].includes(artGiven.toLowerCase())) {
        return { correct: false, feedback: `Wrong article: ${e.noun} takes “${e.article}” (${gender}), not “${artGiven}”.` };
      }
    }
  }
  const folded = acc.map(foldUmlauts);
  if (folded.includes(foldUmlauts(a))) {
    return { correct: false, feedback: 'Almost: check the umlauts and ß (for example schon ≠ schön, Fuß ≠ Fuss).' };
  }
  return { correct: false, feedback: `Not quite. The answer is “${acc[0]}”.` };
}

export function englishSenses(e) {
  const raw = e.en;
  const parts = raw.split(/[;,/]|\bor\b/).map(normEnglish).filter(Boolean);
  const set = new Set(parts);
  set.add(normEnglish(raw));
  // also accept versions without parenthetical cues, e.g. "(es gibt) there is" -> "there is"
  return [...set].filter(Boolean);
}

export function checkEnglish(e, answer) {
  if (!String(answer ?? '').trim()) return { correct: false, feedback: 'No answer given.' };
  const a = normEnglish(answer);
  const senses = englishSenses(e);
  if (senses.includes(a)) return { correct: true, feedback: 'Correct.' };
  if (senses.some((s) => s.length > 3 && (a === s + 's' || s === a + 's'))) return { correct: true, feedback: 'Correct (singular/plural accepted).' };
  return { correct: false, feedback: `Not quite. Accepted meaning: “${e.en}”.` };
}

// ---------------------------------------------------------------- distractors
const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'here', 'your', 'you', 'sth', 'something', 'someone', 'one', 'not', 'very',
  'male', 'female', 'about', 'into', 'out', 'off', 'get', 'have', 'make', 'take', 'give', 'put', 'say']);

function senseWords(e) {
  return new Set(e.en.toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z']+/).filter((w) => w.length > 2 && !STOP.has(w)));
}

function conflicts(a, b, lang = 'bn') {
  if (a.id === b.id) return true;
  if (lang !== 'en' && lang !== 'bn' && meaning(a, lang).trim().toLowerCase() === meaning(b, lang).trim().toLowerCase()) return true;
  if (normGerman(headword(a)).toLowerCase() === normGerman(headword(b)).toLowerCase()) return true;
  if (a.spoken.toLowerCase() === b.spoken.toLowerCase()) return true;
  if (a.noun && b.noun && a.noun.toLowerCase() === b.noun.toLowerCase()) return true;
  if (a.bn === b.bn || normEnglish(a.en) === normEnglish(b.en)) return true;
  const A = senseWords(a), B = senseWords(b);
  for (const w of A) if (B.has(w)) return true;
  // shared Bengali meaning word (e.g. two words both meaning "ভালো")
  const bnA = new Set(a.bn.split(/[\s/;,()]+/).filter((w) => w.length > 2));
  for (const w of b.bn.split(/[\s/;,()]+/)) if (w.length > 2 && bnA.has(w)) return true;
  return false;
}

function pickDistractors(e, vocab, rnd, lang = 'bn', n = 3, filter = () => true) {
  const same = vocab.filter((x) => x.kind === e.kind && Math.abs(x.id - e.id) <= 250 && filter(x));
  const pool = shuffle(same.length >= 12 ? same : vocab.filter(filter), rnd);
  const chosen = [];
  for (const c of pool) {
    if (chosen.length >= n) break;
    if (conflicts(e, c, lang)) continue;
    if (chosen.some((d) => conflicts(d, c, lang))) continue;
    chosen.push(c);
  }
  if (chosen.length < n) {
    for (const c of shuffle(vocab, rnd)) {
      if (chosen.length >= n) break;
      if (conflicts(e, c, lang) || chosen.some((d) => conflicts(d, c, lang))) continue;
      chosen.push(c);
    }
  }
  return chosen;
}

function leaks(text, e) {
  const t = (text || '').toLowerCase();
  const words = [e.noun, ...e.spoken.split(/[ ,]+/)].filter((w) => w && w.length > 2 && !['der', 'die', 'das', 'sich'].includes(w.toLowerCase()));
  return words.some((w) => t.includes(w.toLowerCase()));
}

// ---------------------------------------------------------------- question builders
export function articleEligible(e) {
  return e.kind === 'noun' && ['der', 'die', 'das'].includes(e.article) && !e.number;
}

function mcQuestion(e, vocab, rnd, lang) {
  const kinds = lang === 'en' ? ['meaning-en', 'meaning-en', 'german'] : ['meaning-en', 'meaning-native', 'german'];
  if (articleEligible(e)) kinds.push('article', 'article');
  const kind = kinds[Math.floor(rnd() * kinds.length)];
  const base = { entryId: e.id, format: 'mc', kind, lang };
  const native = meaning(e, lang);
  if (kind === 'article') {
    const options = ['der', 'die', 'das', 'no article'];
    return { ...base, prompt: `Which article does “${e.noun}” take? (singular, nominative)`, cueNative: native, cueEn: e.en,
      options, correctIndex: options.indexOf(e.article), answerText: headword(e), hidesGerman: true };
  }
  const ds = pickDistractors(e, vocab, rnd, lang);
  const all = shuffle([e, ...ds], rnd);
  if (kind === 'german') {
    return { ...base, prompt: 'Choose the German word or phrase for this meaning.', cueNative: native, cueEn: e.en,
      cueCtx: leaks(e.ctx, e) ? '' : e.ctx, options: all.map((x) => headword(x)), correctIndex: all.indexOf(e), answerText: headword(e), hidesGerman: true };
  }
  const optLang = kind === 'meaning-native' ? lang : 'en';
  return { ...base, prompt: optLang === 'en' ? 'Choose the English meaning.' : 'Choose the meaning.',
    cueDe: headword(e), cueExample: e.ex, options: all.map((x) => meaning(x, optLang)), optionLang: optLang, correctIndex: all.indexOf(e),
    answerText: meaning(e, optLang), hidesGerman: false };
}

function shortQuestion(e, rnd, lang) {
  const toGerman = rnd() < 0.67;
  if (toGerman) {
    const req = articleRequired(e);
    return { entryId: e.id, format: 'short', kind: 'type-german', lang, prompt: 'Type the German word or phrase.' +
        (req ? ' Include the article (der, die or das).' : ' No article is needed.'),
      cueNative: meaning(e, lang), cueEn: e.en, cueCtx: leaks(e.ctx, e) ? '' : e.ctx, articleRequired: req, answerText: acceptedGerman(e)[0], hidesGerman: true };
  }
  return { entryId: e.id, format: 'short', kind: 'type-meaning', lang, prompt: 'Type the English meaning.', cueDe: headword(e), cueExample: e.ex,
    answerText: e.en, hidesGerman: false };
}

function writingQuestion(e, lang) {
  return { entryId: e.id, format: 'writing', kind: 'write', lang, prompt: `Write a short German sentence using “${headword(e)}”.`,
    cueNative: meaning(e, lang), cueEn: e.en, cueCtx: e.ctx, answerText: e.ex, hidesGerman: false };
}

export function buildTest(vocab, from, to, mode, seed, lang = 'bn') {
  if (!LANG_CODES.includes(lang)) lang = 'en';
  const rnd = rng(seed);
  const entries = vocab.filter((x) => x.id >= from && x.id <= to);
  let formats;
  if (mode === 'mixed') {
    const cycle = ['mc', 'short', 'writing'];
    const base = entries.map((_, i) => cycle[i % 3]);
    formats = shuffle(base, rnd);
  } else {
    formats = entries.map(() => mode);
  }
  return entries.map((e, i) => {
    const f = formats[i];
    const q = f === 'mc' ? mcQuestion(e, vocab, rnd, lang) : f === 'short' ? shortQuestion(e, rnd, lang) : writingQuestion(e, lang);
    return { index: i, ...q };
  });
}

// ---------------------------------------------------------------- the reason behind a wrong choice
const GENDER = { der: ['masculine', 'পুংলিঙ্গ'], die: ['feminine', 'স্ত্রীলিঙ্গ'], das: ['neuter', 'ক্লীবলিঙ্গ'] };
/** End like another noun without being made from it. */
const NO_COMPOUND = new Set(['Beispiel', 'Programm', 'Kontrolle', 'Radiosendung', 'Mitglied']);
const ENDINGS = { die: /(ung|heit|keit|schaft|tion|sion|tät)$/, das: /(chen|lein|ment|um)$/ };
/** Why a chosen option was wrong: the rule behind an article, or what the chosen word really means. Returns {en, bn}, or null when there is nothing better to say than the answer. */
export function whyWrong(e, given, vocab, kind) {
  const g = String(given || '').trim(); if (!e || !g) return null;
  if (kind === 'article' && e.kind === 'noun' && GENDER[e.article]) {
    const [en, bn] = GENDER[e.article], end = (ENDINGS[e.article]?.exec(e.noun) || [])[1], low = e.noun.toLowerCase();
    const last = /[\s-]/.test(e.noun) || NO_COMPOUND.has(e.noun) ? null : vocab.filter((x) => x.kind === 'noun' && x.noun && x.article === e.article && x.noun.length >= 3 && e.noun.length - x.noun.length >= 3 && low.endsWith(x.noun.toLowerCase())).sort((x, y) => y.noun.length - x.noun.length)[0];
    if (last) return { en: `The last part of a long noun decides: ${e.article} ${last.noun}, so ${e.article} ${e.noun}.`, bn: `বড় শব্দের শেষ অংশ article ঠিক করে: ${e.article} ${last.noun}, তাই ${e.article} ${e.noun}।` };
    if (end) return { en: `Nouns ending in -${end} are ${e.article === 'das' && !/chen|lein/.test(end) ? 'usually' : 'nearly always'} ${e.article}: ${e.article} ${e.noun}.`, bn: `-${end} দিয়ে শেষ হওয়া শব্দে ${e.article === 'das' && !/chen|lein/.test(end) ? 'সাধারণত' : 'প্রায় সবসময়'} ${e.article} বসে: ${e.article} ${e.noun}।` };
    return { en: `${e.noun} is ${en}, so it takes ${e.article}. Learn the two together: ${e.article} ${e.noun}.`, bn: `${e.noun} ${bn}, তাই ${e.article}। শব্দ আর article একসাথে শিখুন: ${e.article} ${e.noun}।` };
  }
  const de = vocab.find((x) => x.id !== e.id && headword(x) === g);
  if (de && de.en.toLowerCase() === g.toLowerCase()) return null; // Thailand is Thailand
  if (de) return { en: `“${g}” means “${de.en}”.`, bn: `“${g}” মানে “${meaning(de, 'bn')}”।` };
  const other = vocab.find((x) => x.id !== e.id && (x.en === g || x.bn === g || Object.values(x.m || {}).includes(g)));
  if (other) return { en: `“${g}” is the meaning of “${headword(other)}”.`, bn: `“${g}” হলো “${headword(other)}” শব্দের অর্থ।` };
  return null;
}

// ---------------------------------------------------------------- answer checking for a question
export function evaluate(q, entry, value) {
  if (q.format === 'mc') {
    const idx = Number(value);
    const ok = idx === q.correctIndex;
    return { correct: ok, feedback: ok ? 'Correct.' : `Not quite. The answer is “${q.options[q.correctIndex]}”.` };
  }
  if (q.format === 'short') {
    return q.kind === 'type-german' ? checkGerman(entry, value) : checkEnglish(entry, value);
  }
  return { correct: null, feedback: 'Self-check your sentence against the model answer.' };
}

// ---------------------------------------------------------------- state rules
// state = { [index]: { first:{value, at, correct}, latest, everRevealed, assisted, shown, self:{meaning,grammar,usage} } }
export function mergeState(old = {}, incoming = {}, questions, vocabById) {
  const out = {};
  for (const q of questions) {
    const o = old[q.index] || {};
    const n = incoming[q.index] || {};
    const s = { ...o };
    const wasRevealedBeforeFirst = !!o.everRevealed && !o.first;
    s.everRevealed = !!(o.everRevealed || n.everRevealed);
    s.shown = n.shown !== undefined ? !!n.shown : !!o.shown;
    if (!o.first && n.first && n.first.value !== undefined && String(n.first.value).trim() !== '') {
      const entry = vocabById.get(q.entryId);
      const ev = evaluate(q, entry, n.first.value);
      s.first = { value: n.first.value, at: n.first.at || new Date().toISOString(), correct: ev.correct };
      s.assisted = !!(o.assisted || n.assisted || wasRevealedBeforeFirst || (n.everRevealed && n.revealedBeforeFirst));
    } else {
      s.assisted = !!(o.assisted || (n.assisted && !o.first) || (s.everRevealed && !s.first));
    }
    if (n.latest !== undefined) s.latest = n.latest;
    if (q.format === 'writing' && n.self) {
      s.self = { meaning: !!n.self.meaning, grammar: !!n.self.grammar, usage: !!n.self.usage, rated: true };
    }
    out[q.index] = s;
  }
  return out;
}

// ---------------------------------------------------------------- scoring
export function score(questions, state = {}) {
  let earned = 0, objTotal = 0, wPoints = 0, wPossible = 0, wCount = 0;
  const wAssisted = [], wSkipped = [], wUnrated = [], objAssisted = [], objSkipped = [], objWrong = [];
  const perQ = questions.map((q) => {
    const s = state[q.index] || {};
    const committed = !!s.first;
    const assisted = !!s.assisted;
    const practised = committed || !!s.everRevealed;
    let status, points = 0, learnedSuccess = false;
    if (q.format === 'writing') {
      wCount++; wPossible += 3;
      if (assisted) { status = 'assisted'; wAssisted.push(q.index + 1); }
      else if (!committed) { status = 'skipped'; wSkipped.push(q.index + 1); }
      else if (!s.self || !s.self.rated) { status = 'unrated'; wUnrated.push(q.index + 1); }
      else {
        points = (s.self.meaning ? 1 : 0) + (s.self.grammar ? 1 : 0) + (s.self.usage ? 1 : 0);
        status = `self-assessed ${points}/3`;
        learnedSuccess = points === 3;
      }
      wPoints += points;
    } else {
      objTotal++;
      if (assisted) { status = 'assisted'; objAssisted.push(q.index + 1); }
      else if (!committed) { status = 'skipped'; objSkipped.push(q.index + 1); }
      else if (s.first.correct) { status = 'correct'; points = 1; learnedSuccess = true; }
      else { status = 'wrong'; objWrong.push(q.index + 1); }
      earned += points;
    }
    return { index: q.index, entryId: q.entryId, format: q.format, status, points, practised, learnedSuccess,
      firstAnswer: s.first ? s.first.value : null, assisted };
  });
  return {
    objective: { earned, total: objTotal, pct: objTotal ? Math.round((earned / objTotal) * 1000) / 10 : null, assisted: objAssisted, skipped: objSkipped, wrong: objWrong },
    writing: { points: wPoints, possible: wPossible, count: wCount, assisted: wAssisted, skipped: wSkipped, unrated: wUnrated, selfAssessed: true },
    questions: perQ,
  };
}

// ---------------------------------------------------------------- progress from completed attempts
// attempts: [{id, finished_at, result:{questions:[...]}}]
export function progress(attempts, vocab) {
  const practised = new Set();
  const successes = new Map();
  for (const a of attempts) {
    for (const q of a.result.questions) {
      if (q.practised) practised.add(q.entryId);
      if (q.learnedSuccess) {
        if (!successes.has(q.entryId)) successes.set(q.entryId, new Set());
        successes.get(q.entryId).add(a.id);
      }
    }
  }
  const learned = new Set([...successes].filter(([, s]) => s.size >= 2).map(([id]) => id));
  const chapters = {};
  for (const e of vocab) {
    const c = (chapters[e.chapter] ||= { chapter: e.chapter, title: e.chapter_title, total: 0, practised: 0, learned: 0, first: e.id, last: e.id });
    c.total++; c.last = e.id;
    if (practised.has(e.id)) c.practised++;
    if (learned.has(e.id)) c.learned++;
  }
  let firstNew = null;
  for (const e of vocab) if (!practised.has(e.id)) { firstNew = e.id; break; }
  return { practised: practised.size, learned: learned.size, total: vocab.length, chapters: Object.values(chapters), firstNew, learnedIds: [...learned] };
}
