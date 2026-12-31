// What a German exercise asks for and how to solve it, without any AI: the instruction verbs, a way to work for every kind of exercise,
// the numbers of exercises that go on from the page before, and checking answers against a solution. No page access here, so it is easy to test.
import { compareAnswer, tidy } from './grade.js';

// order does not matter: the verbs are shown in the order in which the instruction uses them
const VERBS = [
  [/\bsprechen Sie nach\b|\bnachsprechen\b/i, 'Sprechen Sie nach', 'say it after the recording', 'শুনে শুনে বলুন'],
  [/\bh[öo]ren(?= Sie)|\bh[öo]rt?\b/i, 'Hören Sie', 'listen', 'শুনুন'],
  [/\blesen(?= Sie)/i, 'Lesen Sie', 'read', 'পড়ুন'],
  [/\berg[äa]nzen(?= Sie)/i, 'Ergänzen Sie', 'fill in what is missing', 'যা নেই তা বসান'],
  [/\bschreiben(?= Sie)/i, 'Schreiben Sie', 'write', 'লিখুন'],
  [/\bordnen Sie[^.!?]*\bzu\b|\bzuordnen\b/i, 'Ordnen Sie zu', 'match what belongs together', 'মিলিয়ে দিন'],
  [/\bordnen Sie(?![^.!?]*\bzu\b)|\bsortieren(?= Sie)/i, 'Ordnen Sie', 'put in the right order', 'ঠিক ক্রমে সাজান'],
  [/\bnotieren(?= Sie)/i, 'Notieren Sie', 'write down short notes', 'সংক্ষেপে লিখুন'],
  [/\bkreuzen(?= Sie)/i, 'Kreuzen Sie an', 'tick the right one', 'সঠিকটিতে টিক দিন'],
  [/\bsprechen(?= Sie(?! nach))/i, 'Sprechen Sie', 'speak', 'বলুন'],
  [/\barbeiten(?= Sie)|\bzu zweit\b|\bin gruppen\b/i, 'Arbeiten Sie zu zweit', 'work with a partner or group', 'সঙ্গীর সাথে করুন'],
  [/\bmarkieren(?= Sie)/i, 'Markieren Sie', 'mark', 'চিহ্ন দিন'],
  [/\bunterstreichen(?= Sie)/i, 'Unterstreichen Sie', 'underline', 'নিচে দাগ দিন'],
  [/\bsehen(?= Sie)/i, 'Sehen Sie an', 'look at', 'দেখুন'],
  [/\bspielen(?= Sie)/i, 'Spielen Sie', 'play or act it out', 'খেলুন বা অভিনয় করুন'],
  [/\bw[äa]hlen(?= Sie)/i, 'Wählen Sie', 'choose', 'বেছে নিন'],
  [/\bvergleichen(?= Sie)/i, 'Vergleichen Sie', 'compare', 'তুলনা করুন'],
  [/\bkontrollieren(?= Sie)/i, 'Kontrollieren Sie', 'check your answers', 'উত্তর মিলিয়ে দেখুন'],
  [/\bkorrigieren(?= Sie)/i, 'Korrigieren Sie', 'correct the mistakes', 'ভুল ঠিক করুন'],
  [/\b(?:be)?antworten(?= Sie)/i, 'Antworten Sie', 'answer', 'উত্তর দিন'],
  [/\bfragen(?= Sie)/i, 'Fragen Sie', 'ask', 'প্রশ্ন করুন'],
  [/\b(?:erz[äa]hlen|berichten)(?= Sie)/i, 'Erzählen Sie', 'tell', 'বর্ণনা করুন'],
  [/\bbeschreiben(?= Sie)/i, 'Beschreiben Sie', 'describe', 'বর্ণনা দিন'],
  [/\bverbinden(?= Sie)/i, 'Verbinden Sie', 'connect', 'যোগ করুন'],
  [/\bbilden(?= Sie)/i, 'Bilden Sie', 'build (sentences or words)', 'বাক্য বা শব্দ গঠন করুন'],
  [/\bsammeln(?= Sie)/i, 'Sammeln Sie', 'collect (words, ideas)', 'সংগ্রহ করুন'],
  [/\brecherchieren(?= Sie)/i, 'Recherchieren Sie', 'look it up', 'খুঁজে বের করুন'],
  [/\bsuchen(?= Sie)|\bfinden(?= Sie)/i, 'Suchen Sie', 'find', 'খুঁজুন'],
  [/\bnummerieren(?= Sie)/i, 'Nummerieren Sie', 'number them', 'নম্বর দিন'],
  [/\bvariieren(?= Sie)/i, 'Variieren Sie', 'say it again with other words', 'শব্দ বদলে আবার বলুন'],
  [/\bpr[äa]sentieren(?= Sie)/i, 'Präsentieren Sie', 'present', 'উপস্থাপন করুন'],
  [/\bw[üu]rfeln(?= Sie)/i, 'Würfeln Sie', 'roll the dice', 'ছক্কা ফেলুন'],
  [/\bstreichen(?= Sie)/i, 'Streichen Sie durch', 'cross out', 'কেটে দিন'],
  [/\bbuchstabieren(?= Sie)/i, 'Buchstabieren Sie', 'spell', 'বানান করে বলুন'],
  [/\brichtig oder falsch\b/i, 'richtig oder falsch', 'true or false', 'ঠিক না ভুল'],
  [/\bwas passt\b|\bwelche\w*\b[^.!?]*\bpass(?:t|en)\b/i, 'Was passt?', 'what fits?', 'কোনটি মেলে?'],
  [/\bwas geh[öo]rt zusammen\b/i, 'Was gehört zusammen?', 'what belongs together?', 'কোনগুলো একসাথে যায়?'],
];
/** The instruction verbs of an exercise, in order: [{ de, en, bn }], at most four. */
export function verbsOf(title) {
  const t = String(title || ''), hit = VERBS.map(([re, de, en, bn]) => ({ at: t.search(re), de, en, bn })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at);
  return hit.slice(0, 4).map(({ de, en, bn }) => ({ de, en, bn }));
}

