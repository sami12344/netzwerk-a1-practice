// Turns the words OCR found on a page into reading order: paragraphs, sentences and exercises.
// Pure and shared by the browser and the tests. Positions are fractions of the page (0..1).

export const BOOKS = {
  kb: {
    id: 'kb', name: 'Kursbuch', full: 'Netzwerk neu A1 Kursbuch', offset: 1, pages: 176, first: 8, last: 151,
    parts: [[1, 8, 17], [2, 18, 27], [3, 28, 37], ['P1', 38, 43], [4, 44, 53], [5, 54, 63], [6, 64, 73], ['P2', 74, 79], [7, 80, 89], [8, 90, 99], [9, 100, 109], ['P3', 110, 115],
      [10, 116, 125], [11, 126, 135], [12, 136, 145], ['P4', 146, 151]],
  },
  ub: {
    id: 'ub', name: 'Übungsbuch', full: 'Netzwerk neu A1 Übungsbuch', offset: 0, pages: 176, first: 6, last: 165,
    parts: [[1, 6, 17], [2, 18, 29], [3, 30, 41], ['P1', 42, 45], [4, 46, 57], [5, 58, 69], [6, 70, 81], ['P2', 82, 85], [7, 86, 97], [8, 98, 109], [9, 110, 121], ['P3', 122, 125],
      [10, 126, 137], [11, 138, 149], [12, 150, 161], ['P4', 162, 165]],
  },
};
/** Which chapter a printed page belongs to. Plattform pages count towards the chapter before them. */
export function chapterOfPage(book, page) {
  const part = BOOKS[book].parts.find(([, a, b]) => page >= a && page <= b);
  if (!part) return null;
  return typeof part[0] === 'number' ? part[0] : Number(part[0].slice(1)) * 3;
}
export const partOfPage = (book, page) => (BOOKS[book].parts.find(([, a, b]) => page >= a && page <= b) || [null])[0];
export const partLabel = (p) => (p == null ? '' : typeof p === 'number' ? `Kapitel ${p}` : `Plattform ${p.slice(1)}`);

const BULLET = /^[©®●○•◦°*¢@»«>|=~_\-–—.,'‘’"“”„:;+#&%$^\\/()[\]{}]+$/;
const LETTER = /\p{L}/u;

const overlap = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? (w * h) / Math.min(a.w * a.h, b.w * b.h) : 0; };
const bare = (t) => String(t).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
/**
 * Joins two readings of the same page. The first follows columns and paragraphs but skips words inside pictures;
 * the second looks for single words anywhere. New words are added, misread ones are repaired when the dictionary knows the other reading.
 */
