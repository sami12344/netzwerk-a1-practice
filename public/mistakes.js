// The permanent mistake log: every wrong answer ever given, grouped, filterable and ready to practise. Nothing here deletes itself.
import { app, $, $$, esc, icon, api, toast, view, loading, fmtDate, textIn, xpPop, typing, practiceTabs, whyHtml } from './app.js';
import { whyWrong } from './engine.js';
import { compareAnswer } from './grade.js';

const SRC = { quiz: 'Vocabulary test', kursbuch: 'Kursbuch', uebungsbuch: 'Übungsbuch', listening: 'Listening' };
const KIND = { article: 'Article (der/die/das)', german: 'German word', meaning: 'Meaning', dictation: 'Dictation', listening: 'Listening', gap: 'Fill in', choice: 'Tick', 'listen-choice': 'Listen and tick', match: 'Match', order: 'Order', write: 'Writing', open: 'Exercise', read: 'Reading', speak: 'Speaking', listen: 'Listening' };
/** Test answers only store "the answer is …"; the reason comes from the vocabulary. */
const reason = (l, kind) => { const own = l.explanation && !/^Not quite\. The answer is/.test(l.explanation); if (own || !l.entryId) return l.explanation ? `${esc(l.explanation)}${l.explanationBn ? `<br><span lang="bn">${esc(l.explanationBn)}</span>` : ''}` : ''; return whyHtml(whyWrong(app.byId.get(l.entryId), l.given, app.vocab, kind)).trim(); };
const F = { source: '', chapter: '', kind: '', status: 'open', from: '', q: '' };
let data = null;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const state = (g) => (g.status === 'understood' ? ['good', 'check', 'understood'] : g.reviews.length && g.reviews.at(-1).correct ? ['warn', 'loop', 'getting there'] : ['bad', 'x', 'open']);
const streak = (g) => { let n = 0; for (let i = g.reviews.length - 1; i >= 0 && g.reviews[i].correct; i--) n++; return n; };
const filtered = () => data.groups.filter((g) => (!F.source || g.source === F.source) && (!F.chapter || g.chapter === Number(F.chapter)) && (!F.kind || g.kind === F.kind) && (!F.status || (F.status === 'open' ? g.status !== 'understood' : F.status === 'understood' ? g.status === 'understood' : F.status === 'repeat' ? g.attempts.length > 1 : true))
  && (!F.from || g.attempts.some((a) => a.at >= new Date(`${F.from}T00:00:00`).toISOString())) && (!F.q || JSON.stringify([g.latest.word, g.latest.question, g.latest.cue, g.latest.cueEn, g.attempts]).toLowerCase().includes(F.q.toLowerCase())));

