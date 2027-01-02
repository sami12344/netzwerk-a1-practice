// The Grammar section: all of A1 in 34 short lessons from zero, a mind map, everything on one page, and mixed tests.
import { app, $, $$, view, esc, icon, api, calm, lang, toast } from './app.js';
import { STAGES, AREAS, LESSONS, LESSON, TAG, noOf } from './grammar-course.js';
import { BOOKS } from './layout.js';
import { gText } from './explain.js';

// the look of this section comes with it, before anything is drawn
await new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/grammar.css'; l.onload = l.onerror = ok; document.head.append(l); });

const PASS = 75, MIX = 10;
const score = (id) => app.prefs.gram?.[id], done = (id) => (score(id) ?? 0) >= PASS, bn = () => lang() === 'bn';
const nextOne = () => LESSONS.find((l) => !done(l.id)) || null, count = (l = LESSONS) => l.filter((x) => done(x.id)).length;
/** Results are kept in the account, so the path is the same on every device. */
async function keep(id, pct) {
  app.prefs = { ...app.prefs, gram: { ...app.prefs.gram, [id]: pct } };
  try { await api('PUT', '/api/prefs', { gram: { [id]: pct } }); } catch { toast('Your result could not be saved. Check your connection and take the test again.', 5000); }
}
const plain = (s) => s.replace(/\*/g, '');
/** A German sentence whose words can be tapped, with the *marked* part in colour. */
function tapLine(s) {
  let on = false, k = -1;
  return `<span class="tap" lang="de" data-from="Grammar" data-tap="${esc(plain(s))}">${s.split(/\s+/).map((t) => {
    const parts = t.split('*'), h = parts.map((p, i) => { if (i) on = !on; return p ? (on ? `<b class="gm">${esc(p)}</b>` : esc(p)) : ''; }).join('');
    return `<button type="button" data-k="${++k}">${h}</button>`; }).join(' ')}</span>`;
}
const say = (t, label = 'Listen') => `<button class="listen small" data-say="${esc(plain(t))}" aria-label="${label}">${icon('vol')}</button>`;
const KIND = { v: 'verb', e: 'end' };
const pattern = (l) => (l.pat ? `<div class="gx-pat">${l.pat.map((row) => `<div class="gx-row" lang="de">${row.map(([t, k]) => `<span class="k-${k || 'x'}">${esc(t)}${KIND[k] ? `<small lang="en">${k === 'v' ? 'verb' : 'at the end'}</small>` : ''}</span>`).join('')}</div>`).join('')}</div>` : '');
const table = (l) => (l.table ? `<div class="gx-tw"><table class="gx-t"><thead><tr>${l.table[0].map((c) => `<th scope="col">${gText(c)}</th>`).join('')}</tr></thead><tbody>${l.table.slice(1).map((r) => `<tr>${r.map((c, i) => (i ? `<td>${gText(c)}</td>` : `<th scope="row">${gText(c).replace(/Nominative|Accusative/g, (x) => `${x.slice(0, 4)}&shy;${x.slice(4)}`)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>` : '');
const tabs = (on) => `<div class="seg gx-seg" role="tablist" aria-label="Ways to see the grammar">${[['', 'Step by step'], ['map', 'Mind map'], ['all', 'On one page']].map(([v, t]) => `<a role="tab" href="#/grammar${v ? `?v=${v}` : ''}" aria-selected="${v === on}" class="${v === on ? 'on' : ''}">${t}</a>`).join('')}</div>`;
const badge = (l) => `<span class="gx-n ${done(l.id) ? 'ok' : ''}">${done(l.id) ? icon('check', 17) : noOf(l.id)}</span>`;
const head = (on) => {
  const n = count(), nx = nextOne(), all = LESSONS.length;
  return `<div class="gx-head"><div><h1>Grammar</h1><p>All the grammar of A1, from your very first sentence to the past tense. ${all} short lessons, in the order you need them.</p></div>
    <div class="gx-go">${nx ? `<a class="btn primary" href="#/grammar?l=${nx.id}">${n ? 'Next' : 'Start'}: <span lang="de">${esc(nx.de)}</span></a>` : ''}<a class="btn ${nx ? 'soft' : 'primary'}" href="#/grammar?v=mix">Mixed test</a></div>
    <div class="gx-prog"><div class="bar" role="img" aria-label="${n} of ${all} lessons done"><i style="width:${(100 * n) / all}%"></i></div><span>${n} of ${all} lessons done</span></div></div>${tabs(on)}`;
};

// ================================================================== step by step
function renderPath() {
  const nx = nextOne();
  view.innerHTML = `${head('')}
    <details class="gx-how" ${count() ? '' : 'open'}><summary>How to learn with this</summary><ol>
      <li><b>One lesson at a time.</b> Read the idea, look at the coloured pattern, say the examples aloud.</li>
      <li><b>Test yourself at once.</b> A lesson counts as done with three of four right. You can repeat it as often as you like.</li>
      <li><b>Meet it again in your book.</b> In the Kursbuch and the Übungsbuch, tap a word or open <i>Grammar</i> in the panel: it shows the same lessons in the sentences of that page.</li>
      <li><b>Mix.</b> Take the mixed test every few days. Old and new questions together are harder, and that is what makes them stay.</li></ol></details>
    ${STAGES.map((s) => { const ls = LESSONS.filter((l) => l.n === s.n), n = count(ls); return `<section class="gx-stage"><header><span class="gx-sn" aria-hidden="true">${s.n}</span><div><h2 lang="de">${esc(s.de)}</h2><p>${esc(s.can)}${bn() ? ` <span lang="bn">${esc(s.bn)}</span>` : ''}</p></div><span class="gx-c">${n}/${ls.length}</span></header>
      <ol class="gx-list">${ls.map((l) => `<li><a href="#/grammar?l=${l.id}" class="${nx?.id === l.id ? 'now' : ''}">${badge(l)}<span class="gx-tt"><b lang="de">${esc(l.de)}</b><small>${esc(l.en)}</small></span>${score(l.id) != null && !done(l.id) ? `<span class="gx-p">${score(l.id)} %</span>` : nx?.id === l.id ? '<span class="gx-p now">next</span>' : ''}</a></li>`).join('')}</ol></section>`; }).join('')}
    <section class="gx-exam"><h2>For a very good result in the Goethe exam</h2>
      <p>The exam has four parts with 25 points each. 60 points are a pass, 90 or more are <b lang="de">sehr gut</b>. These lessons carry most of the points:</p>
      <dl>${[['Hören', 'Times, dates and prices, and who does what', ['zeit', 'datum', 'akkpron', 'nicht']], ['Lesen', 'Short messages, small ads and signs', ['trennbar', 'modal', 'datprep', 'komposita']], ['Schreiben', 'A form, and a short message with correct verbs', ['verb2', 'imperativ', 'possessiv', 'konnektor', 'wortstellung']], ['Sprechen', 'Introduce yourself, ask questions, make requests', ['praesens', 'wfrage', 'janein', 'imperativ', 'modal']]].map(([p, t, ids]) => `<div><dt lang="de">${p}</dt><dd>${t}<span class="gx-tags">${ids.map((i) => `<a href="#/grammar?l=${i}" lang="de">${esc(TAG[i])}</a>`).join('')}</span></dd></div>`).join('')}</dl>
      <p class="small"><a href="/guide/goethe-a1-exam/">How the exam works, part by part</a></p></section>`;
}

// ================================================================== one lesson
function renderLesson(l) {
  const i = LESSONS.indexOf(l), s = STAGES[l.n - 1], prev = LESSONS[i - 1], next = LESSONS[i + 1], where = l.ch.map((c) => ['kb', 'ub'].map((b) => { const p = BOOKS[b].parts.find((x) => x[0] === c); return p ? `<a class="abadge s-${b}" href="#/${b === 'kb' ? 'kursbuch' : 'uebungsbuch'}?p=${p[1]}">${BOOKS[b].name}, Kapitel ${c}</a>` : ''; }).join('')).join('');
  view.innerHTML = `<article class="gx-l"><p class="gx-crumb"><a href="#/grammar">Grammar</a> <span aria-hidden="true">/</span> Step ${s.n}: <span lang="de">${esc(s.de)}</span></p>
    <header><span class="gx-n big ${done(l.id) ? 'ok' : ''}">${i + 1}</span><div><h1 lang="de">${esc(l.de)}</h1><p>${esc(l.en)}</p></div></header>
    <section><h2>The idea</h2><p class="gx-idea">${gText(l.idea)}</p>${bn() ? `<p class="gx-idea" lang="bn">${gText(l.bn)}</p>` : ''}${pattern(l)}${table(l)}</section>
    <section><div class="gx-h"><h2>Examples</h2><button class="btn small ghost" id="gxhide" aria-pressed="false">${icon('eyeoff', 16)} <span>Hide the meanings</span></button></div><p class="muted small gx-tip">Say each one aloud, then listen. Tap a word to see what it means.</p>
      <ul class="gx-ex">${l.ex.map(([de, en, b]) => `<li>${say(de)}<div><p>${tapLine(de)}</p><p class="gx-m">${bn() ? `<span lang="bn">${esc(b)}</span> <small>${esc(en)}</small>` : esc(en)}</p></div></li>`).join('')}</ul></section>
    <section class="gx-notes"><div><h3>Remember it</h3><p>${gText(l.trick)}</p></div><div><h3>Typical mistake</h3><p class="gx-bad" lang="de"><span class="sr">Wrong:</span> ${esc(l.trap[0])}</p><p class="gx-good" lang="de"><span class="sr">Right:</span> ${esc(l.trap[1])}</p><p>${gText(l.trap[2])}</p></div>${l.exam ? `<div><h3>In the exam</h3><p>${gText(l.exam)}</p></div>` : ''}</section>
    <section class="gx-test"><h2>Test yourself</h2><div id="gxquiz"></div></section>
    <p class="gx-where"><b>In your books:</b> ${where}</p>
    <nav class="gx-pn" aria-label="Lessons">${prev ? `<a href="#/grammar?l=${prev.id}">${icon('left', 17)} <span><small>Before</small><span lang="de">${esc(prev.de)}</span></span></a>` : '<span></span>'}${next ? `<a href="#/grammar?l=${next.id}" class="r"><span><small>Next</small><span lang="de">${esc(next.de)}</span></span> ${icon('right', 17)}</a>` : ''}</nav></article>`;
  const h = $('#gxhide'); h.onclick = () => { const on = h.getAttribute('aria-pressed') !== 'true'; h.setAttribute('aria-pressed', on); $('.gx-ex').classList.toggle('hide', on); $('span', h).textContent = on ? 'Show the meanings' : 'Hide the meanings'; };
  $('.gx-ex').addEventListener('click', (ev) => { const m = ev.target.closest('.hide .gx-m'); if (m) m.classList.toggle('see'); });
  quiz($('#gxquiz'), () => mix(l.quiz.map((q) => ({ l, q }))), {
    end: async (right, n) => { const pct = Math.round((100 * right) / n); await keep(l.id, pct); $('.gx-l .gx-n.big').classList.toggle('ok', pct >= PASS);
      return pct >= PASS ? { text: 'This lesson is done.', go: next ? [`#/grammar?l=${next.id}`, `Next: ${next.de}`] : ['#/grammar?v=mix', 'Mixed test'] } : { text: 'Read the pattern once more, then try again. Three right answers finish the lesson.' }; },
  });
}
const mix = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

// ================================================================== questions, one at a time
/** make(): the questions of a round, [{ l: lesson, q: [sentence, right, wrong answers, why] }]. end(right, all, missed) says what comes next. */
function quiz(box, make, { end, link = false }) {
  let list, i, right, missed, used;
  const full = (q, a) => (/___/.test(q[0]) ? q[0].replace(/___/, a) : a);
  const start = () => { list = make(); i = 0; right = 0; missed = []; draw(); };
  function draw() {
    const { q } = list[i], opts = mix([q[1], ...q[2]]); used = false;
    box.innerHTML = `<div class="gx-q"><p class="gx-qn">${i + 1} of ${list.length}</p><p class="gx-qs" lang="de">${esc(q[0]).replace(/___/, '<span class="gx-gap" aria-label="gap"></span>')}</p>
      <div class="gx-o" role="group" aria-label="Answers">${opts.map((o, k) => `<button lang="de" data-o="${esc(o)}"><kbd aria-hidden="true">${k + 1}</kbd>${esc(o)}</button>`).join('')}</div><div class="gx-fb" role="status"></div></div>`;
    $$('[data-o]', box).forEach((b) => { b.onclick = () => answer(b); });
  }
  function answer(b) {
    if (used) return; used = true; const { q, l } = list[i], ok = b.dataset.o === q[1]; if (ok) right++; else missed.push(list[i]);
    $$('[data-o]', box).forEach((x) => { x.disabled = true; if (x.dataset.o === q[1]) x.classList.add('ok'); else if (x === b) x.classList.add('no'); });
    const g = $('.gx-gap', box); if (g) { g.textContent = q[1]; g.classList.add('full'); g.removeAttribute('aria-label'); }
    $('.gx-fb', box).innerHTML = `<p><b>${ok ? 'Right.' : 'Not yet.'}</b> ${gText(q[3])}${link && !ok ? ` <a href="#/grammar?l=${l.id}">See the lesson</a>` : ''}</p><div class="row">${say(full(q, q[1]), 'Listen to the sentence')}<button class="btn primary" data-go>${i + 1 < list.length ? 'Next question' : 'See the result'}</button></div>`;
    const go = $('[data-go]', box); go.onclick = step; go.focus({ preventScroll: true }); const r = go.getBoundingClientRect(), bar = $('#tabbar')?.offsetHeight || 0; if (r.bottom > innerHeight - bar - 8) go.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  }
  const step = () => { if (++i < list.length) draw(); else result(); };
  async function result() {
    const r = await end(right, list.length, missed);
    box.innerHTML = `<div class="gx-q"><p class="gx-big"><b>${right}</b> of ${list.length} right</p><p>${esc(r.text)}</p>${missed.length ? `<ul class="gx-miss">${missed.map(({ q, l }) => `<li><span lang="de">${esc(full(q, q[1]))}</span>${link ? ` <a href="#/grammar?l=${l.id}" lang="de">${esc(TAG[l.id])}</a>` : ''}</li>`).join('')}</ul>` : ''}<div class="row">${r.go ? `<a class="btn primary" href="${r.go[0]}">${esc(r.go[1])}</a>` : ''}<button class="btn ${r.go ? 'soft' : 'primary'}" data-again>${link ? 'New questions' : 'Try again'}</button></div></div>`;
    $('[data-again]', box).onclick = start;
  }
  app.keys = (ev) => { if (!box.isConnected || used || !/^[1-4]$/.test(ev.key) || ev.target.closest?.('input, textarea, select')) return; const b = $$('[data-o]', box)[Number(ev.key) - 1]; if (b) { ev.preventDefault(); answer(b); } };
  start();
}
/** Ten questions from everything learned so far, the weak lessons more often. With nothing learned yet: the first step. */
function mixed() {
  const seen = LESSONS.filter((l) => score(l.id) != null), pool = seen.length >= 3 ? seen : LESSONS.filter((l) => l.n === 1), out = [], got = new Set();
  for (const l of mix(pool.flatMap((x) => (done(x.id) ? [x] : [x, x])))) { const q = mix(l.quiz).find((x) => !got.has(x)); if (q && out.length < MIX) { got.add(q); out.push({ l, q }); } }
  for (const x of mix(pool.flatMap((l) => l.quiz.map((q) => ({ l, q }))))) if (out.length < MIX && !got.has(x.q)) { got.add(x.q); out.push(x); }
  return mix(out);
}
function renderMix() {
  const seen = LESSONS.filter((l) => score(l.id) != null).length;
  view.innerHTML = `<article class="gx-l"><p class="gx-crumb"><a href="#/grammar">Grammar</a></p><header><div><h1>Mixed test</h1><p>${seen >= 3 ? `Ten questions from the ${seen} lessons you have tried, the difficult ones more often.` : 'Ten questions from the first step. After three lessons the test follows what you have learned.'}</p></div></header><section class="gx-test"><div id="gxquiz"></div></section></article>`;
  quiz($('#gxquiz'), mixed, { link: true, end: (r, n, missed) => ({ text: r === n ? 'Everything right. Come back in a few days.' : r >= n * 0.9 ? 'Very good. Look at the one you missed.' : 'Look at these again, then take new questions.', go: missed.length ? [`#/grammar?l=${missed[0].l.id}`, `Review: ${LESSON.get(missed[0].l.id).de}`] : ['#/grammar', 'Back to the lessons'] }) });
}

// ================================================================== the mind map
function renderMap() {
  const side = [['verb', 'nomen', 'klein'], ['satz', 'fall', 'prep']], area = (id) => { const [k, de, en] = AREAS.find((a) => a[0] === id), ls = LESSONS.filter((l) => l.area === k); return `<section class="mm-a a-${k}"><h2><span lang="de">${esc(de)}</span><small>${esc(en)}</small></h2><ul>${ls.map((l) => `<li><a href="#/grammar?l=${l.id}" title="${esc(l.en)}" class="${done(l.id) ? 'ok' : ''}"><span lang="de">${esc(TAG[l.id])}</span>${done(l.id) ? `${icon('check', 14)}<span class="sr">done</span>` : ''}</a></li>`).join('')}</ul></section>`; };
  view.innerHTML = `${head('map')}<div class="mm" id="mm"><svg class="mm-w" aria-hidden="true"></svg><div class="mm-s l">${side[0].map(area).join('')}</div><div class="mm-c"><b lang="de">Deutsch A1</b><small>${LESSONS.length} lessons</small></div><div class="mm-s r">${side[1].map(area).join('')}</div></div>
    <p class="muted small mm-tip">Every sentence starts with <b>the verb</b>: find it first, then ask who, whom and where. Tap a branch to open the lesson.</p>`;
  const box = $('#mm'), draw = () => { // soft lines from the middle to every branch
    const s = $('.mm-w', box), b = box.getBoundingClientRect(), c = $('.mm-c', box).getBoundingClientRect(), wide = getComputedStyle(box).display === 'grid' && getComputedStyle(box).gridTemplateColumns.split(' ').length > 2; s.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    s.innerHTML = $$('.mm-a', box).map((a) => { const h = $('h2', a).getBoundingClientRect(), r = a.getBoundingClientRect(), left = r.left < c.left, k = a.className.match(/a-(\w+)/)[1];
      if (!wide) { const x = 15, y = h.top + h.height / 2 - b.top; return `<path class="a-${k}" d="M${x} ${c.bottom - b.top} V${y - 14} Q${x} ${y} ${x + 14} ${y} H${r.left - b.left}"/>`; }
      const x1 = (left ? c.left : c.right) - b.left, y1 = c.top + c.height / 2 - b.top, x2 = (left ? r.right : r.left) - b.left, y2 = h.top + h.height / 2 - b.top, m = (x1 + x2) / 2; return `<path class="a-${k}" d="M${x1} ${y1} C${m} ${y1} ${m} ${y2} ${x2} ${y2}"/>`; }).join('');
  };
  draw(); const ro = new ResizeObserver(() => { if (box.isConnected) draw(); else ro.disconnect(); }); ro.observe(box); document.fonts?.ready.then(() => box.isConnected && draw());
}

// ================================================================== everything on one page
function renderAll() {
  view.innerHTML = `${head('all')}<div class="gx-h"><p class="muted">The patterns and tables of all lessons, to look something up or to repeat before the exam.</p><button class="btn small ghost" id="gxprint">${icon('download', 16)} Print or save as PDF</button></div>
    <div class="gx-all">${STAGES.map((s) => `<section class="gx-sheet"><h2><span class="gx-sn">${s.n}</span> <span lang="de">${esc(s.de)}</span></h2><div class="gx-cols">${LESSONS.filter((l) => l.n === s.n).map((l) => `<div class="gx-card"><h3><a href="#/grammar?l=${l.id}"><span class="gx-i">${noOf(l.id)}</span> <span lang="de">${esc(l.de)}</span></a></h3><p>${gText(l.idea)}</p>${pattern(l)}${table(l)}<p class="gx-e"><span lang="de">${gText(l.ex[0][0])}</span> <small>${esc(l.ex[0][1])}</small></p></div>`).join('')}</div></section>`).join('')}</div>`;
  $('#gxprint').onclick = () => window.print();
}

export function renderGrammar(params) {
  const l = LESSON.get(params.get('l')), v = params.get('v');
  if (l) renderLesson(l); else if (v === 'map') renderMap(); else if (v === 'all') renderAll(); else if (v === 'mix') renderMix(); else renderPath();
}
