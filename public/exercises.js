// The exercises of a book page: one at a time, with what to do, how to solve it, places to answer, a check for every single answer and the solution.
// Order of trust when checking: the learner's own official answer key, then the worked-out exercise from the AI, then the learner. Always labelled.
import { app, $, $$, esc, icon, api, toast, loading, fmtDate, xpPop, local, lang } from './app.js';
import { idb } from './db.js';
import { pdfText } from './ocr.js';
import { chapterOfPage } from './layout.js';
import { parseKey, compareAnswer } from './grade.js';
import { verbsOf, howTo, labels, printedItems, optionsOf, chosen, judge, matchLines } from './tasks.js';
import { tx } from './aihelp.js';
import { small } from './calmview.js';

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const BASIS = { official: ['good', 'Checked with your official answer key', 'আপনার অফিসিয়াল উত্তরমালা দিয়ে যাচাই করা'], 'official+ai': ['good', 'Official answer key, explained by AI', 'অফিসিয়াল উত্তরমালা, ব্যাখ্যা AI-এর'], ai: ['warn', 'Checked by AI, so it can be wrong', 'AI যাচাই করেছে, তাই ভুল থাকতে পারে'], self: ['', 'Checked by you', 'আপনি নিজে যাচাই করেছেন'] };
const VERDICT = { correct: ['good', 'check', 'right', 'সঠিক'], partly: ['warn', 'pen', 'almost', 'প্রায় ঠিক'], wrong: ['bad', 'x', 'not yet', 'এখনও ঠিক নয়'], unclear: ['', 'eye', 'compare yourself', 'নিজে মিলিয়ে দেখুন'] };
const FORMS = [['lines', 'Answer lines from the page'], ['match', 'Matching (1 → C)'], ['order', 'Order (1, 2, 3 …)'], ['text', 'Free text']];
const NAME = { text: 'Your text', hand: 'Handwriting', x: 'Boxes on the page' };
const score = (s) => { const it = s?.result?.items; if (!it || !it.length) return null; return { ok: it.filter((x) => x.verdict === 'correct').length, of: it.length }; };