const HOW = {
  gap: [['Read the whole sentence first, also the part after the gap.', 'আগে পুরো বাক্যটি পড়ুন, ফাঁকা জায়গার পরের অংশও।'], ['Ask what is missing: a verb, a noun, an article or a small word?', 'কী নেই ভাবুন: ক্রিয়া, বিশেষ্য, আর্টিকেল, নাকি ছোট কোনো শব্দ?'], ['If it is a verb, look for the subject: ich -e, du -st, er/sie/es -t, wir/sie/Sie -en.', 'ক্রিয়া হলে কর্তা খুঁজুন: ich -e, du -st, er/sie/es -t, wir/sie/Sie -en।']],
  choice: [['Read the question, then all the choices.', 'প্রশ্নটি পড়ুন, তারপর সবগুলো বিকল্প পড়ুন।'], ['Cross out what is certainly wrong.', 'যেগুলো নিশ্চিত ভুল সেগুলো বাদ দিন।'], ['Find the word or sentence on the page that proves your answer.', 'পাতায় সেই শব্দ বা বাক্য খুঁজুন যা আপনার উত্তর প্রমাণ করে।']],
  'listen-choice': [['Read all the choices before you press play. Then you know what to listen for.', 'অডিও চালানোর আগে সব বিকল্প পড়ে নিন, তাহলে বুঝবেন কী শুনতে হবে।'], ['Listen once without stopping and tick what you are sure about.', 'একবার না থেমে শুনুন, যেটি নিশ্চিত সেটিতে টিক দিন।'], ['Listen again for the rest. Every wrong choice often uses a word you hear, so listen to the whole sentence.', 'বাকিগুলোর জন্য আবার শুনুন। ভুল বিকল্পেও শোনা শব্দ থাকতে পারে, তাই পুরো বাক্য শুনুন।']],
  match: [['Start with the pair you are most sure about.', 'যে জোড়াটি নিয়ে সবচেয়ে নিশ্চিত সেটি দিয়ে শুরু করুন।'], ['Look for words with the same topic or a question with its answer.', 'একই বিষয়ের শব্দ বা প্রশ্ন ও তার উত্তর খুঁজুন।'], ['Use every letter only once. What is left at the end belongs together.', 'প্রতিটি অক্ষর একবারই ব্যবহার করুন। শেষে যা থাকে তা একসাথে যায়।']],
  order: [['Find the beginning: a greeting, a question or a time like “am Morgen”.', 'শুরুটা খুঁজুন: অভিবাদন, প্রশ্ন, বা “am Morgen”-এর মতো সময়।'], ['Look for order words: zuerst, dann, danach, zum Schluss.', 'ক্রম বোঝায় এমন শব্দ খুঁজুন: zuerst, dann, danach, zum Schluss।'], ['Read it once more from the top. Does every answer follow its question?', 'শুরু থেকে আরেকবার পড়ুন। প্রতিটি উত্তর কি তার প্রশ্নের পরে আসে?']],
  write: [['Look for a model on the page and keep its structure.', 'পাতায় নমুনা খুঁজুন এবং তার গঠন ঠিক রাখুন।'], ['Write short sentences. In a statement the verb is always in second place.', 'ছোট বাক্য লিখুন। সাধারণ বাক্যে ক্রিয়া সবসময় দ্বিতীয় স্থানে।'], ['Check at the end: capital letters for nouns, verb endings, full stop.', 'শেষে দেখুন: বিশেষ্যের বড় হাতের অক্ষর, ক্রিয়ার শেষ অংশ, বাক্যের শেষে ফুলস্টপ।']],
  speak: [['Read the example aloud two or three times.', 'উদাহরণটি দুই-তিনবার জোরে পড়ুন।'], ['Change only one word at a time: a name, a place, a time.', 'একবারে একটি শব্দ বদলান: নাম, জায়গা বা সময়।'], ['No partner? Say both roles yourself, or write down your part first.', 'সঙ্গী নেই? দুজনের কথাই নিজে বলুন, অথবা আগে নিজের অংশ লিখে নিন।']],
  listen: [['Read the task and look at the pictures before you press play.', 'অডিও চালানোর আগে প্রশ্ন পড়ুন ও ছবি দেখুন।'], ['Listen for the main point first: who, where, what?', 'প্রথমে মূল কথা শুনুন: কে, কোথায়, কী?'], ['Listen a second time for names, numbers and times.', 'দ্বিতীয়বার নাম, সংখ্যা ও সময় শুনুন।']],
  read: [['Look at the title and pictures: what is the text about?', 'শিরোনাম ও ছবি দেখুন: লেখাটি কী নিয়ে?'], ['Read the questions first, then look for the answer in the text.', 'আগে প্রশ্নগুলো পড়ুন, তারপর লেখায় উত্তর খুঁজুন।'], ['You do not need every word. Tap the ones that stop you.', 'সব শব্দ জানা জরুরি নয়। যেটিতে আটকে যান সেটিতে চাপ দিন।']],
  open: [['Read the instruction and find the verb: it tells you what to do.', 'নির্দেশনাটি পড়ুন ও ক্রিয়াটি খুঁজুন: সেটিই বলে দেয় কী করতে হবে।'], ['Look for an example on the page and do it the same way.', 'পাতায় উদাহরণ খুঁজুন এবং একইভাবে করুন।'], ['Answer in short, simple sentences.', 'ছোট, সহজ বাক্যে উত্তর দিন।']],
};
/** How to work on this kind of exercise: [{ en, bn }]. */
export const howTo = (kind) => (HOW[kind] || HOW.open).map(([en, bn]) => ({ en, bn }));