export async function renderMistakes(params) {
  view.innerHTML = loading('Loading your mistakes…');
  data = await api('GET', '/api/mistakes');
  if (params.get('practise')) { practise(params.get('practise') === 'all' ? data.groups : data.groups.filter((g) => g.status !== 'understood')); return; }
  if (!data.open) F.status = '';
  draw();
}
function draw() {
  const kinds = [...new Set(data.groups.map((g) => g.kind))], chs = [...new Set(data.groups.map((g) => g.chapter).filter(Boolean))].sort((a, b) => a - b), list = filtered();
  const sel = (k, label, opts) => `<label class="fl"><span class="small muted">${label}</span><select data-f="${k}"><option value="">All</option>${opts.map(([v, t]) => `<option value="${v}" ${String(F[k]) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  view.innerHTML = `${practiceTabs('mistakes')}<div class="section-head" style="margin-top:0"><div><h1>Mistakes</h1><p class="muted" style="margin:6px 0 0">${data.total ? `${data.total} wrong answers since ${fmtDate(data.since).split(',').slice(0, 2).join(',')}, in ${data.groups.length} groups. Nothing disappears by itself.` : 'Wrong answers from tests, books and listening are collected here and stay.'}</p></div>
      ${data.groups.length ? `<div class="row"><button class="btn primary" id="popen" ${data.open ? '' : 'disabled'}>Practise open (${data.open})</button><button class="btn soft" id="pall">Practise these ${list.length}</button></div>` : ''}</div>
    ${data.groups.length ? `<div class="filters card">${sel('status', 'Status', [['open', 'Still open'], ['understood', 'Understood'], ['repeat', 'Made more than once']])}${sel('source', 'Where', Object.entries(SRC).filter(([k]) => data.groups.some((g) => g.source === k)))}${sel('chapter', 'Chapter', chs.map((c) => [c, `Kapitel ${c}`]))}${sel('kind', 'Type', kinds.map((k) => [k, KIND[k] || k]))}<label class="fl"><span class="small muted">Since</span><input type="date" data-f="from" value="${F.from}"></label><label class="fl grow"><span class="small muted">Search</span><input type="search" data-f="q" value="${esc(F.q)}" placeholder="word or answer"></label></div>` : ''}
    <div id="mlist" class="mlist">${listHtml(list)}</div>`;
  $$('[data-f]').forEach((el) => { el.addEventListener(el.type === 'search' ? 'input' : 'change', () => { F[el.dataset.f] = el.value; if (el.type === 'search') { const l = filtered(); $('#mlist').innerHTML = listHtml(l); $('#pall').textContent = `Practise these ${l.length}`; wire(); } else draw(); }); });
  const a = $('#popen'), b = $('#pall'); if (a) a.onclick = () => practise(data.groups.filter((g) => g.status !== 'understood')); if (b) b.onclick = () => practise(filtered());
  wire();
}
function where(g) { const l = g.latest; return l.book ? `<a href="#/${l.book === 'kb' ? 'kursbuch' : 'uebungsbuch'}?p=${l.page}&ex=${encodeURIComponent(l.exercise)}">${SRC[g.source]} p. ${l.page}, ${esc(l.exercise)}</a>` : l.entryId ? `<a href="#/learn?from=${l.entryId}&to=${l.entryId}">#${String(l.entryId).padStart(4, '0')} ${esc(l.word)}</a> · test ${l.test ? `${l.test.from}–${l.test.to}` : ''}` : SRC[g.source]; }
function listHtml(list) {
  if (!data.groups.length) return `<div class="card empty">${icon('check', 28)}<p>No mistakes recorded yet. Take a <a href="#/test">test</a> and whatever goes wrong lands here.</p></div>`;
  if (!list.length) return '<div class="card empty">Nothing matches these filters.</div>';
  return list.slice(0, 200).map((g) => { const l = g.latest, [c, ic, t] = state(g), why = reason(l, g.kind); return `<article class="mk card" data-g="${esc(g.key)}">
    <div class="row"><span class="pill ${c}">${icon(ic, 12)} ${t}</span><span class="pill">${esc(KIND[g.kind] || g.kind)}</span>${g.chapter ? `<span class="small muted">Kapitel ${g.chapter}</span>` : ''}${g.attempts.length > 1 ? `<span class="pill warn">${g.attempts.length}× wrong</span>` : ''}<span class="grow"></span><span class="small muted">${fmtDate(l.at)}</span></div>
    <div class="mq">${esc(l.question)} ${l.cue ? `<b>${esc(l.cue)}</b>` : ''}${l.cueEn && l.cueEn !== l.cue ? ` <span class="muted">(${esc(l.cueEn)})</span>` : ''}</div>
    <dl class="fields"><div class="f"><dt>You said</dt><dd class="given" lang="de">${esc(l.given || '–')}</dd></div><div class="f"><dt>Right</dt><dd><b lang="de">${esc(l.correct || 'no solution saved')}</b>${l.basis === 'ai' ? ' <span class="pill warn">AI-suggested</span>' : ''}</dd></div>${why ? `<div class="f"><dt>Why</dt><dd>${why}</dd></div>` : ''}${l.topic || (l.errorTypes || []).length ? `<div class="f"><dt>Topic</dt><dd>${esc([l.topic, ...(l.errorTypes || [])].filter(Boolean).join(', '))}</dd></div>` : ''}</dl>
    <div class="row small"><span class="muted">${where(g)}</span><span class="grow"></span><button class="btn small soft" data-one>Practise</button><button class="btn small ${g.status === 'understood' ? 'ghost' : 'soft'}" data-st>${g.status === 'understood' ? 'Open again' : `${icon('check', 14)} I understand it now`}</button></div>
    ${g.attempts.length > 1 || g.reviews.length ? `<details class="custom"><summary>History (${g.attempts.length + g.reviews.length})</summary><ul class="hl small">${[...g.attempts.map((x) => ({ at: x.at, t: `answered “${esc(x.given || '–')}”`, ok: false })), ...g.reviews.map((x) => ({ at: x.at, t: `practised: “${esc(x.answer)}”`, ok: x.correct }))].sort((x, y) => (x.at < y.at ? 1 : -1)).map((x) => `<li>${icon(x.ok ? 'check' : 'x', 12)} ${x.ok ? 'right' : 'wrong'}, ${fmtDate(x.at)}: ${x.t}</li>`).join('')}</ul></details>` : ''}</article>`; }).join('') + (list.length > 200 ? `<p class="muted small">Showing the newest 200 of ${list.length}. Use the filters to narrow the list.</p>` : '');
}
function wire() {
  $$('.mk').forEach((el) => {
    const g = data.groups.find((x) => x.key === el.dataset.g);
    $('[data-st]', el).onclick = async () => { const s = g.status === 'understood' ? 'open' : 'understood'; try { await api('PUT', '/api/mistakes/status', { group: g.key, status: s }); data.open += s === 'open' ? 1 : -1; g.status = s; draw(); toast(s === 'understood' ? `${icon('check', 15)} Marked as understood. Its history stays.` : 'Open again.'); } catch (e) { toast(esc(e.message)); } };
    $('[data-one]', el).onclick = () => practise([g]);
  });
}

/** Asks the original questions again. Every answer is added to the history of its mistake. */
function practise(list) {
  if (!list.length) { toast('Nothing to practise here.'); draw(); return; }
  const qs = list.length > 1 ? [...list].sort((a, b) => a.reviews.length - b.reviews.length || (a.latest.at < b.latest.at ? 1 : -1)).slice(0, 30) : list; let i = 0, right = 0;
  const next = () => {
    if (i >= qs.length) { end(); return; }
    const g = qs[i], l = g.latest, q = l.q, quiz = g.source === 'quiz'; let done = false;
    view.innerHTML = `<div class="test-top"><button class="chip-btn icon-only" id="quit" aria-label="Back to the mistake log">${icon('x', 18)}</button><div class="progress"><i style="width:${(100 * i) / qs.length}%"></i></div><span class="small muted">${i + 1}/${qs.length}</span></div>
      <div class="qcard"><div class="qmeta"><span>${esc(KIND[g.kind] || g.kind)}${g.chapter ? ` · Kapitel ${g.chapter}` : ''}</span><span>${g.attempts.length}× wrong so far</span></div>
      <div class="prompt">${esc(l.question)}</div>${quiz ? `${q.cueDe ? `<div class="cue" lang="de">${esc(q.cueDe)}</div>` : ''}${q.cueNative || q.cueBn ? `<div class="cue native">${textIn(q.lang || 'bn', q.cueNative || q.cueBn)}</div>${q.cueEn && q.lang !== 'en' ? `<div class="cue-sub">English: ${esc(q.cueEn)}</div>` : ''}` : ''}` : g.source === 'listening' ? `<div class="hear"><button class="listen big" data-say="${esc(l.cue)}" aria-label="Play">${icon('vol', 28)}</button></div>` : `<div class="cue-sub" lang="de">${esc(l.cue)}</div>`}
      ${quiz && q.format === 'mc' ? `<div class="options">${q.options.map((o, k) => `<button class="opt" data-o="${k}"><span class="key">${k + 1}</span><span>${esc(o)}</span></button>`).join('')}</div>` : `<div class="row" style="margin-top:18px"><input type="text" id="ans" class="grow answer-input" ${q && q.kind === 'type-meaning' ? '' : 'lang="de"'} autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer"><button class="btn primary" id="go">Check</button></div>`}<div id="fb"></div></div>`;
    $('#quit').onclick = async () => { data = await api('GET', '/api/mistakes'); draw(); };
    const submit = async (answer) => {
      if (done) return; done = true;
      let ok, fb = '';
      if (!quiz) { const c = compareAnswer(answer, l.correct); ok = c.correct; fb = `${c.en} <span lang="bn">${c.bn}</span>`; }
      try { const r = await api('POST', '/api/mistakes/review', { id: uid(), group: g.key, answer, correct: ok }); if (quiz) { ok = r.correct; fb = ok ? '' : esc(r.feedback); } g.reviews.push({ at: new Date().toISOString(), answer: String(answer), correct: ok }); } catch (e) { done = false; toast(esc(e.message)); return; }
      if (ok) { right++; xpPop('Richtig!'); }
      if (quiz && q.format === 'mc') $$('[data-o]').forEach((b) => { const k = Number(b.dataset.o); if (k === q.correctIndex) b.classList.add('right'); else if (k === Number(answer)) b.classList.add('wrongpick'); });
      const s = streak(g);
      $('#fb').innerHTML = `<div class="note ${ok ? 'good' : 'bad'}"><b>${ok ? 'Richtig!' : 'Not yet.'}</b> ${fb}${ok ? '' : ` <div>${icon('right', 13)} <b lang="de">${esc(l.correct)}</b></div>`}${ok && s >= 2 ? `<div class="small">Right ${s} times in a row.</div>` : ''}</div><div class="row">${ok ? '<button class="btn soft" id="und">I understand it now</button>' : ''}<button class="btn primary" id="nx">${i + 1 < qs.length ? 'Next' : 'Finish'} ${icon('right', 16)}</button></div>`;
      $('#nx').onclick = () => { i++; next(); }; $('#nx').focus();
      const u = $('#und'); if (u) u.onclick = async () => { await api('PUT', '/api/mistakes/status', { group: g.key, status: 'understood' }).catch((e) => toast(esc(e.message))); g.status = 'understood'; u.outerHTML = `<span class="pill good">${icon('check', 12)} understood</span>`; };
    };
    $$('[data-o]').forEach((b) => { b.onclick = () => submit(Number(b.dataset.o)); });
    const a = $('#ans'); if (a) { a.focus(); $('#go').onclick = () => a.value.trim() && submit(a.value.trim()); a.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); if (a.value.trim()) submit(a.value.trim()); } }; }
    app.keys = (ev) => { const k = '1234'.indexOf(ev.key); if (k >= 0 && !typing(ev)) $(`[data-o="${k}"]`)?.click(); };
  };
  const end = async () => {
    data = await api('GET', '/api/mistakes');
    view.innerHTML = `<div class="card result-hero"><div class="ring big-ring" style="--p:${Math.round((100 * right) / qs.length)}"><div><b>${right}/${qs.length}</b><small>right now</small></div></div><div><div class="eyebrow">Mistake practice</div><div class="verdict">${right === qs.length ? 'Alles richtig!' : 'Gut geübt!'}</div><p class="muted">${data.open} mistake${data.open === 1 ? '' : 's'} still open. Every answer is in the history.</p><div class="row"><button class="btn primary" id="back">To the mistake log</button>${data.open ? '<button class="btn soft" id="more">Practise more</button>' : ''}<button class="btn ghost" id="tk">Tick off today’s revision task</button></div></div></div>`;
    $('#back').onclick = draw; const m = $('#more'); if (m) m.onclick = () => practise(data.groups.filter((g) => g.status !== 'understood'));
    $('#tk').onclick = async () => { const { tickRevision } = await import('./plan.js'); await tickRevision(); };
  };
  next();
}