export function createExercises({ R, fid, touch, audio, mode, sheet, focus, turn, help }) {
  const shown = new Map(), checked = new Map(); // for this visit: which answers are open, and the last check of every exercise
  const at = (e) => `${R.book}:${R.page}:${e.id}`, find = (id) => R.pg?.exercises.find((e) => e.id === id) || R.pg?.exercises.find((e) => label(e) === id);
  const label = (e) => (R.before !== undefined && labels(R.pg.exercises, R.before).of[e.id]) || String(e.id).replace('…', '') || '·';
  /** Before, an exercise at the top of a page had no number ("…b"). What was saved under that name still belongs to it. */
  const was = (id) => { const o = `…${String(id).replace(/^\d+/, '')}`; return o !== id && !R.pg.exercises.some((e) => e.id === o) ? o : null; };
  const data = (id) => (R.data.ex[id] ||= { ...(R.data.ex[was(id)] || {}) });
  const tries = (e) => R.subs.filter((s) => s.exercise === e.id || (s.exercise.startsWith('…') && s.exercise === was(e.id)));
  const own = (e) => e.fields.map((n) => ({ ...R.pg.fields[n], k: fid(R.pg.fields[n]) }));
  /** Word printed right after a tick box, to show what was ticked. */
  const boxLabel = (f) => { const w = R.pg.words.filter((x) => Math.abs(x.box.y + x.box.h / 2 - (f.y + f.h / 2)) < 0.008 && x.box.x > f.x + f.w * 0.5).sort((a, b) => a.box.x - b.box.x)[0]; return w ? w.core : ''; };
  const lineLabel = (f) => { const l = R.pg.words.filter((x) => x.conf > 55 && Math.abs(x.box.y + x.box.h / 2 - (f.y + f.h * 0.55)) < 0.009).sort((a, b) => a.box.x - b.box.x), before = l.filter((x) => x.box.x < f.x + 0.004).slice(-4), after = l.filter((x) => x.box.x > f.x + f.w - 0.01).slice(0, 3); return { before: before.map((x) => x.t).join(' '), after: after.map((x) => x.t).join(' ') }; };
  const contextOf = (e) => R.pg.sentences.filter((s) => R.pg.exercises[s.ex] === e).map((s) => s.text).join('\n');
  const guideOf = (e) => { const g = help.cur().ex[e.id]; return g && (g.items.length || g.steps.length) ? g : null; };
  const state = (e) => { const s = score(tries(e).at(-1)); return !s ? '' : s.ok === s.of ? 'ok' : 'try'; };
  const open = () => $('.exc');

  // ---------------------------------------------------------------- which places to answer an exercise has
  /** One description for all forms: { type, rows: [{ n, q, opts, multi, k (line on the page), long }], share } */
  function form(e) {
    const d = data(e.id), g = guideOf(e), f = own(e), lines = f.filter((x) => x.type === 'line'), boxes = f.filter((x) => x.type === 'box');
    if (g && g.items.length) {
      const map = matchLines(lines.map((x) => ({ k: x.k, ...lineLabel(x) })), g.items), all = g.items.map(optionsOf), sig = (o) => o.map((x) => `${x.key} ${x.text}`).join('|');
      const share = all.length > 1 && all[0].length > 1 && all.every((o) => sig(o) === sig(all[0])) && all[0].some((x) => x.text !== x.key && x.text) ? all[0] : null; // the same long list for every question is printed once
      const rows = g.items.map((it, i) => ({ n: it.n, q: it.q, it, opts: all[i].length > 1 ? all[i] : null, multi: / \+ /.test(it.a), k: map[it.n], long: g.open && !/_{2,}/.test(it.q) && (g.items.length === 1 || e.kind === 'write' || it.a.length > 45) }));
      const used = new Set(Object.values(map)); return { type: 'guide', rows, share, extra: lines.filter((x) => !used.has(x.k)), boxes };
    }
    const type = d.type || (e.kind === 'match' ? 'match' : e.kind === 'order' ? 'order' : f.length ? 'lines' : 'text');
    if (type === 'match' || type === 'order') {
      const p = printedItems(R.pg.words, e), n = d.rows || Math.max(p.nums.length, ...Object.keys(d.items || {}).map(Number).filter(Boolean), 0) || (type === 'order' ? p.letters.length : 0) || 3, letters = p.letters.length > 1 ? p.letters : [...'ABCDEF'];
      return { type, rows: Array.from({ length: Math.min(20, n) }, (_, i) => ({ n: String(i + 1), q: '', opts: type === 'match' ? letters.map((key) => ({ key, text: '' })) : null })), extra: [], boxes: [], count: true };
    }
    return { type, rows: type === 'lines' ? lines.map((x, i) => { const l = lineLabel(x); return { n: String(i + 1), q: `${l.before.replace(/^\d{1,2}[.)]?\s+/, '')} ___ ${l.after}`, k: x.k }; }) : [], extra: [], boxes: type === 'lines' ? boxes : [], main: type === 'text' };
  }
  const value = (e, r) => String((r.k ? R.data.fields[r.k] : data(e.id).items?.[r.n]) ?? '');

  // ---------------------------------------------------------------- drawing
  function pick() { // the first exercise that is not finished and still in view
    const s = $('#pscroll'), h = $('#sheetp').getBoundingClientRect().height || 1, top = s.scrollTop / h, l = R.pg.exercises, seen = l.filter((e) => e.y1 > top + 0.04);
    return (seen.find((e) => state(e) !== 'ok') || seen[0] || l[0])?.id || null;
  }
  function draw() {
    const body = $('#pbody'), list = R.pg.exercises, y = body.scrollTop, same = open()?.dataset.ex;
    if (!list.length) { body.innerHTML = `<div class="empty">${icon('pen', 26)}<p>${tx('No numbered exercises on this page. You can still type and draw anywhere on it, or ask the AI about it.', 'এই পাতায় নম্বর দেওয়া অনুশীলন নেই। তবু যেকোনো জায়গায় লিখতে ও আঁকতে পারেন, বা AI-কে জিজ্ঞেস করতে পারেন।')}</p></div>`; return; }
    if (!list.some((e) => e.id === R.open)) R.open = pick();
    const i = list.findIndex((e) => e.id === R.open), e = list[i]; help.load(); auto(e);
    body.innerHTML = `<nav class="xnav" aria-label="Exercises on page ${R.page}"><button class="ib" data-step="-1" aria-label="Previous exercise" ${i ? '' : 'disabled'}>${icon('left', 18)}</button><div class="xchips">${list.map((x) => { const st = state(x); return `<button class="xchip ${x === e ? 'on' : ''} ${st}" data-open="${esc(x.id)}" ${x === e ? 'aria-current="true"' : ''} aria-label="Exercise ${esc(label(x))}${st === 'ok' ? ', all right' : st ? ', tried' : ''}">${esc(label(x))}${st === 'ok' ? icon('check', 13) : ''}</button>`; }).join('')}</div><button class="ib" data-step="1" aria-label="Next exercise" ${i < list.length - 1 ? '' : 'disabled'}>${icon('right', 18)}</button></nav>${view(e, list[i + 1])}`;
    $$('[data-open]', body).forEach((b) => { b.onclick = () => go(b.dataset.open); }); $$('[data-step]', body).forEach((b) => { b.onclick = () => go(list[i + Number(b.dataset.step)].id); });
    const on = $('.xchip.on', body), strip = $('.xchips', body); if (on) strip.scrollLeft = on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
    wire(e); body.scrollTop = same === e.id ? y : 0;
  }
  const go = (id) => { R.open = id; draw(); focus(id); };
  const asList = () => R.pg.exercises.filter((x, i, a) => a.findIndex((q) => q.id === x.id) === i).map((x) => ({ id: x.id, label: label(x), y: x.y0 }));
  /** Asks the AI for this exercise by itself once the learner has agreed; a failed one waits for a tap. */
  function auto(e) { const m = help.cur(); if (m.ready && help.on() && help.agreed() && !m.ex[e.id] && !m.busy.has(e.id) && !m.err[e.id]) queueMicrotask(() => { if (help.cur() === m && R.tab === 'ex' && R.open === e.id) help.prepare(asList(), e.id); }); }

  function view(e, next) {
    const d = data(e.id), g = guideOf(e), m = help.cur(), f = form(e), subs = tries(e), listen = e.tracks.length || /listen/.test(e.kind) || /\bh[öo]ren\b/i.test(e.title), verbs = verbsOf(e.title), hasInk = R.ink.within(e.y0, e.y1).some((s) => s.t !== 'hl'), last = checked.get(at(e));
    const how = local.get('nw.how', null) ?? !small(), steps = g && g.steps.length ? g.steps : howTo(e.kind), answers = g && g.items.some((x) => x.a), all = shown.get(at(e))?.has('*');
    const ai = m.busy.has(e.id) ? `<div class="aiwait"><span class="spinner"></span> ${tx('The AI is working out this exercise. This takes about 10 to 40 seconds; you can already start.', 'AI অনুশীলনটি সমাধান করছে। ১০ থেকে ৪০ সেকেন্ড লাগে; আপনি এখনই শুরু করতে পারেন।')}</div>`
      : g || !m.ready || !help.on() ? '' : m.wants === e.id && !help.agreed() ? help.gate() : m.err[e.id] ? `<div class="note warn small">${esc(m.err[e.id])} <button class="link" data-prep>Try again</button></div>` : `<button class="btn soft small aigo" data-prep>${icon('spark', 16)} ${tx('Show questions, steps and answers', 'প্রশ্ন, ধাপ ও উত্তর দেখান')}</button>`;
    return `<article class="exc open" data-ex="${esc(e.id)}"><header class="xh"><span class="exid">${esc(label(e))}</span><h3 lang="de">${esc(e.title || 'Aufgabe')}</h3></header>
      <div class="exf">
      ${g?.task_en ? `<p class="xtask">${tx(g.task_en, g.task_bn)}</p>` : ''}${verbs.length ? `<ul class="xverbs">${verbs.map((v) => `<li><b lang="de">${esc(v.de)}</b> ${tx(v.en, v.bn)}</li>`).join('')}</ul>` : ''}
      ${listen ? `<button class="btn small soft" data-aud="${esc(e.id)}">${icon('vol', 16)} ${tx('Play the recording', 'অডিও চালান')}${e.tracks.length ? ` ${esc(e.tracks.map((t) => t.track).join(', '))}` : ''}</button>` : ''}
      <details class="xhow" ${how ? 'open' : ''}><summary>${icon('bolt', 16)} ${tx('How to solve it', 'কীভাবে সমাধান করবেন')}</summary><ol>${steps.map((s) => `<li>${tx(s.en, s.bn)}</li>`).join('')}</ol>${help.on() && help.agreed() ? `<button class="link" data-hint>${tx('Give me one more hint', 'আরেকটি ইঙ্গিত দিন')}</button>` : ''}</details>
      ${ai}
      ${f.share ? `<ul class="xshare" lang="de">${f.share.map((o) => `<li><b>${esc(o.key)}</b> ${esc(o.text)}</li>`).join('')}</ul>` : ''}
      <div class="xitems">${f.rows.map((r) => item(e, r, f, g, last, all)).join('')}</div>
      ${f.boxes.length ? `<div class="bxs">${f.boxes.map((x) => `<label><input type="checkbox" data-mf="${x.k}" ${R.data.fields[x.k] ? 'checked' : ''}> <span lang="de">${esc(boxLabel(x)) || 'box'}</span></label>`).join('')}</div>` : ''}
      ${f.count ? `<div class="row"><button class="link small" data-rows="1">+ one more line</button>${f.rows.length > 1 ? '<button class="link small" data-rows="-1">− one line less</button>' : ''}</div>` : ''}
      ${f.main ? `<textarea class="xtext" data-text lang="de" rows="4" spellcheck="false" aria-label="Your answer" placeholder="${lang() === 'bn' ? 'এখানে আপনার উত্তর লিখুন …' : 'Write your answer here …'}">${esc(d.text || '')}</textarea>` : ''}
      ${hasInk ? `<div class="hand"><span>${icon('pen', 14)} Your handwriting in this exercise is checked too.</span>${d.read ? `<label class="small muted">Recognised text (correct it if needed)<textarea data-read rows="3" lang="de">${esc(d.read)}</textarea></label>` : ''}</div>` : ''}
      <div class="xacts"><button class="btn primary" data-check>${icon('check', 17)} ${tx('Check', 'যাচাই করুন')}</button>${answers ? `<button class="btn soft" data-all aria-pressed="${!!all}">${icon(all ? 'eyeoff' : 'eye', 17)} ${all ? tx('Hide answers', 'উত্তর লুকান') : tx('Show answers', 'উত্তর দেখুন')}</button>` : `<button class="btn soft" data-sol>${icon('eye', 17)} ${tx('Solution', 'সমাধান')}</button>`}<button class="btn ghost" data-ask>${icon('spark', 17)} ${tx('Ask AI', 'AI-কে জিজ্ঞেস করুন')}</button></div>
      <div data-out>${last ? summary(last, next) : ''}</div>
      ${g ? `<p class="aisrc">${tx('Questions, steps and answers were worked out by AI from the page.', 'প্রশ্ন, ধাপ ও উত্তর AI পাতা থেকে তৈরি করেছে।')} ${g.confidence === 'high' ? tx('They can be wrong.', 'ভুল থাকতে পারে।') : `<b>${tx('The AI is not completely sure here.', 'AI এখানে পুরোপুরি নিশ্চিত নয়।')}</b>`}${app.user?.admin && help.on() ? ' <button class="link" data-redo>Work it out again</button>' : ''}</p>` : ''}
      <details class="custom xmore"><summary>${tx('More', 'আরও')}</summary>
        ${f.main ? '' : `<label class="small muted">${tx('Notes or a longer answer', 'নোট বা বড় উত্তর')}<textarea data-text lang="de" rows="2" spellcheck="false">${esc(d.text || '')}</textarea></label>`}
        ${hasInk ? '' : `<button class="link" data-hand>${icon('pen', 14)} Write by hand on the page</button>`}
        ${answers ? '<button class="link" data-sol>Official solution (from Klett)</button>' : ''}
        ${f.type === 'guide' ? '' : `<label class="small muted">Answer form <select data-type>${FORMS.map(([v, t]) => `<option value="${v}" ${v === f.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
        ${subs.length ? `<details class="custom"><summary>Earlier attempts (${subs.length})</summary>${[...subs].reverse().map((s) => { const c = score(s); return `<div class="att"><b>${fmtDate(s.at)}</b> <span class="muted small">${c ? `${c.ok}/${c.of} right` : 'saved'}</span>${full(s.result, s.basis, s.items)}</div>`; }).join('')}</details>` : ''}</details>
      </div></article>`;
  }
  /** One question with its place to answer. A gap is filled in right inside the sentence. */
  function item(e, r, f, g, last, all) {
    const v = value(e, r), res = last?.result.items.find((x) => x.n === r.n && x.given === v.trim()), k = res && (VERDICT[res.verdict] || VERDICT.unclear), name = `Answer ${r.n}`;
    const attr = r.k ? `data-mf="${r.k}"` : `data-it="${esc(r.n)}"`, field = (cls = '') => `<input type="text" class="${cls}" ${attr} lang="de" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${esc(name)}" value="${esc(v)}">`;
    const gaps = String(r.q || '').split(/_{2,}/), inline = !r.opts && !r.long && gaps.length === 2, picked = r.opts ? chosen(r.opts, v) : [];
    const place = r.opts ? `<div class="xo" role="group" aria-label="${esc(name)}">${r.opts.map((o) => `<button type="button" class="${picked.includes(o.key) ? 'on' : ''}" aria-pressed="${picked.includes(o.key)}" data-pick="${esc(r.n)}" data-v="${esc(o.key)}" ${r.multi ? 'data-multi' : ''} lang="de">${f.share || !o.text || o.text === o.key ? esc(o.key) : `<b>${esc(o.key)}</b> ${esc(o.text)}`}</button>`).join('')}</div>`
      : r.long ? `<textarea ${attr} rows="3" lang="de" spellcheck="false" aria-label="${esc(name)}">${esc(v)}</textarea>` : inline ? '' : field();
    const seen = all || shown.get(at(e))?.has(r.n), a = r.it;
    return `<div class="xi ${k ? k[0] : ''}" data-i="${esc(r.n)}"><span class="n">${esc(r.n)}</span><div class="xb">${inline ? `<p class="xq" lang="de">${esc(gaps[0])} ${field('gapin')} ${esc(gaps[1])}</p>` : r.q ? `<p class="xq" lang="de">${esc(r.q)}</p>` : ''}${place}
      ${res ? `<div class="xr"><span class="pill ${k[0]}">${icon(k[1], 12)} ${tx(k[2], k[3])}</span>${res.verdict !== 'correct' && res.corrected ? ` <b lang="de">${esc(res.corrected)}</b>` : ''}${res.also_accepted?.length ? ` <span class="muted small" lang="de">${tx('also:', 'আরও:')} ${esc(res.also_accepted.join(' / '))}</span>` : ''}<p>${tx(res.explanation_en || '', res.explanation_bn || '')}</p></div>` : ''}
      ${seen && a && !(res && res.corrected && !g.open) ? solved(a, g) : ''}</div>${a && !all ? `<button type="button" class="ib xpeek" data-peek="${esc(r.n)}" aria-pressed="${!!seen}" aria-label="${seen ? 'Hide' : 'Show'} the answer to ${esc(r.n)}" title="${seen ? 'Hide' : 'Show'} the answer">${icon(seen ? 'eyeoff' : 'eye', 18)}</button>` : ''}</div>`;
  }
  function solved(a, g) {
    if (!a.a) return `<div class="xa"><p>${tx('Only the recording gives this answer. Listen again, then compare with the official solution.', 'এই উত্তর শুধু অডিওতে আছে। আবার শুনুন, তারপর অফিসিয়াল সমাধানের সাথে মেলান।')}</p></div>`;
    const o = optionsOf(a), k = o.length > 1 ? chosen(o, a.a) : [], full_ = k.length ? k.map((x) => { const q = o.find((y) => y.key === x); return q.text && q.text !== q.key ? `${q.key} ${q.text}` : q.key; }).join(' + ') : a.a;
    return `<div class="xa"><span class="small muted">${g.open ? tx('Example answer', 'নমুনা উত্তর') : tx('Answer', 'উত্তর')}</span> <b lang="de">${esc(full_)}</b>${o.length > 1 ? '' : `<button class="listen tiny" data-say="${esc(a.a)}" aria-label="Listen to the answer">${icon('vol')}</button>`}${a.also.length ? `<span class="muted small" lang="de">${tx('also:', 'আরও:')} ${esc(a.also.join(' / '))}</span>` : ''}${a.why_en ? `<p>${tx(a.why_en, a.why_bn)}</p>` : ''}</div>`;
  }
  /** The result under the buttons. Answers with a place of their own already show theirs there. */
  function summary(last, next) {
    const s = score(last), e = find(R.open), f = e ? form(e).rows.map((r) => r.n) : [], rest = last.result.items.filter((x) => !f.includes(x.n)), b = BASIS[last.basis] || BASIS.self, bad = last.result.items.filter((x) => ['wrong', 'partly'].includes(x.verdict)).length;
    return `<div class="xsum ${s && s.ok === s.of ? 'good' : ''}"><div class="grow"><b>${s ? (lang() === 'bn' ? `<span lang="bn">${s.of.toLocaleString('bn')}টির মধ্যে ${s.ok.toLocaleString('bn')}টি সঠিক</span>` : `${s.ok} of ${s.of} right`) : ''}</b><span class="small muted">${tx(b[1], b[2])}${bad ? `${lang() === 'bn' ? '।' : '.'} <a href="#/mistakes">${tx(`${bad} in your mistake log`, `${bad.toLocaleString('bn')}টি ভুলের খাতায়`)}</a>` : ''}</span></div>${next ? `<button class="btn small" data-next="${esc(next.id)}">${tx('Next:', 'পরেরটি:')} ${esc(label(next))} ${icon('right', 15)}</button>` : `<button class="btn small" data-turn>${tx('Next page', 'পরের পাতা')} ${icon('right', 15)}</button>`}</div>${rest.length || last.result.overall_en ? full({ ...last.result, items: rest }, null) : ''}`;
  }
  function full(r, basis, items = []) {
    if (!r || !r.items) return items.map((x) => `<div class="small" lang="de">${esc(x.n)}: ${esc(x.answer)}</div>`).join('');
    const b = basis && (BASIS[basis] || BASIS.self);
    return `<div class="res">${b ? `<span class="pill ${b[0]}">${tx(b[1], b[2])}</span>` : ''}${r.items.map((x) => { const v = VERDICT[x.verdict] || VERDICT.unclear; return `<div class="ri ${v[0]}"><div class="row"><span class="pill ${v[0]}">${icon(v[1], 12)} ${tx(v[2], v[3])}</span><b>${esc(NAME[x.n] || x.n)}</b><span lang="de" class="${['wrong', 'partly'].includes(x.verdict) ? 'given' : ''}">${esc(x.given)}</span>${x.confidence === 'low' ? '<span class="pill warn">AI is not sure</span>' : ''}</div>
      ${x.verdict !== 'correct' && x.corrected ? `<div>${icon('right', 13)} <b lang="de">${esc(x.corrected)}</b>${x.also_accepted && x.also_accepted.length ? ` <span class="muted small" lang="de">${tx('also:', 'আরও:')} ${esc(x.also_accepted.join(' / '))}</span>` : ''}</div>` : ''}${x.explanation_en ? `<p class="small">${tx(x.explanation_en, x.explanation_bn)}</p>` : ''}</div>`; }).join('')}
      ${r.overall_en ? `<p class="small">${tx(r.overall_en, r.overall_bn)}</p>` : ''}</div>`;
  }

  // ---------------------------------------------------------------- answering
  function wire(e) {
    const f = $('.exf', open()), d = data(e.id), out = $('[data-out]', f);
    const page = (k, v) => { const p = $(`#flayer [data-f="${k}"]`); if (p) { if (p.type === 'checkbox') p.checked = v; else p.value = v; } };
    f.addEventListener('input', (ev) => {
      const t = ev.target, s = t.dataset; if (s.mf == null && s.it == null && !('text' in s) && !('read' in s)) return;
      if (s.mf != null) { const v = t.type === 'checkbox' ? t.checked : t.value; if (v) R.data.fields[s.mf] = v; else delete R.data.fields[s.mf]; page(s.mf, v); }
      if (s.it != null) (d.items ||= {})[s.it] = t.value; if ('text' in s) d.text = t.value; if ('read' in s) d.read = t.value;
      stale(t.closest('.xi')); touch();
    });
    f.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || ev.target.tagName !== 'INPUT' || ev.isComposing) return; ev.preventDefault(); const l = $$('.xitems input[type=text]', f), n = l[l.indexOf(ev.target) + 1]; if (n) n.focus(); else $('[data-check]', f).click(); });
    f.addEventListener('click', (ev) => {
      const t = ev.target.closest('button, summary'), s = t?.dataset; if (!t) return;
      if (s.pick != null) { const on = $$('.xo .on', t.closest('.xi')).map((x) => x.dataset.v), was = on.includes(s.v), v = 'multi' in s ? (was ? on.filter((x) => x !== s.v) : [...on, s.v]) : was ? [] : [s.v]; (d.items ||= {})[s.pick] = v.join(' + '); $$('[data-pick]', t.closest('.xi')).forEach((x) => { const y = v.includes(x.dataset.v); x.classList.toggle('on', y); x.setAttribute('aria-pressed', y); }); stale(t.closest('.xi')); touch(); return; }
      if (s.peek != null) { const w = shown.get(at(e)) || new Set(); if (!w.delete(s.peek)) w.add(s.peek); shown.set(at(e), w); again(`[data-peek="${CSS.escape(s.peek)}"]`); return; }
      if ('all' in s) { const w = shown.get(at(e)) || new Set(); if (w.has('*')) w.clear(); else w.add('*'); shown.set(at(e), w); again('[data-all]'); return; }
      if ('prep' in s) { if (!help.agreed()) { help.cur().wants = e.id; draw(); $('.aicard', open())?.scrollIntoView({ block: 'nearest' }); return; } help.prepare(asList(), e.id); return; }
      if ('redo' in s) { if (confirm(`Let the AI work out exercise ${label(e)} again? The new version replaces this one for every reader.`)) help.prepare(asList(), e.id, true); return; }
      if ('ask' in s) { help.ask('', { label: `${label(e)} ${e.title}`.slice(0, 70), text: `Exercise ${label(e)}: ${e.title}\n${contextOf(e)}`.slice(0, 1100) }); return; }
      if ('next' in s) { go(s.next); return; } if ('turn' in s) { turn(1); return; }
      if ('rows' in s) { d.rows = Math.max(1, Math.min(20, form(e).rows.length + Number(s.rows))); touch(); draw(); return; }
      if ('hint' in s) { t.disabled = true; api('POST', '/api/ai/hint', { instruction: e.title, context: contextOf(e), answer: collect(e).items.map((x) => `${x.n}: ${x.answer}`).join('\n') }).then((r) => { if (t.isConnected) t.outerHTML = `<p class="xhint">${tx(r.hint_en, r.hint_bn)}</p>`; }, (er) => { t.disabled = false; toast(esc(er.message)); }); return; }
      if ('hand' in s) { mode('draw'); focus(e.id); if (small()) sheet(false); toast('Write on the page inside this exercise, then press Check.'); return; }
      if ('check' in s) { check(e); return; } if ('sol' in s) solution(e);
    });
    $('.xhow', f).addEventListener('toggle', (ev) => local.set('nw.how', ev.target.open));
    const ty = $('[data-type]', f); if (ty) ty.onchange = () => { d.type = ty.value; touch(); draw(); };
  }
  /** Draws again and keeps the keyboard where it was. */
  function again(q) { draw(); $(q, open())?.focus({ preventScroll: true }); }
  /** A changed answer loses its old mark. */
  function stale(x) { if (!x || !/good|bad|warn/.test(x.className)) return; x.classList.remove('good', 'bad', 'warn'); $('.xr', x)?.remove(); }

  function collect(e) {
    const f = form(e), d = data(e.id), g = guideOf(e), items = [];
    for (const r of f.rows) { const v = value(e, r).trim(); if (v) items.push({ n: r.n, answer: v, around: r.q ? r.q.replace(/_{2,}/, '____').trim() : '' }); }
    // typed on the page itself, where no question was found for the line: a right answer finds its question by itself
    f.extra.forEach((x, i) => {
      const v = String(R.data.fields[x.k] || '').trim(), l = lineLabel(x); if (!v) return;
      const hit = g && !g.open && g.items.find((q) => q.a && !items.some((y) => y.n === q.n) && optionsOf(q).length < 2 && compareAnswer(v, [q.a, ...q.also]).correct); items.push({ n: hit ? hit.n : `p${i + 1}`, answer: v, around: `${l.before} ____ ${l.after}`.trim() });
    });
    const t = f.boxes.filter((x) => R.data.fields[x.k]).map(boxLabel); if (t.length) items.push({ n: 'x', answer: `ticked: ${t.join(', ')}`, ticks: t });
    if ((d.text || '').trim()) items.push({ n: 'text', answer: d.text.trim() });
    return { items, d };
  }
  async function check(e) {
    const out = $('[data-out]', open()), { items, d } = collect(e), pic = R.ink.picture(e.y0, e.y1, R.aspect), g = guideOf(e), ai = help.on() && help.agreed(), here = () => R.pg?.exercises.includes(e) && R.open === e.id && $('[data-out]', open());
    if (!items.length && !pic) { out.innerHTML = `<div class="note warn small">${tx('Nothing to check yet. Answer at least one question first.', 'যাচাই করার কিছু নেই। আগে অন্তত একটি প্রশ্নের উত্তর দিন।')}</div>`; return; }
    if (pic && ai && !d.confirmed) {
      out.innerHTML = loading('Reading your handwriting…');
      try { const r = await api('POST', '/api/ai/read', { image: pic }); if (r.text || r.unclear.length) { d.read = r.text; d.confirmed = true; touch(); if (!here()) return; draw(); $('[data-out]', open()).innerHTML = `<div class="note small"><b>Is this what you wrote?</b> Correct the recognised text above if needed${r.unclear.length ? ` (unsure: ${esc(r.unclear.join(', '))})` : ''}, then press Check again.</div>`; return; } } catch (er) { if (here()) here().innerHTML = `<div class="note bad small">${esc(er.message)}</div>`; if (!items.length) return; }
    }
    const all = [...items, ...(d.read && d.read.trim() ? [{ n: 'hand', answer: d.read.trim() }] : [])], r = judge(all, { key: d.key ? parseKey(d.key) : null, guide: g });
    if (!r.left.length) { await store(e, all, { items: r.items }, r.by, !!pic); return; }
    if (ai) {
      if (here()) here().innerHTML = loading('Checking your answer…');
      try {
        const x = await api('POST', '/api/ai/grade', { instruction: e.title, context: contextOf(e), items: r.left.map((q) => ({ n: q.n, answer: q.around ? `${q.answer}   (in: ${q.around})` : q.answer })), official: d.key || '' }); x.items.forEach((q) => { const o = all.find((y) => y.n === q.n); if (o) q.given = o.answer; });
        await store(e, all, { ...x, items: all.map((q) => r.items.find((y) => y.n === q.n) || x.items.find((y) => y.n === q.n)).filter(Boolean) }, r.by === 'ai' || x.basis !== 'official' ? 'ai' : 'official+ai', !!pic); return;
      } catch (er) { if (!r.items.length) { if (here()) here().innerHTML = `<div class="note bad small">${esc(er.message)} Your answers are saved.</div>`; return; } }
    }
    if (r.items.length) { // judged as far as possible; the rest is for the learner to compare
      const rest = r.left.map((q) => ({ n: q.n, given: q.answer, verdict: 'unclear', corrected: '', errors: [], explanation_en: 'This one could not be checked by itself. Compare it with the solution.', explanation_bn: 'এটি নিজে নিজে যাচাই করা যায়নি। সমাধানের সাথে মিলিয়ে দেখুন।' }));
      await store(e, all, { items: all.map((q) => r.items.find((y) => y.n === q.n) || rest.find((y) => y.n === q.n)) }, r.by, !!pic); return;
    }
    if (here()) self(e, all.length ? all : [{ n: 'hand', answer: '(handwritten on the page)' }], here(), !!pic);
  }
  function self(e, items, out, hasDrawing) {
    const k = data(e.id).key, g = guideOf(e), ex = g?.open && g.items.find((x) => x.a);
    out.innerHTML = `<div class="note small"><b>${tx('Check it yourself.', 'নিজে যাচাই করুন।')}</b> ${k ? `Your solution for ${esc(label(e))} has no numbers that match these answers, so compare them here:<pre lang="de">${esc(k)}</pre>` : ex ? `${tx('Many answers are right here. This is one example:', 'এখানে অনেক উত্তরই ঠিক। একটি নমুনা:')}<pre lang="de">${esc(ex.a)}</pre>` : `There is no solution for ${esc(label(e))} yet, so nothing is judged automatically. <button class="link" data-sol>Add the official solution</button>`}</div>
      ${items.map((x, i) => `<div class="selfr" data-i="${i}"><span class="n">${esc(NAME[x.n] ? '✎' : x.n)}</span><span class="grow" lang="de">${esc(x.answer)}</span><label><input type="radio" name="s${i}" value="correct"> right</label><label><input type="radio" name="s${i}" value="wrong"> wrong</label><input class="fixed hidden" type="text" lang="de" placeholder="correct answer"></div>`).join('')}<button class="btn small primary" data-self>Save</button>`;
    $$('.selfr', out).forEach((r) => r.addEventListener('change', () => { $('.fixed', r).classList.toggle('hidden', $('input:checked', r)?.value !== 'wrong'); }));
    $('[data-self]', out).onclick = async () => {
      const rows = $$('.selfr', out).map((r, i) => ({ v: $('input:checked', r)?.value, fixed: $('.fixed', r).value.trim(), x: items[i] }));
      if (rows.some((r) => !r.v)) { toast('Mark each answer as right or wrong first.'); return; }
      await store(e, items, { items: rows.map((r) => ({ n: r.x.n, given: r.x.answer, verdict: r.v, corrected: r.v === 'wrong' ? r.fixed : r.x.answer, errors: [], explanation_en: r.v === 'wrong' ? 'You marked this as wrong.' : 'You marked this as right.', explanation_bn: r.v === 'wrong' ? 'আপনি এটিকে ভুল চিহ্নিত করেছেন।' : 'আপনি এটিকে ঠিক চিহ্নিত করেছেন।' })) }, 'self', hasDrawing);
    };
  }
  async function store(e, items, result, basis, hasDrawing) {
    const id = uid(), sub = { id, book: R.book, page: R.page, exercise: e.id, items, result, basis, hasDrawing }, src = R.book === 'kb' ? 'kursbuch' : 'uebungsbuch', name = label(e), chapter = chapterOfPage(R.book, R.page), context = contextOf(e), here = () => R.book === sub.book && R.page === sub.page && R.open === e.id && R.tab === 'ex' && open();
    try {
      await api('POST', '/api/submissions', sub); if (R.book === sub.book && R.page === sub.page) R.subs.push({ ...sub, at: new Date().toISOString() });
      const bad = result.items.filter((x) => ['wrong', 'partly'].includes(x.verdict)), q = guideOf(e);
      for (const x of bad) await api('POST', '/api/mistakes', { ref: `${sub.book}:${sub.page}:${e.id}:${id}:${x.n}`, group: `${sub.book}:${sub.page}:${e.id}:${x.n}`, source: src, book: sub.book, page: sub.page, exercise: name, chapter, kind: e.kind, question: e.title, cue: (items.find((y) => y.n === x.n) || {}).around || q?.items.find((y) => y.n === x.n)?.q || context.slice(0, 600), given: x.given, correct: x.corrected, explanation: x.explanation_en, explanationBn: x.explanation_bn, basis, topic: result.topic || '', errorTypes: (x.errors || []).map((y) => y.type) });
      checked.set(`${sub.book}:${sub.page}:${e.id}`, { result, basis }); if (!here()) return;
      data(e.id).confirmed = false; touch(); draw(); $('.xsum')?.scrollIntoView({ block: 'nearest' });
      if (!bad.length && result.items.every((x) => x.verdict === 'correct')) xpPop('Richtig!', $('#pbody'));
    } catch (er) { if (here()) $('[data-out]', open()).innerHTML = `<div class="note bad small">Not saved: ${esc(er.message)}. Your answers are still here, please try again.</div>`; }
  }

  // ---------------------------------------------------------------- official answer key (from the learner's own Klett download)
  async function solution(e) {
    const out = $('[data-out]', open()), d = data(e.id), no = label(e);
    if (d.key) { out.innerHTML = `<div class="note good small"><b>Official solution (your key)</b><pre lang="de">${esc(d.key)}</pre><button class="link" data-edit>Change</button></div>`; $('[data-edit]', out).onclick = () => { const k = d.key; d.key = ''; solution(e).then(() => { $('[data-key]', out).value = k; }); }; return; }
    const lib = await idb.get('misc', `key:${R.book}`).catch(() => null), found = lib && findKey(lib.text, chapterOfPage(R.book, R.page), no);
    out.innerHTML = `<div class="note small"><b>Official solution for ${esc(no)}</b><p>Klett offers the solutions as a PDF to registered users: <a href="https://www.klett-sprachen.de/netzwerk-neu/medienA1" target="_blank" rel="noopener">Klett download page</a>. ${lib ? '' : 'Add that PDF once and this site finds the right place for every exercise.'}</p>
      ${found ? `<p>Found in your solutions PDF. Is this exercise ${esc(no)}?</p>` : lib ? '<p>This exercise was not found in your solutions PDF. You can type or paste the solution.</p>' : ''}
      <textarea data-key rows="4" lang="de" placeholder="1 heißen  2 wohnen  3 …">${esc(found || '')}</textarea>
      <div class="row"><button class="btn small primary" data-use>${found ? 'Yes, use it' : 'Save solution'}</button><label class="btn small soft">Add solutions PDF<input type="file" accept="application/pdf" data-pdf hidden></label></div></div>`;
    out.scrollIntoView({ block: 'nearest' });
    $('[data-use]', out).onclick = () => { const v = $('[data-key]', out).value.trim(); if (!v) return; d.key = v; touch(); out.innerHTML = '<div class="note good small">Saved. “Check” now uses this official solution.</div>'; };
    $('[data-pdf]', out).onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; out.innerHTML = loading('Reading the solutions PDF…'); try { const text = await pdfText(f); if (text.replace(/\s/g, '').length < 200) throw new Error('it contains no readable text'); await idb.put('misc', `key:${R.book}`, { name: f.name, text }); solution(e); } catch (er) { out.innerHTML = `<div class="note bad small">The solutions could not be read: ${esc(er.message)}.</div>`; } };
  }
  return { draw, find, label, state };
}