/** Shown numbers. An exercise at the top of a page may only have a letter: it goes on from the last number of the page before ({ num, letter }). */
export function labels(exercises, before = null) {
  let num = before?.num ?? null, letter = before?.letter || ''; const out = {};
  for (const e of exercises) {
    if (e.num != null) { num = e.num; } else if (e.letter && num != null && e.letter <= letter) { num += 1; } // "a" after "4c" can only be 5a
    letter = e.letter || ''; out[e.id] = e.num != null ? e.id : num != null ? `${num}${e.letter}` : e.letter || e.id;
  }
  return { of: out, last: exercises.length ? { num, letter } : before };
}

/** The printed item numbers 1, 2, 3 … and the letters A, B, C … inside an exercise, without the number of the exercise itself. */
export function printedItems(words, e) {
  const inside = words.filter((w) => { const y = w.box.y + w.box.h / 2; return y >= e.y0 && y < e.y1 && !(e.x != null && w.box.x < e.x + 0.03 && Math.abs(w.box.y - e.y) < 0.014); }).map((w) => String(w.t || w.text || '').replace(/[.):]+$/, ''));
  const run = (list) => { let n = 0; while (n < list.length && inside.includes(list[n])) n++; return n > 1 ? list.slice(0, n) : []; };
  const nums = run(Array.from({ length: 20 }, (_, i) => String(i + 1))), big = run([...'ABCDEFGHIJKL']), low = run([...'abcdefghij']);
  return { nums, letters: big.length ? big : low };
}

