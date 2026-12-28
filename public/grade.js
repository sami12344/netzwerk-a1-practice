// Rule-based answer checking against a known solution. Used by the browser and the server.
const fold = (s) => s.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
export const tidy = (s) => String(s ?? '').normalize('NFC').replace(/[’‘`´]/g, "'").replace(/[„“”"]/g, '').replace(/\s+/g, ' ').trim();
const plain = (s) => tidy(s).replace(/[.!?,;:]+(?=\s|$)/g, '').trim();
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const N = {
  ok: ['Correct.', 'সঠিক।'], empty: ['No answer yet.', 'এখনও উত্তর দেওয়া হয়নি।'],
  capital: ['Only the capital letters differ. German nouns, sentence beginnings and the polite “Sie/Ihr/Ihnen” start with a capital.', 'শুধু বড় হাতের অক্ষরে ভুল। বিশেষ্য, বাক্যের শুরু ও ভদ্র “Sie/Ihr/Ihnen” বড় হাতের অক্ষরে শুরু হয়।'],
  umlaut: ['Check ä, ö, ü and ß.', 'ä, ö, ü ও ß ঠিক করুন।'],
  article: ['The noun is right, the article (der/die/das …) is not.', 'বিশেষ্যটি ঠিক, কিন্তু আর্টিকেল (der/die/das …) ঠিক নয়।'],
  ending: ['Right word, wrong ending. Check the form (person, plural or case).', 'শব্দ ঠিক, কিন্তু শেষ অংশ ভুল। রূপ দেখুন (পুরুষ, বহুবচন বা কারক)।'],
  spelling: ['Almost: a small spelling mistake.', 'প্রায় ঠিক: ছোট একটি বানান ভুল।'],
  order: ['All the words are there, but the order is different.', 'সব শব্দ আছে, কিন্তু ক্রম ঠিক নয়।'],
  missing: ['Part of the answer is missing.', 'উত্তরের কিছু অংশ বাদ গেছে।'],
  different: ['This does not match the solution.', 'এটি সমাধানের সাথে মেলে না।'],
};
const TYPE = { capital: 'spelling', umlaut: 'spelling', spelling: 'spelling', article: 'grammar', ending: 'grammar', order: 'grammar', missing: 'meaning', different: 'meaning' };
const out = (kind, correct, best) => ({ correct, kind, type: TYPE[kind] || null, en: N[kind][0], bn: N[kind][1], answer: best });

/** given: what the learner wrote; accepted: one or more right answers ("a / b" also splits) */
export function compareAnswer(given, accepted) {
  const acc = (Array.isArray(accepted) ? accepted : [accepted]).flatMap((x) => { const t = tidy(x); return / \/ /.test(t) ? [...t.split(' / '), t] : [t]; }).filter(Boolean);
  const g = plain(given), best = acc[0] || '';
  if (!g) return out('empty', false, best);
  const a = acc.map(plain);
  if (a.includes(g)) return out('ok', true, best);
  const low = g.toLowerCase(), al = a.map((x) => x.toLowerCase());
  if (al.includes(low)) return out('capital', false, acc[al.indexOf(low)]);
  const fu = al.map(fold).indexOf(fold(low));
  if (fu >= 0) return out('umlaut', false, acc[fu]);
  const near = al.map((x, i) => [distance(low, x), i]).sort((x, y) => x[0] - y[0])[0], [d, k] = near, target = al[k];
  const ART = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|kein|keine|keinen)\s+/;
  if (ART.test(target) && low.replace(ART, '') === target.replace(ART, '')) return out('article', false, acc[k]);
  const ws = low.split(' '), wt = target.split(' ');
  if (ws.length > 2 && [...ws].sort().join(' ') === [...wt].sort().join(' ')) return out('order', false, acc[k]);
  if (ws.length === wt.length) {
    const diff = ws.map((w, i) => [w, wt[i]]).filter(([x, y]) => x !== y);
    if (diff.length === 1) {
      const [x, y] = diff[0]; let c = 0; while (c < x.length && x[c] === y[c]) c++;
      if (c >= Math.max(3, Math.min(x.length, y.length) - 2) && Math.max(x.length, y.length) - c <= 3 && /^(|e|n|en|er|es|em|t|st|et|est|s)$/.test(x.slice(c)) && /^(|e|n|en|er|es|em|t|st|et|est|s)$/.test(y.slice(c))) return out('ending', false, acc[k]);
    }
  }
  if (d <= Math.max(1, Math.floor(target.length / 7)) && target.length > 3) return out('spelling', false, acc[k]);
  if (target.includes(low) && low.length > 2) return out('missing', false, acc[k]);
  return out('different', false, acc[k]);
}

/** Word-by-word comparison for dictation: which words were right, wrong or missing. */
export function compareWords(given, target) {
  const g = plain(given).split(' ').filter(Boolean), t = plain(target).split(' ').filter(Boolean);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const L = Array.from({ length: g.length + 1 }, () => new Array(t.length + 1).fill(0));
  for (let i = g.length - 1; i >= 0; i--) for (let j = t.length - 1; j >= 0; j--) L[i][j] = same(g[i], t[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const res = []; let i = 0, j = 0;
  while (j < t.length) {
    if (i < g.length && same(g[i], t[j])) { res.push({ word: t[j], ok: true }); i++; j++; } else if (i < g.length && L[i + 1][j] >= L[i][j + 1]) { i++; } else { res.push({ word: t[j], ok: false }); j++; }
  }
  const right = res.filter((x) => x.ok).length;
  return { words: res, right, total: t.length, correct: right === t.length && g.length === t.length };
}

/** Turns "1 heißen  2 wohnt, 3. kommt" into { 1: 'heißen', 2: 'wohnt', 3: 'kommt' } */
export function parseKey(text) {
  const t = tidy(text), items = {};
  const re = /(?:^|[\s,;|])(\d{1,2}|[A-H](?=[.):\s]))[.):]?\s+(.*?)(?=(?:[\s,;|]+(?:\d{1,2}|[A-H](?=[.):]))[.):]?\s+)|$)/g;
  let m, n = 0;
  while ((m = re.exec(t))) { const v = m[2].replace(/[,;|]+$/, '').trim(); if (v) { items[m[1]] = v; n++; } }
  return n ? items : (t ? { 1: t } : {});
}