export function findKey(text, chapter, exId) {
  const t = `\n${text}`, start = [...t.matchAll(/\n\s*(?:Kapitel|Lektion)\s+(\d{1,2})\b[^\n]*/g)], i = start.findIndex((m) => Number(m[1]) === chapter), j = i < 0 ? -1 : start.findIndex((m, k) => k > i && Number(m[1]) !== chapter);
  const part = i < 0 ? '' : t.slice(start[i].index, j < 0 ? undefined : start[j].index), [, num, let_] = exId.match(/^(\d+)([a-h]?)$/) || [];
  if (!part || !num) return '';
  const head = new RegExp(`\\n\\s*${num}\\s?${let_ || ''}(?=[\\s:.)])`), m = part.match(head);
  let from = m ? m.index + m[0].length : -1;
  if (from < 0 && let_) { const n = part.match(new RegExp(`\\n\\s*${num}\\s?a(?=[\\s:.)])`)); if (n) { const rest = part.slice(n.index + n[0].length), q = rest.match(new RegExp(`\\n\\s*${let_}(?=[\\s:.)])`)); if (q) from = n.index + n[0].length + q.index + q[0].length; } }
  if (from < 0) return '';
  const rest = part.slice(from), end = rest.search(/\n\s*(?:\d{1,2}\s?[a-h]|[b-h](?=\s)|Kapitel)\b/);
  return rest.slice(0, end < 0 ? 600 : Math.min(end, 900)).replace(/\s+/g, ' ').trim();
}