// ------------------------------------------------------------------ choices
const LETTER = /^([A-La-l])(?:[.):]\s*|\s+)(?=\S)/;
/** "B Ich spreche Deutsch." → { key: 'B', text: 'Ich spreche Deutsch.' }; "richtig" → { key: 'richtig', text: 'richtig' } */
export function optionsOf(item) {
  const all = (item.options || []).map((o) => tidy(o)).filter(Boolean), lettered = all.length > 1 && all.every((o) => LETTER.test(o) || /^[A-La-l]$/.test(o));
  return all.map((o) => { if (!lettered) return { key: o, text: o }; const m = o.match(LETTER); return m ? { key: m[1], text: o.slice(m[0].length) } : { key: o, text: '' }; });
}
const parts = (s) => tidy(s).split(/\s*\+\s*/).filter(Boolean);
/** Which of the choices an answer names. "B", "b", "B Ich spreche …" and "Ich spreche …" are all choice B. */
export function chosen(options, answer) {
  const low = (s) => tidy(s).toLowerCase().replace(/[.!?]+$/, '');
  const find = (a) => options.find((o) => o.key === a) || options.find((o) => low(o.key) === low(a)) || options.find((o) => o.text && low(o.text) === low(a)) || options.find((o) => { const m = a.match(LETTER); return m && low(o.key) === low(m[1]) && o.text; });
  const got = parts(answer).map(find); return got.length && got.every(Boolean) ? [...new Set(got.map((o) => o.key))] : [];
}

/**
 * Checks what can be judged without asking anybody. all: [{ n, answer, ticks? }]; key: { 1: 'heißen', … } from the learner's own official solutions;
 * guide: the AI's worked-out exercise. Returns { items: verdicts, left: what nobody could judge yet, by: 'official' | 'ai' | null }.
 */