export function mergePasses(main, extra, known = () => false) {
  const good = (w) => { const c = bare(w.text); return c.length > 1 && known(c); }, out = main.map((w) => ({ ...w })), lines = new Map();
  let line = main.reduce((n, w) => Math.max(n, w.line), 0) + 1000;
  for (const w of extra) {
    const hits = out.slice(0, main.length).filter((x) => overlap(x.box, w.box) > 0.25), c = bare(w.text);
    if (hits.length) { if (hits.length === 1 && !good(hits[0]) && good(w) && w.conf >= 55) Object.assign(hits[0], { text: w.text, conf: Math.max(hits[0].conf, w.conf) }); continue; }
    const wordy = /^\p{L}{2,}([-'’]\p{L}+)*$/u.test(c), number = /^\d{1,4}([.:,]\d{1,2})?[.)]?$/.test(w.text);
    if (!((wordy && w.conf >= 60 && (w.conf >= 88 || known(c))) || (number && w.conf >= 90)) || w.box.h > 0.06 || w.box.h < 0.005) continue;
    const isNew = !lines.has(w.line); if (isNew) lines.set(w.line, ++line);
    out.push({ ...w, line: lines.get(w.line), first: isNew });
  }
  return out;
}

/** Drops picture noise, tidies the words that stay, and marks the ones OCR was not sure about. */
export function cleanWords(raw, known = () => false) {
  const out = [];
  for (const w of raw) {
    let t = String(w.text || '').replace(/[’`´]/g, '\u2019').trim(), bullet = false;
    if (!t) continue;
    if (w.k) { out.push({ t, core: t.replace(/^[^\p{N}\p{L}]+|[^\p{N}\p{L}]+$/gu, '') || t, conf: 100, unsure: false, num: false, box: w.box, line: w.line, bullet: false, k: w.k }); continue; } // checked by hand
    t = t.replace(/^(?:[LIl1|[]{0,2}\]+|[LB]{1,2}[J\]I]{1,2}(?=[a-zäöü]))(?=[A-Za-zÄÖÜäöü])/, '').replace(/^[_|]+|[_|]+$/g, ''); // tick box in front of a word, blank line around it
    if (/^[©®●○•◦¢]/.test(t) || (/^[OoA0]$/.test(t) && w.first)) { bullet = true; t = t.replace(/^[©®●○•◦¢@]+/, ''); if (/^[OoA0]$/.test(t)) t = ''; }
    if (!t || BULLET.test(t)) { if (bullet || (w.first && BULLET.test(w.text))) out.push({ skip: true, bullet: true, line: w.line }); continue; }
    const core = t.replace(/^[^\p{N}\p{L}]+|[^\p{N}\p{L}]+$/gu, '');
    if (!core) continue;
    const isWord = LETTER.test(core), ok = known(core);
    if (w.conf < 35 && !ok) continue;
    if (core.length <= 2 && isWord && w.conf < 70 && !ok) continue;
    if (/[A-Z].*\d|\d.*[A-Z].*\d/.test(core) && w.conf < 75) continue; // upside-down answer keys and picture noise
    if (w.box.h < 0.0032 || w.box.h > 0.06) continue;
    out.push({ t, core, conf: Math.round(w.conf), unsure: isWord && w.conf < 72 && !ok, num: !isWord, box: w.box, line: w.line, bullet });
  }
  // a bullet in front of a line belongs to the first real word after it
  const words = [];
  let pending = null;
  for (const w of out) {
    if (w.skip) { pending = w.line; continue; }
    if (pending === w.line) w.bullet = true;
    pending = null;
    words.push(w);
  }
  return words.map((w, i) => ({ ...w, i }));
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };

/**
 * Splits OCR lines at wide gaps (columns), then chains lines that stand under each other into paragraphs.
 * With `lines` (the printed lines to write on), a gap that is a blank to fill in does not split the line; the word after it is added to `blanks`.
 */
export function paragraphs(words, aspect = 1.4, rules = null, blanks = new Set()) {
  const lines = new Map();
  for (const w of words) { if (!lines.has(w.line)) lines.set(w.line, []); lines.get(w.line).push(w); }
  const segs = [];
  for (const ws of lines.values()) {
    ws.sort((a, b) => a.box.x - b.box.x);
    const h = med(ws.map((w) => w.box.h));
    let cur = null;
    for (const w of ws) {
      const gap = cur ? w.box.x - (cur.at(-1).box.x + cur.at(-1).box.w) : 0;
      if (!cur || gap > Math.max(0.018, h * aspect * 1.7) || w.bullet) { cur = [w]; segs.push(cur); } else cur.push(w);
    }
  }
  const box = (ws) => { const x = Math.min(...ws.map((w) => w.box.x)), y = Math.min(...ws.map((w) => w.box.y)); return { x, y, w: Math.max(...ws.map((w) => w.box.x + w.box.w)) - x, h: Math.max(...ws.map((w) => w.box.y + w.box.h)) - y }; };
  if (rules) for (let again = true; again;) {
    again = false;
    for (const l of segs) {
      const p = box(l), right = p.x + p.w, near = segs.filter((r) => { const q = box(r); return r !== l && q.x >= right - 0.004 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > Math.min(p.h, q.h) * 0.6; }).sort((r, q) => box(r).x - box(q).x)[0];
      if (!near || near[0].bullet || /^(\d{1,2}[.)]|[A-Ha-h][.)]?)$/.test(near[0].t)) continue;
      const q = box(near), last = l.at(-1).box, first = near[0].box, y = Math.max(last.y, first.y), y2 = Math.min(last.y + last.h, first.y + first.h);
      if (y2 <= y) continue;
      const drawn = rules.reduce((n, f) => n + (f.y < y2 + 0.004 && f.y + f.h > y ? Math.max(0, Math.min(f.x + f.w, q.x) - Math.max(f.x, right)) : 0), 0);
      if (drawn < (q.x - right) * 0.55 || drawn < 0.02) continue;
      blanks.add(near[0].i); l.push(...near); segs.splice(segs.indexOf(near), 1); again = true; break;
    }
  }
  const items = segs.map((ws) => ({ ws, box: box(ws), h: med(ws.map((w) => w.box.h)) })).sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  const chains = [];
  for (const s of items) {
    let best = null, bestGap = 1;
    for (const c of chains) {
      const l = c.at(-1), gap = s.box.y - (l.box.y + l.box.h);
      const overlap = Math.min(s.box.x + s.box.w, l.box.x + l.box.w) - Math.max(s.box.x, l.box.x);
      if (gap > -l.h * 0.6 && gap < l.h * 1.5 && overlap > Math.min(s.box.w, l.box.w) * 0.5 && Math.abs(s.box.x - l.box.x) < 0.06
        && s.h / l.h < 1.5 && l.h / s.h < 1.5 && gap < bestGap) { best = c; bestGap = gap; }
    }
    if (best) best.push(s); else chains.push([s]);
  }
  return chains;
}

/** Sentences of a paragraph, in order. */
export function sentences(chain) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.some((w) => !w.num)) out.push(cur); cur = []; };
  const width = Math.max(...chain.map((s) => s.box.x + s.box.w));
  chain.forEach((seg, li) => {
    const prev = chain[li - 1], first = seg.ws[0];
    if (prev && cur.length) {
      const shortLine = width - (prev.box.x + prev.box.w) > 0.09;
      if (first.bullet || /^(\d{1,2}[.)]|[A-H])$/.test(first.t) || seg.box.y - (prev.box.y + prev.box.h) > prev.h * 1.1 || (shortLine && /^[A-ZÄÖÜ]/.test(first.core))) flush();
    }
    seg.ws.forEach((w, k) => {
      if (w.bullet && cur.length) flush();
      cur.push(w);
      const enumerator = /^\d{1,2}\.$/.test(w.t) || /^(z|B|Dr|Nr|bzw|usw|ca|St)\.$/.test(w.t);
      const next = seg.ws[k + 1];
      if (!enumerator && /[.!?…]["“”)]*$/.test(w.t) && !/\.\.\.$|…$/.test(w.t) && (!next || /^[„"“(A-ZÄÖÜ0-9]/.test(next.t))) flush();
    });
  });
  flush();
  return out;
}

/** Exercise numbers in order: a lone letter inherits the number above it, impossible jumps are dropped. */
export function normaliseMarks(marks) {
  const out = [];
  let num = null;
  for (const m of [...marks].sort((a, b) => a.y - b.y)) {
    if (m.num != null && num != null && (m.num < num || m.num > num + 4)) { if (!m.letter) continue; m.num = null; }
    if (m.num != null) num = m.num;
    else if (out.length && m.letter <= (out.at(-1).letter || '') && out.at(-1).num === num) continue;
    out.push({ ...m, num, id: `${num ?? '…'}${m.letter}` });
  }
  return out;
}

const TASK = /\bSie\b|^(?:Was|Wer|Wie|Wo|Woher|Wann|Welche\w*)\b[^?]*\?|^(?:Und Sie|Und du)\b/;
/** Marks the colour search missed, found in the text: "5 a Und Sie? Machen Sie …" at the left edge, in the right order with the marks around it. */
export function moreMarks(marks, words) {
  const all = marks.map((m) => ({ ...m })), xs = all.filter((m) => m.conf == null || m.conf > 60).map((m) => m.x), lines = new Map(), found = [];
  if (!xs.length) return all;
  const lo = Math.min(...xs) - 0.03, hi = Math.max(...xs) + 0.03;
  for (const w of words) { if (!lines.has(w.line)) lines.set(w.line, []); lines.get(w.line).push(w); }
  const rest = (l, i) => l.slice(i, i + 14).map((w) => w.text).join(' ');
  for (const l of lines.values()) {
    const i = l.findIndex((w) => /^[A-ZÄÖÜ][a-zäöüß]/.test(w.text)); if (i < 0 || i > 4 || !TASK.test(rest(l, i))) continue;
    const head = l.slice(Math.max(0, i - 2), i), t = head.map((w) => w.text), m = /(?:^|\s)(\d{1,2})\s?([a-h])?$|(?:^|\s)([a-h])$/.exec(t.join(' ')); if (!m) continue;
    const at = head[m[1] && m[2] && /^[a-h]$/.test(t.at(-1)) ? head.length - 2 : head.length - 1]; if (at.box.x < lo || at.box.x > hi || all.some((q) => Math.abs(q.y - at.box.y) < 0.018)) continue;
    found.push({ num: m[1] ? Number(m[1]) : null, letter: m[2] || m[3] || '', x: at.box.x, y: at.box.y, h: at.box.h, conf: 70 });
  }
  for (const f of found.filter((q) => q.num != null).sort((a, b) => a.y - b.y)) {
    const near = all.filter((q) => q.num != null).sort((a, b) => a.y - b.y), before = near.filter((q) => q.y < f.y).at(-1), after = near.find((q) => q.y > f.y);
    if ((!before || (f.num >= before.num && f.num <= before.num + 2 && (f.num > before.num || f.letter > before.letter))) && (!after || (f.num <= after.num && f.num >= after.num - 3)) && (before || after)) all.push(f);
  }
  all.sort((a, b) => a.y - b.y);
  for (const f of found.filter((q) => q.num == null).sort((a, b) => a.y - b.y)) { const i = all.filter((q) => q.y < f.y).length, b = all[i - 1], a = all[i]; if (b && b.letter && f.letter.charCodeAt(0) - b.letter.charCodeAt(0) === 1 && (!a || a.num != null || a.letter > f.letter)) all.splice(i, 0, f); }
  // a clear "a" or "b" after "4c", with a task beside it: the number 5 itself was missed
  let num = null, last = '';
  for (const m of all) { if (m.num != null) num = m.num; else if (num != null && last && m.letter <= last && m.letter <= 'b' && m.conf >= 85 && [...lines.values()].some((l) => { const i = l.findIndex((w) => w.box.x > m.x + 0.01 && /^[A-ZÄÖÜ][a-zäöüß]/.test(w.text)); return i >= 0 && Math.abs(l[i].box.y - m.y) < 0.014 && l[i].box.x < m.x + 0.09 && TASK.test(rest(l, i)); })) { num += 1; m.num = num; } last = m.letter; }
  return all;
}

const KIND_RULES = [
  ['listen-choice', /h[öo]r\w*.*(kreuz|richtig|falsch|w[äa]hl)/i], ['choice', /kreuz|richtig oder falsch|markier|w[äa]hlen sie\b.*richtig|welche.*passt/i],
  ['match', /ordnen sie.*zu|verbinden sie|was passt|was geh[öo]rt zusammen|zuordnen/i], ['order', /reihenfolge|nummerieren|sortieren|ordnen sie/i],
  ['gap', /erg[äa]nz|notier|schreiben sie die (zahl|w[öo]rter|formen)|tabelle/i], ['write', /schreib|formulier|beschreib|antworten sie/i],
  ['speak', /sprech|spiel|fragen sie|erz[äa]hl|berichten|vergleichen sie|diskut/i], ['listen', /h[öo]r/i], ['read', /les/i],
];
export function exerciseKind(text) { return (KIND_RULES.find(([, re]) => re.test(text)) || ['open'])[0]; }

/** The instruction without its number and without what the scan made of the small symbols in front of it. */
const title = (t) => t.replace(/^((?:(?![A-ZÄÖÜ„][a-zäöüß])\S{1,7}\s+){1,4})(?=[„A-ZÄÖÜ][a-zäöüß])/, (all, p) => (/[\d#&()|]|^[a-h]\s/.test(p) ? '' : all));

/** The whole page as data. */
export function buildPage({ raw, marks = [], tracks = [], fields = [], known, aspect }) {
  const words = cleanWords(raw, known);
  const m = normaliseMarks(moreMarks(marks, raw));
  const at = (y) => { let k = -1; m.forEach((x, i) => { if (y >= x.y - 0.008) k = i; }); return k; };
  const chains = paragraphs(words, aspect);
  const sents = [];
  for (const c of chains) {
    for (const ws of sentences(c)) {
      const x = Math.min(...ws.map((w) => w.box.x)), y = Math.min(...ws.map((w) => w.box.y));
      sents.push({ ex: at(y + ws[0].box.h / 2), y, x, words: ws.map((w) => w.i), text: ws.map((w) => w.t).join(' ').replace(/\s+([.,!?;:])/g, '$1').replace(/^\d{1,2}[.)]\s*/, '') });
    }
  }
  // reading order: exercise by exercise; inside one, keep each paragraph together
  sents.forEach((s, i) => { s.k = i; });
  sents.sort((a, b) => a.ex - b.ex || a.k - b.k);
  sents.forEach((s, i) => { s.i = i; delete s.k; });
  const answer = fields.filter((f) => {
    const cover = words.reduce((n, w) => {
      if (w.conf < 60) return n;
      const ox = Math.min(f.x + f.w, w.box.x + w.box.w) - Math.max(f.x, w.box.x), oy = Math.min(f.y + f.h, w.box.y + w.box.h) - Math.max(f.y, w.box.y);
      return n + (ox > 0 && oy > w.box.h * 0.35 ? ox : 0);
    }, 0);
    if (f.type !== 'box') return cover < f.w * 0.3;
    // a "box" in the middle of a printed word is a letter
    const mx = f.x + f.w / 2, my = f.y + f.h / 2;
    return !words.some((w) => w.conf >= 60 && w.core.length > 2 && my > w.box.y && my < w.box.y + w.box.h && mx > w.box.x + f.w && mx < w.box.x + w.box.w - f.w * 0.6);
  });
  const exercises = m.map((x, i) => {
    const y0 = Math.max(0, x.y - 0.006), y1 = m[i + 1] ? m[i + 1].y - 0.006 : 0.955;
    const own = sents.filter((s) => s.ex === i), head = own.filter((s) => Math.abs(s.y - x.y) < 0.03 && s.x < 0.6).map((s) => s.text).join(' ') || (own[0] ? own[0].text : '');
    return { id: x.id, num: x.num, letter: x.letter, x: x.x, y: x.y, h: x.h || 0.012, y0, y1, title: title(head).slice(0, 240), kind: exerciseKind(head),
      tracks: tracks.filter((t) => t.y >= y0 - 0.02 && t.y < y1 - 0.004).map((t) => ({ track: t.track, cd: t.cd, from: t.from, to: t.to, x: t.x, y: t.y })),
      fields: answer.map((f, k) => ({ ...f, k })).filter((f) => f.y + f.h / 2 >= y0 && f.y + f.h / 2 < y1).map((f) => f.k) };
  });
  return { words, sentences: sents, exercises, fields: answer, tracks };
}