export function judge(all, { key = null, guide = null } = {}) {
  const items = [], left = []; let ai = false, official = false;
  for (const x of all) {
    const g = guide && guide.items.find((q) => q.n === x.n), k = key && key[x.n] !== undefined ? key[x.n] : null;
    if (x.ticks && key) { const want = Object.values(key).join(', '), ok = compareAnswer(x.ticks.join(', '), want); official = true; items.push({ n: x.n, given: x.answer, verdict: ok.correct ? 'correct' : 'wrong', corrected: want, errors: [], explanation_en: ok.correct ? 'Correct.' : 'Compare your ticks with the solution.', explanation_bn: ok.correct ? 'সঠিক।' : 'সমাধানের সাথে মিলিয়ে দেখুন।' }); continue; }
    if (k == null && !(g && g.a && !guide.open)) { left.push(x); continue; }
    if (k != null) official = true; else ai = true;
    const right = k ?? g.a, opts = g ? optionsOf(g) : [], want = opts.length > 1 ? chosen(opts, right) : [];
    if (want.length) {
      const got = chosen(opts, x.answer), ok = got.length === want.length && want.every((w) => got.includes(w)), some = got.some((w) => want.includes(w));
      items.push({ n: x.n, given: x.answer, verdict: ok ? 'correct' : some && want.length > 1 ? 'partly' : 'wrong', corrected: want.map((w) => { const o = opts.find((q) => q.key === w); return o.text && o.text !== o.key ? `${o.key} ${o.text}` : o.key; }).join(' + '), errors: [], explanation_en: g.why_en || (ok ? 'Correct.' : ''), explanation_bn: g.why_bn || (ok ? 'সঠিক।' : '') });
      continue;
    }
    const c = compareAnswer(x.answer, k != null ? k : [g.a, ...(g.also || [])]), why = g && (c.correct || c.kind === 'different' || c.kind === 'article' || c.kind === 'ending');
    items.push({ n: x.n, given: x.answer, verdict: c.correct ? 'correct' : c.type === 'spelling' ? 'partly' : 'wrong', corrected: c.answer, errors: c.correct ? [] : [{ type: c.type, en: c.en, bn: c.bn }],
      explanation_en: [c.correct && why && g.why_en ? '' : c.en, why ? g.why_en : ''].filter(Boolean).join(' '), explanation_bn: [c.correct && why && g.why_bn ? '' : c.bn, why ? g.why_bn : ''].filter(Boolean).join(' ') });
  }
  return { items, left, by: ai ? 'ai' : official ? 'official' : null };
}

// ------------------------------------------------------------------ lines printed on the page ↔ questions
const bag = (s) => tidy(s).toLowerCase().replace(/[^a-zäöüß0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
/**
 * Which answer line on the page belongs to which question, by the words printed around it, so typing in one place shows up in the other.
 * lines: [{ k, before, after }]; items: [{ n, q, options }]. Only sure pairs are returned: { n: k }.
 */
export function matchLines(lines, items) {
  const pairs = [];
  for (const l of lines) for (const it of items) {
    if (optionsOf(it).length > 1) continue;
    const [q0, q1 = ''] = String(it.q || '').split(/_{2,}|…{1,}/), b = bag(l.before).slice(-3), a = bag(l.after).slice(0, 2), qb = bag(q0).slice(-3), qa = bag(q1).slice(0, 2);
    const hit = b.filter((w) => qb.includes(w)).length + a.filter((w) => qa.includes(w)).length, all = Math.max(1, Math.min(3, qb.length) + Math.min(2, qa.length)), s = hit / all;
    if (hit && s >= 0.6) pairs.push({ l, it, s: s + hit / 20 });
  }
  const out = {}, used = new Set();
  for (const p of pairs.sort((x, y) => y.s - x.s)) {
    if (out[p.it.n] || used.has(p.l.k)) continue;
    if (pairs.some((q) => q !== p && q.s === p.s && (q.l === p.l) !== (q.it === p.it) && !used.has(q.l.k) && !out[q.it.n])) continue; // two equally good places: better none than a wrong one
    out[p.it.n] = p.l.k; used.add(p.l.k);
  }
  return out;
}

// ------------------------------------------------------------------ text from the AI
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** The little formatting the AI may use (**bold**, lists, paragraphs). Everything else is shown as plain text, so an answer can never add code to the page. */
/** say: German words in bold can be tapped to hear them. */
export function richText(text, say = false) {
  const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, say ? '<button type="button" class="sayb" lang="de" data-say="$1">$1</button>' : '<b lang="de">$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  const out = []; let list = null;
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const l = raw.trim(), m = l.match(/^(?:[-•*]|(\d{1,2})[.)])\s+(.*)$/);
    if (m) { const t = m[1] ? 'ol' : 'ul'; if (list?.t !== t) { list = { t, li: [], from: m[1] }; out.push(list); } list.li.push(inline(m[2])); continue; }
    if (!l) { list = null; continue; } list = null; out.push(`<p>${inline(l.replace(/^#{1,4}\s+/, ''))}</p>`);
  }
  return out.map((x) => (typeof x === 'string' ? x : `<${x.t}${x.from > 1 ? ` start="${Number(x.from)}"` : ''}>${x.li.map((i) => `<li>${i}</li>`).join('')}</${x.t}>`)).join('');
}
