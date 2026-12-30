// Kursbuch and Übungsbuch: the learner's own PDF next to an explanation of every word, with typing, drawing and checked exercises.
import { app, $, $$, esc, icon, api, toast, view, calm, xpPop, loading, typing, local, fmtDate, loadBooks, lang } from './app.js';
import { idb, fingerprint } from './db.js';
import { openPdf, renderPage, readPage, cancelBackground, pdfText, whichBook, forgetPages } from './ocr.js';
import { buildPage, mergePasses, BOOKS, chapterOfPage, partOfPage, partLabel } from './layout.js';
import { lexicon, entryHtml, tipHtml, mergeAI, saveWord, tone, meant, head } from './explain.js';
import { compareAnswer, parseKey } from './grade.js';
import { Ink, COLORS } from './ink.js';
import { Reader, script, germanVoices, pickVoice } from './voice.js';
import { small, look, setLook, startBars, stopBars, showBars, hideBars, barsOut, covered, steady, workMode, noHint, wireTurns, wirePinch } from './calmview.js';

const R = { revs: {}, book: null, file: null, pdf: null, page: 0, zoom: 1, mode: 'read', tab: 'words', data: null,  units: [], ai: {}, sel: null, saveT: null, seq: 0, subs: [], doneAt: null, status: { enabled: false } };
const B = () => BOOKS[R.book];
const pack = () => R.src === 'pack';
const pdfPage = (p) => p + (R.file.offset ?? B().offset);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const KIND = { choice: 'Tick the right answers', 'listen-choice': 'Listen and tick', match: 'Match', order: 'Put in order', gap: 'Fill in', write: 'Write', speak: 'Speak', listen: 'Listen', read: 'Read', open: 'Answer' };
const route = (b) => (b === 'kb' ? 'kursbuch' : 'uebungsbuch');

// ================================================================== the attached book: one picture and one list of checked words per page
const cache = new Map();
/** Keeps the last pages in memory so turning back is instant. */
function once(key, make) {
  if (!cache.has(key)) { const p = make(); p.catch(() => cache.delete(key)); cache.set(key, p); if (cache.size > 24) cache.delete(cache.keys().next().value); }
  return cache.get(key);
}
const fileUrl = (n, ext) => `/api/books/${R.book}/file/${String(n).padStart(3, '0')}.${ext}?v=${R.file.version}`;
const fail = async (r) => { const m = (await r.json().catch(() => ({}))).error; throw new Error(m || `the server answered ${r.status}`); };
const packText = (n) => { const u = fileUrl(n, 'json'); return once(u, async () => {
  const r = await fetch(u); if (!r.ok) await fail(r); const j = await r.json();
  return { ...j, raw: j.words.map(([text, line, first, x, y, w, h, conf, k]) => ({ text, line, first: !!first, conf, k, box: { x: x / 1e4, y: y / 1e4, w: w / 1e4, h: h / 1e4 } })) };
}); };
const packPicture = (n) => { const u = fileUrl(n, 'webp'); return once(u, async () => { const r = await fetch(u); if (!r.ok) await fail(r); return createImageBitmap(await r.blob()); }); };
const textOf = (n, urgent = true) => (pack() ? packText(n) : readPage(R.file, R.pdf, n, { urgent }));

// ================================================================== opening a book
export async function renderBook(bookId, params) {
  if (R.book !== bookId) R.pdf = null;
  R.book = bookId; R.ai = {};
  document.body.classList.add('reading');
  view.innerHTML = loading(`Opening the ${B().name}…`);
  const have = await loadBooks().catch(() => ({}));
  R.src = have[bookId]?.attached ? 'pack' : 'own';
  let rec = null;
  if (pack()) { R.file = { name: B().full, offset: B().offset, version: have[bookId].version }; R.pdf = { numPages: have[bookId].pages }; } else {
    try { rec = await idb.get('books', bookId); } catch { /* private window */ }
    if (!rec && R.pdf?.getPage) rec = R.file; // this browser could not save it: go on with the PDF that is open
    if (!rec) { intro(); return; }
    if (params.get('change')) { intro('', rec); return; }
  }
  if (rec) try {
    if (!R.pdf || !R.pdf.getPage || R.file?.fp !== rec.fp) { R.pdf = null; R.file = rec; R.pdf = await openPdf(rec.blob); }
    R.file = rec;
  } catch (e) { intro(`The saved PDF could not be opened (${esc(e.message)}). Please choose it again.`, rec); return; }
  const last = R.pdf.numPages - (R.file.offset ?? B().offset);
  if (last < 1) { intro(`This PDF has only ${R.pdf.numPages} page${R.pdf.numPages === 1 ? '' : 's'}, so it cannot be your ${B().name}.`, rec); return; }
  api('GET', '/api/ai').then((s) => { R.status = s; if (R.page) { drawPanel(); } }).catch(() => {});
  R.done = new Set((await api('GET', `/api/books/${bookId}`).catch(() => ({ pages: [] }))).pages.filter((p) => p.doneAt).map((p) => p.page));
  const want = Number(params.get('p')) || local.get(`nw.page.${bookId}`, 0) || B().first;
  shell(); startBars();
  await show(Math.min(Math.max(want, 1), last), params.get('w') ? Number(params.get('w')) : null, params.get('ex'));
}
export function leaveBook() { V.stop(); stopBars(); document.body.classList.remove('reading'); if (R.dirty) save(); clearTimeout(R.saveT); hideTip(); cancelBackground(); R.page = 0; app.bookKeys = null; }

/** Choosing a PDF, for the first time or (old) instead of the one in use. The old one stays until the learner has seen the new pages and said yes. */
function intro(error = '', old = null) {
  const o = BOOKS[R.book === 'kb' ? 'ub' : 'kb'];
  document.body.classList.remove('reading'); stopBars();
  const card = (t, p) => `<div class="card"><b>${t}</b><p class="muted small">${p}</p></div>`;
  view.innerHTML = `<div class="section-head" style="margin-top:0"><div><h1>${old ? 'Change your' : 'Open your'} ${B().name}${old ? ' PDF' : ''}</h1>
      <p class="muted" style="max-width:640px;margin:8px 0 0">${old ? `Now in use: <b class="fname">${esc(old.name)}</b> (${mb(old.size)}). It stays until you have seen the new one and said yes.` : `Choose the PDF of your <i>${B().full}</i> once. You then see the real pages, and every word gets its meaning, article, plural and sound beside it.`}</p></div>
      ${old ? '<button class="btn ghost" id="keep">Keep this PDF</button>' : `<a class="btn ghost" href="#/${route(o.id)}">${o.name}</a>`}</div>
    ${error ? `<div class="note bad" role="alert" style="margin-bottom:12px">${error}</div>` : ''}
    ${app.user?.admin && !old ? `<div class="card ownerbox"><div><b>You own this site</b><p class="muted small">Attach both books once. After that they open here by themselves, without choosing a PDF.</p></div><a class="btn" href="#/admin">Attach the books</a></div>` : ''}
    <label class="drop card" id="drop">${icon('library', 34)}<b>${old ? 'Choose the right PDF or drop it here' : 'Choose the PDF or drop it here'}</b><span class="muted small">Scanned or searchable, any size</span><input type="file" id="pdf" accept="application/pdf,.pdf"></label>
    <div class="three">${old
    ? card('Your work stays', 'Answers, drawings and finished pages belong to the page number and stay in your account.') + card('Only on this device', 'The PDF is not uploaded. If you use another device too, change it there as well.') + card('Right PDF, wrong page numbers?', 'Keep it, open the settings wheel beside the page and choose “Page numbers do not match”.')
    : card('It stays on this device', 'The PDF is not uploaded. On another device, open it there once too. Your answers, drawings and progress sync with your account.')
      + card('Picked the wrong one?', 'You see its pages before it is used, and you can change it at any time with <b>Change PDF</b> above the page.')
      + (app.user?.admin ? card('Other learners', 'They open their own PDF, unless you add their Google address in <a href="#/admin">Owner tools</a>.') : card('Skip this step', 'The site owner can attach both books to an account. If you know them, ask them to add your Google address, and the books open here by themselves.'))}
    </div>${old ? '' : '<p class="muted small" style="margin-top:14px">No book yet? The <a href="#/learn">1,976 cards</a>, <a href="#/test">tests</a>, <a href="#/hoeren">listening practice</a> and your <a href="#/plan">plan</a> all work without it.</p>'}`;
  if (old) $('#keep').onclick = () => { location.hash = `#/${route(R.book)}?t=${Date.now()}`; };
  const take = async (f) => {
    if (!f) return;
    const d = $('#drop'); d.classList.add('busy'); d.querySelector('b').textContent = 'Opening…';
    try {
      const pdf = await openPdf(f), fp = await fingerprint(f);
      if (d.isConnected) await checkPdf({ blob: f, fp, name: f.name, size: f.size, offset: B().offset, at: new Date().toISOString() }, pdf, old);
    } catch (e) { if (d.isConnected) intro(`This file could not be opened as a PDF (${esc(e.message)}). Please choose another one.`, old); }
  };
  $('#pdf').onchange = (ev) => take(ev.target.files[0]);
  const d = $('#drop');
  for (const t of ['dragover', 'dragenter']) d.addEventListener(t, (ev) => { ev.preventDefault(); d.classList.add('over'); });
  d.addEventListener('dragleave', () => d.classList.remove('over')); d.addEventListener('drop', (ev) => { ev.preventDefault(); d.classList.remove('over'); take(ev.dataTransfer.files[0]); });
}
const mb = (n) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${Math.round(n / 1048576)} MB`);
/** Share of pages without any content, from eight pages spread over the PDF. Damaged downloads open normally but show only one flat colour. */
async function emptyPages(pdf) {
  const n = pdf.numPages, list = [...new Set(Array.from({ length: Math.min(8, n) }, (_, i) => 1 + Math.floor(((i + 0.5) * n) / Math.min(8, n))))]; let bare = 0;
  for (const p of list) {
    const c = await renderPage(pdf, p, 120), { data } = c.getContext('2d').getImageData(4, 4, c.width - 8, c.height - 8); let lo = 255, hi = 0;
    for (let i = 1; i < data.length; i += 4) { if (data[i] < lo) lo = data[i]; if (data[i] > hi) hi = data[i]; }
    if (hi - lo < 12) bare++;
  }
  return bare / list.length;
}
/** Shows the cover and one page of the chosen PDF, says what looks wrong, and saves it only after a yes. */
async function checkPdf(rec, pdf, old) {
  const me = R.book, other = me === 'kb' ? 'ub' : 'kb', n = pdf.numPages, sample = 10 + rec.offset <= n ? 10 : null, warn = [];
  const twin = await idb.get('books', other).catch(() => null);
  if (n - rec.offset < 1 || Math.abs(n - B().pages) > 12) warn.push(`The complete ${B().name} has about ${B().pages} pages. This PDF has ${n}.`);
  if (twin?.fp === rec.fp) warn.push(`You already use this same file as your ${BOOKS[other].name}.`);
  view.innerHTML = `<div class="section-head" style="margin-top:0"><div><h1>Is this your ${B().name}?</h1><p class="muted" style="margin:8px 0 0"><b class="fname">${esc(rec.name)}</b><br>${n} page${n === 1 ? '' : 's'}, ${mb(rec.size)}</p></div></div>
    <div id="pwarn" role="alert"></div>
    <div class="ppre"><figure><canvas id="pv1" aria-label="First page of this PDF"></canvas><figcaption>First page</figcaption></figure>
      ${sample ? '<figure><canvas id="pv2" aria-label="A page from the first chapter"></canvas><figcaption>Should show page number 10</figcaption></figure>' : ''}</div>
    <div class="row pask"><button class="btn primary" id="useit">Yes, use this PDF</button><button class="btn ghost" id="again">Choose another PDF</button>${old ? '<button class="btn ghost" id="keep">Keep the old one</button>' : ''}</div>`;
  const box = $('#pwarn'), tell = (swap) => { box.innerHTML = warn.length ? `<div class="note warn"><b>Please check</b><br>${warn.join('<br>')}${swap ? `<div class="row" style="margin-top:10px"><button class="btn small" id="swap">${twin ? `Replace my ${BOOKS[other].name} PDF with it` : `Use it as my ${BOOKS[other].name}`}</button></div>` : ''}</div>` : ''; if (warn.length) $('#useit').classList.replace('primary', 'ghost'); if (swap) $('#swap').onclick = () => use(other); };
  let going = false;
  const use = async (id) => {
    if (going) return; going = true; $$('.pask .btn').forEach((x) => { x.disabled = true; });
    if (id !== me) { rec = { ...rec, offset: BOOKS[id].offset }; }
    const before = id === me ? old : twin; let kept = true;
    try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch { /* not offered */ }
    try { await idb.put('books', id, rec); } catch {
      // too little space for two books at once: make room, then try again. The wrong PDF must not come back either way.
      try { await idb.del('books', id); await idb.put('books', id, rec); } catch { kept = false; }
    }
    if (before && before.fp !== rec.fp && (id === me ? twin : old)?.fp !== before.fp) forgetPages(before.fp).catch(() => {});
    R.book = id; R.pdf = pdf; R.file = rec;
    toast(kept ? `${icon('check', 15)} This is now your ${BOOKS[id].name}.` : 'This browser did not allow saving the PDF. You can read it now, but will have to open it again next time.', kept ? 2600 : 5000);
    const asked = Number(new URLSearchParams(location.hash.split('?')[1] || '').get('p')); // the page a task or link was leading to
    location.hash = `#/${route(id)}?${asked && id === me ? `p=${asked}&` : ''}t=${Date.now()}`;
  };
  $('#useit').onclick = () => use(me);
  $('#again').onclick = () => intro('', old);
  if (old) $('#keep').onclick = () => { location.hash = `#/${route(me)}?t=${Date.now()}`; };
  tell(false); window.scrollTo({ top: 0, behavior: 'instant' });
  try { await renderPage(pdf, 1, 520, $('#pv1')); if (sample && $('#pv2')) await renderPage(pdf, sample + rec.offset, 520, $('#pv2')); } catch { if (box.isConnected) { warn.push('Its pages could not be shown.'); tell(false); } }
  const bare = await emptyPages(pdf).catch(() => 0);
  if (bare > 0.5 && box.isConnected && !going) { warn.unshift('Most pages of this PDF are empty. The file is damaged or was not downloaded completely. Please choose another copy.'); tell(false); return; }
  const is = await whichBook(pdf).catch(() => null);
  if (is === other && box.isConnected && !going) { warn.unshift(`This looks like the <b>${BOOKS[other].name}</b>, not the ${B().name}.`); tell(true); }
}

// ================================================================== frame
function shell() {
  R.mode = 'read';
  view.innerHTML = `<div class="reader" id="reader" data-mode="read" data-book="${R.book}">
    <div class="rbar" role="toolbar" aria-label="Book tools">
      <div class="rgroup"><button class="ib" id="pprev" aria-label="Previous page">${icon('left', 18)}</button><label class="pno"><span class="sr">Page</span><input type="number" id="pno" inputmode="numeric"></label><button class="ib" id="pnext" aria-label="Next page">${icon('right', 18)}</button>
        <select id="pch" aria-label="Go to chapter">${B().parts.map(([p, a]) => `<option value="${a}">${partLabel(p)}, p. ${a}</option>`).join('')}</select></div>
      <div class="rgroup"><button class="ib" id="zout" aria-label="Zoom out">${icon('minus', 18)}</button><button class="ib wide" id="zfit" aria-label="Fit page width"><span id="zlabel">100%</span></button><button class="ib" id="zin" aria-label="Zoom in">${icon('plus', 18)}</button></div>
      <div class="seg small-seg" id="modes" role="radiogroup" aria-label="What tapping the page does">${[['read', 'eye', 'Read'], ['type', 'type', 'Type'], ['draw', 'pen', 'Draw']].map(([m, i, t]) => `<button role="radio" data-m="${m}" aria-checked="${m === 'read'}" class="${m === 'read' ? 'on' : ''}">${icon(i, 15)} <span>${t}</span></button>`).join('')}</div>
      <div class="rgroup draw-only" id="tools">${[['pen', 'pen', 'Pen'], ['marker', 'marker', 'Highlighter'], ['eraser', 'eraser', 'Eraser']].map(([t, i, n]) => `<button class="ib ${t === 'pen' ? 'on' : ''}" data-tool="${t}" aria-label="${n}" title="${n}" aria-pressed="${t === 'pen'}">${icon(i, 18)}</button>`).join('')}
        ${COLORS.map((c, i) => `<button class="sw ${i ? '' : 'on'}" data-color="${c}" style="--sw:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}<button class="ib" id="undo" aria-label="Undo" title="Undo">${icon('undo', 18)}</button><button class="ib" id="redo" aria-label="Redo" title="Redo">${icon('redo', 18)}</button></div>
      <span class="grow"></span>
      ${pack() ? '' : `<button class="btn small ghost" id="pfile" title="Now: ${esc(R.file.name)}" aria-label="Change PDF" data-change>${icon('library', 16)} <span>Change PDF</span></button>`}
      <button class="btn small soft" id="pdone"></button>
    </div>
    <div class="rmain">
      <div class="pscroll" id="pscroll"><div class="sheetp" id="sheetp"><canvas id="pcanvas" aria-label="Book page"></canvas><canvas id="ink"></canvas><div class="wlayer" id="wlayer" tabindex="0" role="application" aria-label="Words on this page. Use the arrow keys to move from word to word."></div><div class="flayer" id="flayer"></div><div class="pload" id="pload">${loading('Loading page…')}</div></div>
        <div class="pfoot"><button class="btn small ghost" id="fprev"></button><button class="btn small ghost" id="fnext"></button></div></div>
      <aside class="rpanel" id="rpanel" aria-label="Explanations">
        <button class="grab" id="grab" aria-label="Open or close the explanations" aria-expanded="false"><span></span></button>
        <div class="rtabs"><div class="seg small-seg" role="tablist"><button role="tab" data-tab="words" class="on" aria-selected="true">${icon('learn', 15)} Words</button><button role="tab" data-tab="ex" aria-selected="false">${icon('check', 15)} Exercises <span id="exn"></span></button></div><span class="grow"></span>${pack() ? '' : `<button class="btn small ghost pfile2" data-change aria-label="Change PDF">${icon('library', 15)}<span> PDF</span></button>`}<button class="ib" id="pmenu" aria-label="Book options" aria-haspopup="true">${icon('settings', 17)}</button></div>
        <div class="pbody" id="pbody"></div>
      </aside>
      <div class="voice" id="voice"><button class="btn vgo" id="vgo" aria-label="Read aloud" title="Read aloud">${icon('vol', 20)} <span>Read aloud</span></button>
        <div class="vbar" id="vbar" role="group" aria-label="Reading voice" hidden>
          <span class="vpos" id="vpos"></span><button class="ib" id="vprev" aria-label="Sentence before" title="Sentence before">${icon('left', 21)}</button><button class="vplay" id="vplay"></button><button class="ib" id="vnext" aria-label="Next sentence" title="Next sentence">${icon('right', 21)}</button>
          <label class="vsel" title="Reading speed"><span id="vrl" aria-hidden="true">${V.rate}×</span><select id="vrate" aria-label="Reading speed">${RATES.map(([r, n]) => `<option value="${r}" ${r === V.rate ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="vsel vwho" id="vwhob" title="Voice" hidden><span aria-hidden="true">${icon('settings', 17)}</span><select id="vwho" aria-label="Voice"></select></label>
          <button class="ib" id="vx" aria-label="Stop reading aloud" title="Stop">${icon('x', 18)}</button>
          <button class="btn small vhere" id="vhere" hidden>${icon('play', 14)} Read from the word I tapped</button>
        </div></div>
      <div class="duo" id="duo" hidden><button class="duo-t" id="duot" title="Open the word list"><span class="duo-1" id="duo1"></span><span class="duo-2" id="duo2"></span></button><button class="ib" id="duox" aria-label="Do not show these two lines">${icon('x', 16)}</button></div>
      <div class="pflash" id="pflash" role="status"></div><div class="pull" id="pull" aria-hidden="true"></div>
      <span class="rsave small muted" id="rsave" role="status"></span>
    </div><div class="stamp-tip" id="tip" role="tooltip" hidden></div></div>`;
  R.ink = new Ink($('#ink'), [], (s) => { R.data.ink = s; touch(); });
  $('#pprev').onclick = () => show(R.page - 1); $('#pnext').onclick = () => show(R.page + 1); $('#fprev').onclick = () => turn(-1); $('#fnext').onclick = () => turn(1);
  for (const q of ['#pno', '#pch']) $(q).onchange = (ev) => { ev.target.blur(); show(Number(ev.target.value)); };
  $('#zin').onclick = () => zoom(R.zoom * 1.2); $('#zout').onclick = () => zoom(R.zoom / 1.2); $('#zfit').onclick = () => zoom(1);
  $$('#modes [data-m]').forEach((b) => { b.onclick = () => mode(b.dataset.m); });
  $$('[data-tool]').forEach((b) => { b.onclick = () => { R.ink.tool = b.dataset.tool; $$('[data-tool]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; });
  $$('[data-color]').forEach((b) => { b.onclick = () => { R.ink.color = b.dataset.color; $$('[data-color]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  $('#undo').onclick = () => R.ink.undo(); $('#redo').onclick = () => R.ink.redo();
  $('#pdone').onclick = finishPage; $$('[data-change]').forEach((b) => { b.onclick = change; }); $('#pmenu').onclick = options;
  $$('[data-tab]').forEach((b) => { b.onclick = () => { tab(b.dataset.tab); }; });
  $('#grab').onclick = () => sheet(!$('#rpanel').classList.contains('up'));
  wireWords(); wireVoice(); wireSheet();
  R.turns = wireTurns($('#pscroll'), $('#sheetp'), { can: (el) => R.mode !== 'draw' && !el.closest?.('input, textarea, select'), turn, hint: pullHint });
  wirePinch($('#pscroll'), $('#sheetp'), { zoom: () => R.zoom, set: zoomAt, begin: () => { R.ink.cancel(); hideTip(); } });
  app.keys = (ev) => {
    if (typing(ev)) return;
    if (ev.key === 'Escape' && small() && sheetUp()) { sheet(false); return; }
    if (ev.key === ' ' && V.state !== 'off' && !ev.target.closest?.('button, select, a, [data-entry]')) { ev.preventDefault(); V.toggle(); return; }
    if (ev.key === 'PageDown' || (ev.key === 'ArrowRight' && document.activeElement !== $('#wlayer'))) { ev.preventDefault(); show(R.page + 1); } else if (ev.key === 'PageUp' || (ev.key === 'ArrowLeft' && document.activeElement !== $('#wlayer'))) { ev.preventDefault(); show(R.page - 1); }
  };
  app.ctrlKeys = (ev) => { if (R.mode === 'draw' && ev.key.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) R.ink.redo(); else R.ink.undo(); } };
  if (R.ro) R.ro.disconnect();
  let last = 0; R.ro = new ResizeObserver(() => { const w = $('#pscroll')?.clientWidth || 0; if (w && Math.abs(w - last) > 2) { last = w; clearTimeout(R.rt); R.rt = setTimeout(() => R.page && paint(), 120); } }); R.ro.observe($('#pscroll'));
}
function mode(m) {
  R.mode = m; $('#reader').dataset.mode = m; hideTip(); R.ink.enable(m === 'draw');
  $$('#modes [data-m]').forEach((b) => { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  if (m !== 'read' && R.tab !== 'ex') { if (small()) { R.tab = 'ex'; tabs(); drawPanel(); } else tab('ex'); } // on a phone the page stays free to write on
  if (m !== 'read' && small()) sheet(false);
  workMode(m !== 'read');
}
const tabs = () => $$('[data-tab]').forEach((b) => { const on = b.dataset.tab === R.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
function tab(t) { R.tab = t; tabs(); drawPanel(); if (small()) sheet(true); }
const sheetUp = () => !!$('#rpanel')?.classList.contains('up');
function sheet(up) {
  const p = $('#rpanel'); if (!p) return; p.classList.toggle('up', up); document.body.classList.toggle('sheet-up', up); $('#grab').setAttribute('aria-expanded', up);
  if (up) { noHint(); hideTip(); hideBars(); }
}
/** The sheet follows a finger on its upper edge. */
function wireSheet() {
  let y = null; const p = $('#rpanel');
  for (const h of [$('#grab'), $('.rtabs')]) {
    h.addEventListener('touchstart', (ev) => { y = small() && ev.touches.length === 1 && !ev.target.closest('.menu') ? ev.touches[0].clientY : null; }, { passive: true });
    h.addEventListener('touchmove', (ev) => { if (y == null) return; const d = ev.touches[0].clientY - y; if (sheetUp() && d > 0) { p.style.transition = 'none'; p.style.transform = `translateY(${d}px)`; } }, { passive: true });
    for (const t of ['touchend', 'touchcancel']) h.addEventListener(t, (ev) => { if (y == null) return; const d = (ev.changedTouches[0]?.clientY ?? y) - y; y = null; p.style.transition = ''; p.style.transform = ''; if (Math.abs(d) > 44) sheet(d < 0); }, { passive: true });
  }
}
// ------------------------------------------------------------------ turning pages by hand
const has = (p) => Number.isInteger(p) && p >= 1 - (R.file.offset ?? 0) && pdfPage(p) >= 1 && pdfPage(p) <= R.pdf.numPages;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
async function turn(dir, how = '') {
  if (R.turning) return; const s = $('#sheetp'), slide = how === 'side' && !calm();
  if (!has(R.page + dir)) { R.turns.back(); toast(dir > 0 ? 'This is the last page.' : 'This is the first page.'); return; }
  R.turning = true;
  try {
    if (slide) { s.style.transition = 'transform .14s ease-in'; s.style.transform = `translateX(${-dir * 106}%)`; await wait(140); }
    if (!s.isConnected) return;
    show(R.page + dir, null, null, how === 'pull' && dir < 0);
    if (slide) { s.style.transition = 'none'; s.style.transform = `translateX(${dir * 30}%)`; void s.offsetWidth; R.turns.back(); await wait(200); } else s.style.transform = '';
  } finally { R.turning = false; }
}
function pullHint(dir, part = 0) {
  const p = $('#pull'); if (!p) return; const to = R.page + dir;
  if (!dir) { p.className = 'pull'; return; }
  p.className = `pull on ${dir > 0 ? 'end' : 'top'} ${part >= 1 ? 'full' : ''}`; p.style.setProperty('--part', part);
  p.innerHTML = has(to) ? `${icon(dir > 0 ? 'right' : 'left', 16)} Page ${to}` : dir > 0 ? 'Last page' : 'First page';
}
/** Says for a moment which page this is, when the bar with the page number is away. */
function flash() { const f = $('#pflash'); if (!f || barsOut()) return; f.innerHTML = `Page ${R.page}`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function zoom(z) {
  const s = $('#pscroll'), fx = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth, fy = (s.scrollTop + s.clientHeight / 2) / s.scrollHeight;
  R.zoom = Math.min(4, Math.max(0.6, z)); size(); s.scrollLeft = fx * s.scrollWidth - s.clientWidth / 2; s.scrollTop = fy * s.scrollHeight - s.clientHeight / 2;
  clearTimeout(R.zt); R.zt = setTimeout(paint, 160);
}
/** Zooms so that the spot under the fingers stays under them. */
function zoomAt(z, fx, fy, x, y) {
  const s = $('#pscroll'), p = $('#sheetp'); R.zoom = z < 1.07 ? 1 : Math.min(4, z); size(); steady();
  s.scrollLeft = p.offsetLeft + fx * p.offsetWidth - x; s.scrollTop = p.offsetTop + fy * p.offsetHeight - y; steady(); clearTimeout(R.zt); R.zt = setTimeout(paint, 160);
}
function size() { const w = Math.max(260, $('#pscroll').clientWidth - (small() ? 12 : 32)) * R.zoom; $('#reader').classList.toggle('fits', R.zoom <= 1); $('#reader').style.setProperty('--pw', `${$('#pscroll').clientWidth}px`); const p = $('#sheetp'); p.style.width = `${w}px`; p.style.aspectRatio = String(R.aspect || 0.71); $('#zlabel').textContent = `${Math.round(R.zoom * 100)}%`; return w; }
/** Draws the PDF page sharply for the current size. Overlays use fractions of the page and never have to move. */
async function paint() {
  const id = ++R.paintId || (R.paintId = 1), w = size(), px = Math.min(3200, Math.round(w * Math.min(2, devicePixelRatio || 1)));
  if (R.task) { try { R.task.cancel(); } catch { /* done */ } }
  if (pack()) {
    const p = R.page, pic = await packPicture(pdfPage(p)), c = $('#pcanvas'); if (id !== R.paintId || !c) return;
    if (c.dataset.p !== `${R.book}${p}`) { c.width = pic.width; c.height = pic.height; c.getContext('2d').drawImage(pic, 0, 0); c.dataset.p = `${R.book}${p}`; }
    R.aspect = pic.width / pic.height; fitted(); return;
  }
  const tmp = document.createElement('canvas');
  try { await renderPage(R.pdf, pdfPage(R.page), px, tmp, (t) => { R.task = t; }); } catch (e) { if (e.name === 'RenderingCancelledException') return; throw e; }
  if (id !== R.paintId) return;
  const c = $('#pcanvas'); if (!c) return;
  c.width = tmp.width; c.height = tmp.height; c.getContext('2d').drawImage(tmp, 0, 0); R.aspect = tmp.width / tmp.height; fitted();
}
function fitted() { size(); const r = $('#sheetp').getBoundingClientRect(); R.ink.resize(r.width, r.height); $('#pload').hidden = true; }

// ================================================================== one page
export async function show(p, word = null, ex = null, atEnd = false) {
  if (!has(p)) { const i = $('#pno'); if (i) i.value = R.page; return; }
  const seq = ++R.seq; V.hush(); if (R.dirty) await save();
  if (seq !== R.seq) return;
  R.page = p; R.sel = null; R.units = []; R.pg = null; R.open = null; hideTip(); V.load([]); V.lines = null; // reading goes on by itself once the words of the new page are there
  local.set(`nw.page.${R.book}`, p); history.replaceState(null, '', `#/${route(R.book)}?p=${p}`);
  $('#pno').value = p; const part = B().parts.filter(([, a]) => a <= p).at(-1); $('#pch').value = part ? part[1] : B().parts[0][1];
  $('#wlayer').innerHTML = ''; $('#flayer').innerHTML = ''; $('#pload').hidden = false; $('#pbody').innerHTML = loading('Reading this page…'); $('#exn').textContent = ''; $('#rsave').textContent = ''; $('#pscroll').scrollLeft = 0; $('#pscroll').scrollTop = atEnd ? $('#pscroll').scrollHeight : 0; steady(); flash();
  for (const [q, n] of [['#fprev', p - 1], ['#fnext', p + 1]]) { const b = $(q); b.hidden = !has(n); b.innerHTML = n < p ? `${icon('left', 16)} Page ${n}` : `Page ${n} ${icon('right', 16)}`; }
  R.data = { ink: [], fields: {}, texts: [], ex: {}, fix: [] }; R.subs = []; R.doneAt = null; R.ink.set([]); doneButton();
  const saved = api('GET', `/api/books/${R.book}/${p}`).then(async (r) => {
    if (seq !== R.seq) return;
    const draft = await idb.get('drafts', `${R.book}:${p}`).catch(() => null);
    R.revs[`${R.book}:${p}`] = r.rev; R.subs = r.submissions; R.doneAt = r.doneAt; const d = draft && draft.rev === r.rev ? draft.data : r.data;
    R.data = { ink: [], fields: {}, texts: [], ex: {}, fix: [], ...d }; R.ink.set(R.data.ink); doneButton();
    if (draft && draft.rev === r.rev) touch();
  }).catch((e) => { if (seq === R.seq) $('#rsave').innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; });
  paint().catch((e) => { $('#pload').innerHTML = `<div class="note bad">This page could not be shown: ${esc(e.message)}</div>`; });
  try {
    const raw = await textOf(pdfPage(p));
    await saved;
    if (seq !== R.seq) return;
    analyse(raw); voicePage();
    if (word != null && R.pg.words[word]) {
      const id = R.units.findIndex((u) => u.w.includes(word)), quiet = small() && !look.list; select(id, !quiet);
      if (quiet) setTimeout(() => { const w = $(`.w[data-w="${word}"]`); if (seq === R.seq && w && R.sel === id) tip(w); }, calm() ? 60 : 650); // after the page has moved there
    }
    if (ex) { tab('ex'); openEx(ex); }
  } catch (e) {
    if (seq !== R.seq || e.message === 'cancelled') return;
    V.pause();
    $('#pbody').innerHTML = `<div class="note bad">The text of this page could not be read (${esc(e.message)}). You can still read, type and draw on it.</div><button class="btn soft small" id="again">Try again</button>`; $('#again').onclick = () => show(p);
  }
  for (const n of [p + 1, p + 2, p - 1]) if (has(n)) { textOf(pdfPage(n), false).catch(() => {}); if (pack()) packPicture(pdfPage(n)).catch(() => {}); }
}
/** Words, sentences and exercises of the page, with the learner's own corrections of misread words. */
function analyse(raw) {
  R.raw = raw;
  const L = lexicon(), fixes = R.data.fix || [];
  const list = (raw.extra && raw.extra.length ? mergePasses(raw.raw, raw.extra, L.known) : raw.raw).map((w) => { const f = fixes.find((x) => Math.abs(x.x - w.box.x) < 0.004 && Math.abs(x.y - w.box.y) < 0.004); return f ? { ...w, text: f.t, conf: 100, k: undefined } : w; });
  R.pg = buildPage({ raw: list, marks: raw.marks, tracks: raw.tracks, fields: raw.fields, known: L.known, aspect: raw.aspect });
  anchorFields(); units(); drawWords(); drawFields(); drawPanel();
  if (V.items.length) { const i = V.i; voiceLines(); V.load(V.lines, i); } else V.lines = null; // a corrected word is read correctly at once
}
function units() {
  const L = lexicon(); R.units = [];
  R.pg.sentences.forEach((s, si) => {
    const toks = s.words.map((i) => R.pg.words[i].t), ai = R.ai[s.text];
    s.units = mergeAI(L.explain(toks, s.words.map((i) => R.pg.words[i].k)), ai && ai.words, toks).filter((u) => !u.at.every((i) => R.pg.words[s.words[i]].num)).map((u) => {
      const w = u.at.map((i) => s.words[i]), o = { ...u, s: si, w, printed: w.map((i) => R.pg.words[i].core).join(' … '), unsure: w.some((i) => R.pg.words[i].unsure) };
      o.id = R.units.length; R.units.push(o); return o;
    });
  });
  R.byWord = new Map(); R.units.forEach((u) => u.w.forEach((i) => R.byWord.set(i, u.id)));
}
/** Answers are stored by the place of their line on the page, so better line detection later never moves them to another line. */
const fid = (f) => `${f.x.toFixed(3)},${f.y.toFixed(3)}`;
function anchorFields() {
  const out = {}, d = R.data;
  for (const [k, v] of Object.entries(d.fields || {})) {
    const [x, y] = k.split(',').map(Number), near = R.pg.fields.map((f) => [Math.abs(f.x - x) + Math.abs(f.y - y), f]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 0.016 && !out[fid(near[1])]) out[fid(near[1])] = v; else if (typeof v === 'string' && v.trim()) (d.texts ||= []).push({ x, y, t: v });
  }
  d.fields = out;
}
const pct = (v) => `${(v * 100).toFixed(3)}%`;
function drawWords() {
  $('#wlayer').innerHTML = R.pg.words.filter((w) => R.byWord.has(w.i)).map((w) => { const u = R.units[R.byWord.get(w.i)], b = w.box, py = b.h * 0.16; return `<span class="w t-${tone(u.a)}${w.unsure ? ' unsure' : ''}" data-w="${w.i}" style="left:${pct(b.x - 0.002)};top:${pct(b.y - py)};width:${pct(b.w + 0.004)};height:${pct(b.h + py * 2)}"></span>`; }).join('')
    + R.pg.exercises.map((e) => { const listen = /listen/.test(e.kind) || e.tracks.length || /h[öo]r/i.test(e.title); if (!listen) return ''; const t = e.tracks[0]; return `<button class="aud" data-aud="${esc(e.id)}" style="left:${pct(Math.max(0.004, (t ? t.x : e.x) - 0.062))};top:${pct((t ? t.y - 0.022 : e.y0 + 0.004))}" aria-label="Play the audio for exercise ${esc(e.id)}${t ? `, track ${esc(t.track)}` : ''}" title="Audio${t ? ` ${esc(t.track)}` : ''}">${icon('vol', 16)}</button>`; }).join('');
}

// ================================================================== hovering, tapping, scrolling both ways
function wireWords() {
  const layer = $('#wlayer');
  layer.addEventListener('pointerover', (ev) => { const w = ev.target.closest('.w'); if (w && ev.pointerType !== 'touch' && R.mode === 'read') tip(w); });
  layer.addEventListener('pointerout', (ev) => { if (ev.target.closest('.w')) hideTip(); });
  layer.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-aud]');
    if (a) { audio(a.dataset.aud); return; }
    if (R.mode === 'type') { addText(ev); return; }
    const w = ev.target.closest('.w');
    if (w) { select(R.byWord.get(Number(w.dataset.w)), true); if (small() ? !sheetUp() : ev.pointerType === 'touch') tip(w); if (small()) hideBars(); } else emptySpot();
  });
  $('#pscroll').addEventListener('click', (ev) => { if (ev.target === ev.currentTarget && R.mode === 'read') emptySpot(); });
  $('#tip').addEventListener('click', tipClick);
  layer.addEventListener('keydown', (ev) => {
    if (!R.units.length || R.mode !== 'read') return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (step) { ev.preventDefault(); ev.stopPropagation(); select(Math.min(R.units.length - 1, Math.max(0, R.sel == null ? 0 : R.sel + step)), true, true); } else if (ev.key === 'Escape') { select(null); hideTip(); }
  });
  $('#pscroll').addEventListener('scroll', hideTip, { passive: true });
  const body = $('#pbody');
  body.addEventListener('click', panelClick);
  body.addEventListener('keydown', (ev) => { const e = ev.target.closest('[data-entry]'); if (e && ev.target === e && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select(Number(e.dataset.entry), false); } });
  body.addEventListener('pointerover', (ev) => { const e = ev.target.closest('[data-entry]'); if (!e || ev.pointerType === 'touch') return; $$('.w.peek').forEach((x) => x.classList.remove('peek')); const u = R.units[Number(e.dataset.entry)]; if (u) u.w.forEach((i) => $(`.w[data-w="${i}"]`)?.classList.add('peek')); });
}
/** A tap beside the words first closes what is open; with nothing open it brings the bars and sends them away again. */
function emptySpot() {
  const open = !$('#tip').hidden && small(), up = small() && sheetUp(); select(null); hideTip();
  if (up) sheet(false); else if (!open) { if (barsOut()) hideBars(); else showBars(); }
}
/** The buttons in the meaning beside a tapped word. */
function tipClick(ev) {
  const b = ev.target.closest('button'), u = R.units[R.sel]; if (!u || (b && b.dataset.say)) return;
  if (b?.dataset.tip === 'save') { saveWord(u, u.printed, R.pg.sentences[u.s].text, `${B().name}, p. ${R.page}`); return; }
  if (b?.dataset.tip === 'read') { hideTip(); readFrom(u.id); return; }
  openList(u.id);
}
/** Opens the word list at one word. */
function openList(id) { sheet(true); select(id, false); }
function tip(el) {
  const u = R.units[R.byWord.get(Number(el.dataset.w))], t = $('#tip'); if (!u) return;
  $$('.w.hov').forEach((x) => x.classList.remove('hov')); u.w.forEach((i) => $(`.w[data-w="${i}"]`)?.classList.add('hov'));
  const act = small() && R.byWord.get(Number(el.dataset.w)) === R.sel, keep = u.a && u.a.pos !== 'name' && u.a.pos !== 'num';
  t.className = `stamp-tip t-${tone(u.a)} ${act ? 'act' : ''}`; t.setAttribute('role', act ? 'group' : 'tooltip'); t.hidden = false;
  t.innerHTML = tipHtml(u, u.printed) + (act ? `<span class="tip-b"><button data-say="${esc(u.printed.replace(/ … /g, ' '))}" aria-label="Listen" title="Listen">${icon('vol', 19)}</button>${lineOf(u.id, true) >= 0 ? `<button data-tip="read" aria-label="Read aloud from here" title="Read aloud from here">${icon('play', 18)}</button>` : ''}${keep ? `<button data-tip="save" aria-label="Save to my cards" title="Save to my cards">${icon('plus', 19)}</button>` : ''}<button data-tip="list">More</button></span>` : '');
  const r = el.getBoundingClientRect(), b = t.getBoundingClientRect(); let y = r.top - b.height - 10; if (y < covered() + 6) y = Math.min(r.bottom + 10, innerHeight - b.height - 8);
  t.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2))}px`; t.style.top = `${y}px`;
}
function hideTip() { const t = $('#tip'); if (t) t.hidden = true; $$('.w.hov').forEach((x) => x.classList.remove('hov')); }
/** Smooth, but never a long ride: far targets are approached in one jump and only the last stretch glides. */
function glide(el, top) { const d = top - el.scrollTop; if (calm()) { el.scrollTop = top; return; } if (Math.abs(d) > 500) el.scrollTop = top - Math.sign(d) * 420; el.scrollTo({ top, behavior: 'smooth' }); }
/** Selects a word: outline on the page, entry in the panel, both scrolled into view. */
function select(id, fromPage, keyboard) {
  $$('.w.on').forEach((x) => x.classList.remove('on')); $$('.we.on, .sent.on').forEach((x) => x.classList.remove('on'));
  R.sel = id == null || id < 0 ? null : id;
  const u = R.units[R.sel]; hereButton(); if (!u) return;
  if (R.tab !== 'words') { R.tab = 'words'; tabs(); drawPanel(); }
  const boxes = u.w.map((i) => $(`.w[data-w="${i}"]`)).filter(Boolean); boxes.forEach((x) => x.classList.add('on'));
  const e = $(`[data-entry="${u.id}"]`), how = calm() ? 'auto' : 'smooth';
  if (e) { e.classList.add('on'); e.closest('.sent')?.classList.add('on'); if (small() && fromPage && look.list) sheet(true); glide($('#pbody'), e.offsetTop - $('#pbody').offsetTop - $('#pbody').clientHeight * 0.28); }
  if ((!fromPage || keyboard || (small() && sheetUp())) && boxes[0]) { const s = $('#pscroll'), r = boxes[0].getBoundingClientRect(), q = s.getBoundingClientRect(); if (r.top < q.top + 40 || r.bottom > q.bottom - (small() && sheetUp() ? $('#rpanel').offsetHeight + 24 : 60) || r.left < q.left || r.right > q.right) s.scrollTo({ top: s.scrollTop + r.top - q.top - q.height * (small() && sheetUp() ? 0.16 : 1 / 3), left: s.scrollLeft + r.left - q.left - q.width / 3, behavior: how }); }
  if (keyboard && boxes[0]) { tip(boxes[0]); const l = $('#wlayer'); l.setAttribute('aria-label', `${u.printed}: ${u.a ? `${meant(u).en}; ${meant(u).bn}` : 'no entry yet'}`); }
}

// ================================================================== reading aloud
const RATES = [[0.6, 'Very slow'], [0.8, 'Slow'], [1, 'Normal'], [1.2, 'Fast']];
const V = new Reader({ state: voiceState, line: voiceLine, word: voiceWord, end: voiceEnd, error: (m) => toast(esc(m), 6000) });
V.rate = RATES.some(([r]) => r === local.get('nw.rate', 1)) ? local.get('nw.rate', 1) : 1;
document.addEventListener('nw:sound', () => V.pause());
document.addEventListener('visibilitychange', () => { if (!document.hidden && V.state === 'play') awake(true); });
function wireVoice() {
  germanVoices(); // the browser loads its voices when it is first asked
  $('#vgo').onclick = () => { if (!R.pg) return; voiceLines(); if (!V.lines.length) { V.set('play'); voiceEnd(); return; } V.load(V.lines, Math.max(0, lineOf(R.sel))); V.play(); hideTip(); hideBars(); $('#vplay').focus({ preventScroll: true }); };
  $('#vplay').onclick = () => V.toggle(); $('#vx').onclick = () => { V.stop(); $('#vgo').focus({ preventScroll: true }); };
  $('#vprev').onclick = () => V.jump(V.i - 1); $('#vnext').onclick = () => { if (V.i + 1 < V.items.length) V.jump(V.i + 1); else show(R.page + 1); };
  $('#vrate').onchange = (ev) => { V.speed(Number(ev.target.value)); $('#vrl').textContent = `${V.rate}×`; local.set('nw.rate', V.rate); };
  $('#vwho').onchange = (ev) => { local.set('nw.voice', { name: ev.target.value }); if (V.state === 'play') V.play(); };
  $('#vhere').onclick = () => readFrom(R.sel);
  $('#duot').onclick = () => { if (R.duo != null) openList(R.duo); };
  $('#duox').onclick = () => { setLook('two', false); drawDuo(); toast('The two lines are off. The settings wheel in the menu brings them back.', 4200); };
}
/** Starts, or goes on, at the sentence of a word. */
function readFrom(sel) { if (!R.pg) return; voiceLines(); const i = lineOf(sel); if (i < 0) return; if (V.state === 'off' || !V.items.length) V.load(V.lines, i); else V.jump(i); if (V.state !== 'play') V.play(); hideBars(); }
function voiceLines() { V.lines = script(R.pg, { book: R.book, page: R.page, aspect: R.raw.aspect }); }
const lineOf = (sel, fresh) => { const u = R.units[sel]; if (fresh && !V.lines && R.pg) voiceLines(); return u && V.lines ? V.lines.findIndex((s) => s.words.includes(u.w[0])) : -1; };
/** The words of a new page are known: go on reading there, or wait there if the learner had paused. */
function voicePage() {
  if (V.state === 'off') return;
  voiceLines(); if (V.lines.length) V.load(V.lines); else if (V.state === 'play') voiceEnd(); else { $('#vpos').innerHTML = `<span class="sr">Page ${R.page}</span>–`; toast('There is no text to read on this page.'); }
}
function voiceEnd() {
  if (R.page === B().last || pdfPage(R.page + 1) > R.pdf.numPages) { V.pause(); V.place(0); toast('The last page is finished.'); return; }
  show(R.page + 1);
}
function voiceState(s) {
  const b = $('#vplay'); if (!b) return;
  $('#vgo').hidden = s !== 'off'; $('#vbar').hidden = s === 'off'; $('#reader').classList.toggle('aloud', s === 'play'); $('#reader').classList.toggle('has-voice', s !== 'off');
  b.innerHTML = icon(s === 'play' ? 'pause' : 'play', 24); b.setAttribute('aria-label', s === 'play' ? 'Pause' : 'Go on reading'); b.title = s === 'play' ? 'Pause (space bar)' : 'Go on reading (space bar)';
  if (s === 'off') $$('.w.say, .w.now, .sent.saying').forEach((x) => x.classList.remove('say', 'now', 'saying'));
  const all = germanVoices(), w = $('#vwho'); $('#vwhob').hidden = all.length < 2;
  if (all.length > 1 && w.options.length !== all.length) w.innerHTML = all.map((v) => `<option value="${esc(v.name)}" ${v === pickVoice() ? 'selected' : ''}>${esc(v.name.replace(/^Microsoft |\(.*\)|- German.*$| Online/g, '').trim() || v.name)}</option>`).join('');
  awake(s === 'play'); hereButton(); drawDuo();
}
/** Marks the sentence that is being read, on the page and in the word list, and keeps it in view. */
function voiceLine(i) {
  $$('.w.say, .w.now, .sent.saying').forEach((x) => x.classList.remove('say', 'now', 'saying'));
  const s = V.items[i], pos = $('#vpos'); if (!pos) return;
  pos.innerHTML = s ? `<span class="sr">Page ${R.page}, sentence ${i + 1} of </span><span aria-hidden="true">${i + 1}/</span>${V.items.length}` : `<span class="sr">Page ${R.page}</span>`; hereButton(); drawDuo(); if (!s) return;
  const on = s.words.map((k) => $(`.w[data-w="${k}"]`)).filter(Boolean); on.forEach((x) => x.classList.add('say')); if (!on.length) return;
  const box = $('#pscroll'), q = box.getBoundingClientRect(), r = on[0].getBoundingClientRect(), bar = $('#voice').offsetHeight + 24, foot = bar + (!small() ? 16 : sheetUp() ? $('#rpanel').offsetHeight : $('#duo').offsetHeight);
  if (r.top < q.top + 30 || r.bottom > q.bottom - foot || r.left < q.left || r.left > q.right - 40) box.scrollTo({ top: box.scrollTop + r.top - q.top - (q.height - foot) * 0.25, left: R.zoom > 1 ? box.scrollLeft + r.left - q.left - 24 : 0, behavior: calm() ? 'auto' : 'smooth' });
  if (R.tab !== 'words' || !R.pg) return;
  const u = R.units[R.byWord.get(s.words.find((k) => R.byWord.has(k)))], e = u && $(`.sent[data-s="${u.s}"]`); if (!e) return;
  e.classList.add('saying'); if (R.sel == null) glide($('#pbody'), e.offsetTop - $('#pbody').offsetTop - 14); // a word the learner is looking at stays where it is
}
/** The word being said: marked on the page, explained in the two lines. */
function voiceWord(i) {
  const w = $(`.w[data-w="${i}"]`); if (w?.classList.contains('now')) return;
  $$('.w.now').forEach((x) => x.classList.remove('now')); w?.classList.add('now');
  let u = R.units[R.byWord?.get(i)]; if (!u) return;
  const next = R.units[u.id + 1]; if (u.a?.pos === 'art' && next && next.s === u.s && next.a?.pos === 'noun') u = next; // "die" belongs to "Schwester"
  duoWord(u);
}
/** One meaning instead of the whole entry: without the remarks in brackets, and only the first of several. */
const plain = (t) => String(t || '').replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || String(t || '');
const brief = (t) => plain(t).split(/\s*[;,/]\s*/)[0] || plain(t);
const mine = (u) => { const m = meant(u); return lang() === 'en' ? { code: 'en', text: m.en, more: '' } : { ...m.n, more: m.en }; };
/** Two lines while reading aloud: the word being said, and the sentence. Without a translation of the sentence its words are explained one by one. */
function drawDuo() {
  const d = $('#duo'); if (!d) return; const s = V.items[V.i], on = look.two && V.state !== 'off' && !!s && !!R.pg;
  d.hidden = !on; $('#reader').classList.toggle('has-duo', on); if (on) noHint(); if (!on) { R.duoKey = null; return; }
  const key = `${R.book}${R.page}:${V.i}:${R.busyAI ? 1 : 0}`; if (R.duoKey === key) return; R.duoKey = key;
  const list = R.units.filter((u) => u.w.some((i) => s.words.includes(i))), ai = list.length && R.ai[R.pg.sentences[list[0].s].text], l = lang();
  $('#duo2').innerHTML = ai ? `<span class="duo-ai" lang="${l === 'bn' ? 'bn' : 'en'}">${esc(l === 'bn' ? ai.bn : ai.en)}</span>` : `<i>Word by word:</i> ${list.filter((u) => u.a?.pos !== 'art').map((u) => { const m = u.a && u.a.pos !== 'name' && u.a.pos !== 'num' ? mine(u) : { code: 'de', text: u.printed }; return `<span data-g="${u.id}" lang="${m.code}" dir="auto">${esc(brief(m.text))}</span>`; }).join(' · ')}`;
  $('#duo2').scrollLeft = 0; $('#duo2').classList.toggle('is-ai', !!ai);
  const first = list.find((u) => u.a && u.a.pos !== 'art') || list[0]; if (first) duoWord(first); else $('#duo1').innerHTML = `<b lang="de">${esc(s.text)}</b>`;
}
function duoWord(u) {
  const d = $('#duo1'); R.duo = u.id; if (!d || $('#duo').hidden) return; const m = u.a && mine(u);
  d.innerHTML = u.a ? `<b lang="de">${head(u.a)}</b> <span lang="${m.code}" dir="auto">${esc(plain(m.text))}</span>${m.more ? ` <em>${esc(plain(m.more))}</em>` : ''}` : `<b lang="de">${esc(u.printed)}</b> <em>no entry yet</em>`;
  d.parentElement.parentElement.className = `duo t-${tone(u.a)}`;
  const box = $('#duo2'); let on = null; $$('[data-g]', box).forEach((x) => { const y = Number(x.dataset.g) === u.id; x.classList.toggle('on', y); if (y) on = x; });
  if (on) box.scrollTo({ left: on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
}
function hereButton() { const b = $('#vhere'); if (!b) return; const i = V.state === 'off' ? -1 : lineOf(R.sel); b.hidden = i < 0 || i === V.i; }
/** Keeps the screen on while reading: phones go silent when they lock. */
async function awake(on) {
  try { if (on && !R.lock) { R.lock = await navigator.wakeLock?.request('screen'); R.lock?.addEventListener('release', () => { R.lock = null; }); if (V.state !== 'play') awake(false); } else if (!on && R.lock) { const l = R.lock; R.lock = null; await l.release(); } } catch { R.lock = null; }
}

// ================================================================== panel: explanations
function drawPanel() {
  if (!R.pg) return;
  $('#exn').textContent = R.pg.exercises.length ? `(${R.pg.exercises.length})` : '';
  if (R.tab === 'ex') { drawExercises(); return; }
  const body = $('#pbody'), n = R.pg.sentences.length;
  if (!n) { body.innerHTML = `<div class="empty">${icon('eye', 26)}<p>No readable text on this page. It may be a picture page.</p></div>`; return; }
  const todo = R.pg.sentences.filter((s) => !R.ai[s.text]).length, unsure = R.pg.words.filter((w) => w.unsure).length;
  const groups = []; for (const s of R.pg.sentences) { const g = groups.at(-1); if (g && g.ex === s.ex) g.list.push(s); else groups.push({ ex: s.ex, list: [s] }); }
  const c = chapterOfPage(R.book, R.page), o = BOOKS[R.book === 'kb' ? 'ub' : 'kb'], op = c && o.parts.find((x) => x[0] === c);
  body.innerHTML = `<div class="phead"><div><b>Page ${R.page}</b> <span class="muted">${partLabel(partOfPage(R.book, R.page)) || B().name}, ${R.units.length} words</span></div>${op ? `<div class="also"><span class="small muted">Same chapter:</span> <a class="abadge s-${o.id}" href="#/${route(o.id)}?p=${op[1]}">${o.name}</a> <a class="abadge s-gl" href="#/learn?ch=${c}">Glossar</a></div>` : ''}</div>
    ${todo && R.status.enabled ? `<div class="aibar"><button class="btn small" id="aiall">Translate ${todo === n ? 'the sentences on this page' : `${todo} more sentences`}</button><label class="small"><input type="checkbox" id="aiauto" ${local.get('nw.aiAuto', false) ? 'checked' : ''}> do this on every page I open</label></div>` : ''}
    ${unsure ? `<div class="note warn small">${unsure} word${unsure === 1 ? ' was' : 's were'} not read clearly from the scan. ${unsure === 1 ? 'It is' : 'They are'} marked with a dashed line; tap to correct.</div>` : ''}
    ${groups.map((g) => { const e = R.pg.exercises[g.ex]; return `<section class="exg">${e ? `<h3 class="exh"><span class="exid">${esc(e.id)}</span>${/listen/.test(e.kind) || e.tracks.length ? `<button class="listen tiny" data-aud="${esc(e.id)}" aria-label="Audio for ${esc(e.id)}">${icon('vol')}</button>` : ''}<button class="link small" data-goex="${esc(e.id)}">Open exercise</button></h3>` : ''}${g.list.map(sentence).join('')}</section>`; }).join('')}`;
  const all = $('#aiall'); if (all) all.onclick = () => translate(R.pg.sentences);
  const auto = $('#aiauto'); if (auto) auto.onchange = () => { local.set('nw.aiAuto', auto.checked); if (auto.checked) translate(R.pg.sentences); };
  if (R.status.enabled && todo && local.get('nw.aiAuto', false) && !R.busyAI) translate(R.pg.sentences);
}
function sentence(s) {
  const ai = R.ai[s.text];
  return `<div class="sent" data-s="${s.i}"><div class="sde"><span lang="de">${esc(s.text)}</span><button class="listen tiny" data-say="${esc(s.text)}" aria-label="Listen to the sentence">${icon('vol')}</button></div>
    ${ai ? `<div class="str"><p lang="bn">${esc(ai.bn)}</p><p>${esc(ai.en)}</p>${ai.uncertain ? '<p class="warnline small">The scan was hard to read here, so this translation may be incomplete.</p>' : ''}<span class="tag">AI translation</span></div>` : ''}
    <div class="wes">${s.units.map((u) => entryHtml(u, u.printed, u.id, { unsure: u.unsure })).join('')}</div></div>`;
}
function panelClick(ev) {
  const t = ev.target, q = (s) => t.closest(s);
  if (q('[data-aud]')) { audio(q('[data-aud]').dataset.aud); return; }
  if (q('[data-goex]')) { tab('ex'); openEx(q('[data-goex]').dataset.goex); return; }
  if (q('[data-save]')) { const u = R.units[Number(q('[data-save]').dataset.save)]; if (u) saveWord(u, u.printed, R.pg.sentences[u.s].text, `${B().name}, p. ${R.page}`); return; }
  if (q('[data-fix]')) { fix(R.units[Number(q('[data-fix]').dataset.fix)]); return; }
  const e = q('[data-entry]'); if (e) { select(Number(e.dataset.entry), false); return; }
  const s = q('.sde'); if (s) { const x = R.pg.sentences[Number(s.closest('.sent').dataset.s)]; $$('.w.on').forEach((n) => n.classList.remove('on')); x.words.forEach((i) => $(`.w[data-w="${i}"]`)?.classList.add('on')); const f = $(`.w[data-w="${x.words[0]}"]`); if (f) { const c = $('#pscroll'), r = f.getBoundingClientRect(), k = c.getBoundingClientRect(); c.scrollTo({ top: c.scrollTop + r.top - k.top - k.height / 3, behavior: calm() ? 'auto' : 'smooth' }); } }
}
function fix(u) {
  if (!u) return;
  const w = R.pg.words[u.w[0]], t = prompt('What does the page really say here?', w.t); if (t == null || !t.trim() || t.trim() === w.t) return;
  R.data.fix = [...(R.data.fix || []).filter((x) => Math.abs(x.x - w.box.x) > 0.004 || Math.abs(x.y - w.box.y) > 0.004), { x: w.box.x, y: w.box.y, t: t.trim() }]; touch(); analyse(R.raw);
}
async function translate(list) {
  if (R.busyAI) return; R.busyAI = true;
  const seq = R.seq, todo = list.filter((s) => !R.ai[s.text]), b = $('#aiall');
  try {
    for (let i = 0; i < todo.length; i += 6) {
      if (seq !== R.seq) break;
      if (b) { b.disabled = true; b.innerHTML = `<span class="spinner"></span> ${i} of ${todo.length} sentences`; }
      const part = todo.slice(i, i + 6), r = await api('POST', '/api/ai/explain', { sentences: part.map((s) => ({ id: s.i, text: s.text })) });
      part.forEach((s) => { if (r[s.i]) R.ai[s.text] = r[s.i]; });
      if (seq === R.seq) { const y = $('#pbody').scrollTop, sel = R.sel; units(); drawWords(); R.busyAI = true; drawPanel(); $('#pbody').scrollTop = y; if (sel != null) R.sel = null; const nb = $('#aiall'); if (nb && i + 6 < todo.length) { nb.disabled = true; nb.innerHTML = `<span class="spinner"></span> ${i + 6} of ${todo.length} sentences`; } }
    }
  } catch (e) { toast(esc(e.message), 5000); } finally { R.busyAI = false; if (seq === R.seq) { drawPanel(); drawDuo(); } }
}

// ================================================================== typing on the page
function drawFields() {
  const f = $('#flayer');
  f.innerHTML = R.pg.fields.map((x, n) => { const k = fid(x); return (x.type === 'box'
    ? `<label class="tick" style="left:${pct(x.x)};top:${pct(x.y)};width:${pct(x.w)};height:${pct(x.h)}"><input type="checkbox" data-f="${k}" aria-label="Box ${n + 1}" ${R.data.fields[k] ? 'checked' : ''}></label>`
    : `<input class="gap" type="text" data-f="${k}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="de" aria-label="Answer line ${n + 1}" value="${esc(R.data.fields[k] || '')}" style="left:${pct(x.x)};top:${pct(x.y)};width:${pct(x.w)};height:${pct(x.h)}">`); }).join('')
    + (R.data.texts || []).map((x, k) => `<span class="note-t" style="left:${pct(x.x)};top:${pct(x.y)}"><input type="text" data-t="${k}" lang="de" value="${esc(x.t)}" size="${Math.max(6, x.t.length + 1)}" aria-label="Your note"><button data-tx="${k}" aria-label="Remove note">×</button></span>`).join('');
  f.oninput = (ev) => { const i = ev.target; if (i.dataset.f != null) { const v = i.type === 'checkbox' ? i.checked : i.value; if (v) R.data.fields[i.dataset.f] = v; else delete R.data.fields[i.dataset.f]; const m = $(`#pbody [data-mf="${i.dataset.f}"]`); if (m && m !== i) { if (m.type === 'checkbox') m.checked = v; else m.value = v; } touch(); } else if (i.dataset.t != null) { R.data.texts[i.dataset.t].t = i.value; i.size = Math.max(6, i.value.length + 1); touch(); } };
  f.onclick = (ev) => { const x = ev.target.closest('[data-tx]'); if (x) { R.data.texts.splice(Number(x.dataset.tx), 1); touch(); drawFields(); } };
}
function addText(ev) {
  const r = $('#wlayer').getBoundingClientRect(); R.data.texts = (R.data.texts || []).filter((t) => t.t); R.data.texts.push({ x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height - 0.009, t: '' }); touch(); drawFields(); $(`[data-t="${R.data.texts.length - 1}"]`).focus();
}

// ================================================================== exercises
const exData = (id) => (R.data.ex[id] ||= {});
const own = (e) => e.fields.map((n) => ({ ...R.pg.fields[n], k: fid(R.pg.fields[n]) }));
/** Word printed right after a tick box, to show what was ticked. */
const boxLabel = (f) => { const w = R.pg.words.filter((x) => Math.abs(x.box.y + x.box.h / 2 - (f.y + f.h / 2)) < 0.008 && x.box.x > f.x + f.w * 0.5).sort((a, b) => a.box.x - b.box.x)[0]; return w ? w.core : ''; };
const lineLabel = (f) => { const l = R.pg.words.filter((x) => x.conf > 55 && Math.abs(x.box.y + x.box.h / 2 - (f.y + f.h * 0.55)) < 0.009).sort((a, b) => a.box.x - b.box.x), before = l.filter((x) => x.box.x < f.x + 0.004).slice(-4), after = l.filter((x) => x.box.x > f.x + f.w - 0.01).slice(0, 3); return { before: before.map((x) => x.t).join(' '), after: after.map((x) => x.t).join(' ') }; };
const contextOf = (e) => R.pg.sentences.filter((s) => R.pg.exercises[s.ex] === e).map((s) => s.text).join('\n');

function drawExercises() {
  const body = $('#pbody'), list = R.pg.exercises;
  body.innerHTML = `<div class="phead"><b>Exercises on page ${R.page}</b></div>${R.pg.fields.length && R.mode === 'read' ? '<p class="small muted" style="margin:0 0 10px">Write in the boxes here, or switch to Type or Draw above to work on the page itself.</p>' : ''}
    ${list.length ? list.map((e) => { const subs = R.subs.filter((s) => s.exercise === e.id), last = subs.at(-1), sc = last && summary(last); return `<div class="exc ${R.open === e.id ? 'open' : ''}" data-ex="${esc(e.id)}"><button class="exb" data-open="${esc(e.id)}" aria-expanded="${R.open === e.id}"><span class="exid">${esc(e.id)}</span><span class="grow"><b lang="de">${esc(e.title || 'Exercise')}</b><span class="muted small">${KIND[e.kind]}${subs.length ? ` · ${subs.length} attempt${subs.length === 1 ? '' : 's'}${sc ? ` · ${sc}` : ''}` : ''}</span></span>${icon('right', 16)}</button>${R.open === e.id ? exForm(e, subs) : ''}</div>`; }).join('')
      : `<div class="empty">${icon('pen', 26)}<p>No numbered exercises were found on this page. You can still type and draw anywhere on it.</p></div>`}`;
  $$('[data-open]', body).forEach((b) => { b.onclick = () => { R.open = R.open === b.dataset.open ? null : b.dataset.open; drawExercises(); if (R.open) focusEx(R.open); }; });
  if (R.open) wireEx(list.find((e) => e.id === R.open));
}
function openEx(id) { if (!R.pg || !R.pg.exercises.some((e) => e.id === id)) return; R.open = id; drawExercises(); focusEx(id); $(`.exc[data-ex="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }); }
function focusEx(id) { const e = R.pg.exercises.find((x) => x.id === id), s = $('#pscroll'), h = $('#sheetp').getBoundingClientRect().height; s.scrollTo({ top: Math.max(0, e.y0 * h - 30), behavior: calm() ? 'auto' : 'smooth' }); }
const summary = (s) => { const it = s.result && s.result.items; if (!it || !it.length) return ''; const ok = it.filter((x) => x.verdict === 'correct').length; return `${ok}/${it.length} right`; };

function exForm(e, subs) {
  const d = exData(e.id), f = own(e), lines = f.filter((x) => x.type === 'line'), boxes = f.filter((x) => x.type === 'box'), type = d.type || (e.kind === 'match' ? 'match' : e.kind === 'order' ? 'order' : lines.length ? 'lines' : 'text');
  const rows = d.rows || (type === 'match' || type === 'order' ? Math.max(3, Math.min(12, new Set((contextOf(e).match(/(?:^|\n|\s)(\d{1,2})\./g) || []).map((x) => x.trim())).size || 5)) : 0), hasInk = R.ink.within(e.y0, e.y1).some((s) => s.t !== 'hl');
  return `<div class="exf">
    ${e.tracks.length || /listen/.test(e.kind) ? `<button class="btn small soft" data-aud="${esc(e.id)}">${icon('vol', 15)} Play audio${e.tracks.length ? ` ${esc(e.tracks.map((t) => t.track).join(', '))}` : ''}</button>` : ''}
    <label class="small muted">Answer as <select data-type>${[['lines', 'answers on the page'], ['match', 'matching (1 → C)'], ['order', 'order (1, 2, 3 …)'], ['text', 'free text']].map(([v, t]) => `<option value="${v}" ${v === type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${type === 'lines' ? `${lines.map((x, i) => { const l = lineLabel(x); return `<label class="ln"><span class="n">${i + 1}</span><span class="small muted" lang="de">${esc(l.before)}</span><input type="text" data-mf="${x.k}" lang="de" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(R.data.fields[x.k] || '')}"><span class="small muted" lang="de">${esc(l.after)}</span></label>`; }).join('')}${boxes.length ? `<div class="bxs">${boxes.map((x) => `<label><input type="checkbox" data-mf="${x.k}" ${R.data.fields[x.k] ? 'checked' : ''}> <span lang="de">${esc(boxLabel(x)) || 'box'}</span></label>`).join('')}</div>` : ''}${!f.length ? '<p class="small muted">No answer lines were found here. Choose another answer type, or switch to Type mode and tap where you want to write.</p>' : ''}` : ''}
    ${type === 'match' || type === 'order' ? `<div class="mt">${Array.from({ length: rows }, (_, i) => `<label><b>${i + 1}</b>${type === 'match' ? `<select data-it="${i + 1}"><option value="">–</option>${'ABCDEFGHIJKL'.split('').map((c) => `<option ${d.items?.[i + 1] === c ? 'selected' : ''}>${c}</option>`).join('')}</select>` : `<input data-it="${i + 1}" type="text" size="3" value="${esc(d.items?.[i + 1] || '')}" aria-label="Position ${i + 1}">`}</label>`).join('')}</div><div class="row"><button class="link small" data-rows="1">+ row</button>${rows > 1 ? '<button class="link small" data-rows="-1">− row</button>' : ''}</div>` : ''}
    <label class="small muted">${type === 'text' ? 'Your answer' : 'Notes or a longer answer (optional)'}<textarea data-text lang="de" rows="${type === 'text' ? 4 : 2}" spellcheck="false">${esc(d.text || '')}</textarea></label>
    ${hasInk ? `<div class="hand"><span>${icon('pen', 14)} Your handwriting in this exercise will be included.</span>${d.read ? `<label class="small muted">Recognised text (correct it if needed)<textarea data-read rows="3" lang="de">${esc(d.read)}</textarea></label>` : ''}</div>` : `<button class="link small" data-hand>${icon('pen', 13)} Write by hand instead</button>`}
    <div class="row"><button class="btn small primary" data-check>${icon('check', 15)} Check</button><button class="btn small soft" data-hint>Hint</button><button class="btn small ghost" data-sol>Solution</button></div>
    <div data-out></div>
    ${subs.length ? `<details class="custom"><summary>Earlier attempts (${subs.length})</summary>${[...subs].reverse().map((s) => `<div class="att"><b>${fmtDate(s.at)}</b> <span class="muted small">${summary(s) || 'saved'}</span>${resultHtml(s.result, s.basis, s.items)}</div>`).join('')}</details>` : ''}</div>`;
}
const HINTS = { gap: ['Look at the word before and after the gap. Which person is it (ich, du, er …), and is it one thing or several?', 'শূন্যস্থানের আগের ও পরের শব্দ দেখুন। কোন পুরুষ (ich, du, er …)? একবচন না বহুবচন?'], choice: ['Cross out what is certainly wrong first. Watch the verb ending: it must fit the subject.', 'যেগুলো নিশ্চিত ভুল সেগুলো আগে বাদ দিন। ক্রিয়ার শেষ অংশ কর্তার সাথে মিলতে হবে।'], match: ['Start with the pair you are most sure about, then use what is left.', 'যে জোড়াটি নিশ্চিত, সেটি দিয়ে শুরু করুন।'], order: ['Look for time words such as zuerst, dann, danach.', 'zuerst, dann, danach-এর মতো সময়সূচক শব্দ খুঁজুন।'], write: ['In a statement the verb is always in second position. Start with a simple subject + verb.', 'সাধারণ বাক্যে ক্রিয়া সবসময় দ্বিতীয় স্থানে। কর্তা + ক্রিয়া দিয়ে শুরু করুন।'], listen: ['Read the questions before you listen, and listen twice.', 'শোনার আগে প্রশ্ন পড়ুন, এবং দুবার শুনুন।'] };
function wireEx(e) {
  const box = $(`.exc[data-ex="${CSS.escape(e.id)}"]`), d = exData(e.id), f = $('.exf', box);
  f.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.mf != null) { const v = t.type === 'checkbox' ? t.checked : t.value; if (v) R.data.fields[t.dataset.mf] = v; else delete R.data.fields[t.dataset.mf]; const p = $(`#flayer [data-f="${t.dataset.mf}"]`); if (p) { if (p.type === 'checkbox') p.checked = v; else p.value = v; } touch(); }
    if (t.dataset.it != null) { (d.items ||= {})[t.dataset.it] = t.value; touch(); }
    if ('text' in t.dataset) { d.text = t.value; touch(); }
    if ('read' in t.dataset) { d.read = t.value; touch(); }
  });
  $('[data-type]', f).onchange = (ev) => { d.type = ev.target.value; touch(); drawExercises(); };
  $$('[data-rows]', f).forEach((b) => { b.onclick = () => { d.rows = Math.max(1, Math.min(20, $$('.mt label', f).length + Number(b.dataset.rows))); touch(); drawExercises(); }; });
  const h = $('[data-hand]', f); if (h) h.onclick = () => { mode('draw'); focusEx(e.id); if (innerWidth <= 900) sheet(false); toast('Write on the page inside this exercise, then press Check.'); };
  $('[data-hint]', f).onclick = async (ev) => {
    const out = $('[data-out]', f), k = HINTS[e.kind.replace('listen-', '')] || HINTS.gap;
    if (!R.status.enabled) { out.innerHTML = `<div class="note small"><b>Hint</b> ${esc(k[0])}<br><span lang="bn">${esc(k[1])}</span></div>`; return; }
    ev.target.disabled = true; try { const r = await api('POST', '/api/ai/hint', { instruction: e.title, context: contextOf(e), answer: collect(e).items.map((x) => `${x.n}: ${x.answer}`).join('\n') }); out.innerHTML = `<div class="note small"><b>Hint</b> ${esc(r.hint_en)}<br><span lang="bn">${esc(r.hint_bn)}</span></div>`; } catch (er) { out.innerHTML = `<div class="note small"><b>Hint</b> ${esc(k[0])}<br><span lang="bn">${esc(k[1])}</span></div>`; void er; } ev.target.disabled = false;
  };
  $('[data-check]', f).onclick = () => check(e); $('[data-sol]', f).onclick = () => solution(e);
}
function collect(e) {
  const d = exData(e.id), f = own(e), type = $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-type]`)?.value || d.type, items = [];
  if (type === 'lines') { f.filter((x) => x.type === 'line').forEach((x, i) => { const v = String(R.data.fields[x.k] || '').trim(), l = lineLabel(x); if (v) items.push({ n: String(i + 1), answer: v, around: `${l.before} ____ ${l.after}`.trim() }); }); const t = f.filter((x) => x.type === 'box' && R.data.fields[x.k]).map(boxLabel); if (t.length) items.push({ n: 'x', answer: `ticked: ${t.join(', ')}`, ticks: t }); }
  if (type === 'match' || type === 'order') for (const [n, v] of Object.entries(d.items || {})) if (String(v).trim()) items.push({ n, answer: String(v).trim() });
  if ((d.text || '').trim()) items.push({ n: 'text', answer: d.text.trim() });
  return { items, d };
}
/** Order of trust: the learner's official answer key, then AI, then the learner's own judgement. Always labelled. */
async function check(e) {
  const out = $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-out]`), { items, d } = collect(e), pic = R.ink.picture(e.y0, e.y1, R.aspect);
  if (!items.length && !pic) { out.innerHTML = '<div class="note warn small">Nothing to check yet. Type on the lines, fill in the form here or write by hand on the page.</div>'; return; }
  if (pic && R.status.enabled && !d.confirmed) {
    out.innerHTML = loading('Reading your handwriting…');
    try { const r = await api('POST', '/api/ai/read', { image: pic }); if (r.text || r.unclear.length) { d.read = r.text; d.confirmed = true; touch(); drawExercises(); $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-out]`).innerHTML = `<div class="note small"><b>Is this what you wrote?</b> Correct the recognised text above if needed${r.unclear.length ? ` (unsure: ${esc(r.unclear.join(', '))})` : ''}, then press Check again.</div>`; return; } } catch (er) { out.innerHTML = `<div class="note bad small">${esc(er.message)}</div>`; if (!items.length) return; }
  }
  const all = [...items, ...(d.read && d.read.trim() ? [{ n: 'hand', answer: d.read.trim() }] : [])];
  const key = d.key ? parseKey(d.key) : null, hit = (x) => key[x.n] !== undefined || !!x.ticks, matched = key ? all.filter(hit).length : 0, objective = matched && (matched === all.length || !R.status.enabled);
  if (objective) {
    const res = { items: all.map((x) => { if (!hit(x)) return { n: x.n, given: x.answer, verdict: 'unclear', corrected: '', errors: [], explanation_en: 'This part is not in the answer key. Compare it with the solution yourself.', explanation_bn: 'এই অংশটি উত্তরমালায় নেই। সমাধানের সাথে নিজে মিলিয়ে দেখুন।' }; if (x.ticks) { const want = Object.values(key).join(', '), ok = compareAnswer(x.ticks.join(', '), want); return { n: x.n, given: x.answer, verdict: ok.correct ? 'correct' : 'wrong', corrected: want, errors: [], explanation_en: ok.correct ? 'Correct.' : 'Compare your ticks with the solution.', explanation_bn: ok.correct ? 'সঠিক।' : 'সমাধানের সাথে মিলিয়ে দেখুন।' }; } const c = compareAnswer(x.answer, key[x.n]); return { n: x.n, given: x.answer, verdict: c.correct ? 'correct' : c.type === 'spelling' ? 'partly' : 'wrong', corrected: c.answer, errors: c.correct ? [] : [{ type: c.type, en: c.en, bn: c.bn }], explanation_en: c.en, explanation_bn: c.bn }; }) };
    await store(e, all, res, 'official', !!pic); return;
  }
  if (R.status.enabled) {
    out.innerHTML = loading('Checking your answer…');
    try { const r = await api('POST', '/api/ai/grade', { instruction: e.title, context: contextOf(e), items: all.map((x) => ({ n: x.n, answer: x.around ? `${x.answer}   (in: ${x.around})` : x.answer })), official: d.key || '' }); r.items.forEach((x) => { const o = all.find((q) => q.n === x.n); if (o) x.given = o.answer; }); await store(e, all, r, r.basis === 'official' ? 'official+ai' : 'ai', !!pic); } catch (er) { out.innerHTML = `<div class="note bad small">${esc(er.message)} Your answers are saved.</div>`; }
    return;
  }
  selfCheck(e, all.length ? all : [{ n: 'hand', answer: '(handwritten on the page)' }], out, !!pic);
}
function selfCheck(e, items, out, hasDrawing) {
  const k = exData(e.id).key;
  out.innerHTML = `<div class="note small"><b>Check it yourself.</b> ${k ? `Your solution for ${esc(e.id)} has no numbers that match these answers, so compare them here:<pre lang="de">${esc(k)}</pre>` : `There is no answer key for ${esc(e.id)} yet and the site’s AI is not switched on, so nothing is judged automatically. <button class="link" data-addkey>Add the official solution</button>`}</div>
    ${items.map((x, i) => `<div class="selfr" data-i="${i}"><span class="n">${esc(x.n)}</span><span class="grow" lang="de">${esc(x.answer)}</span><label><input type="radio" name="s${i}" value="correct"> right</label><label><input type="radio" name="s${i}" value="wrong"> wrong</label><input class="fixed hidden" type="text" lang="de" placeholder="correct answer"></div>`).join('')}<button class="btn small primary" data-self>Save</button>`;
  const ak = $('[data-addkey]', out); if (ak) ak.onclick = () => solution(e);
  $$('.selfr', out).forEach((r) => r.addEventListener('change', () => { $('.fixed', r).classList.toggle('hidden', $('input:checked', r)?.value !== 'wrong'); }));
  $('[data-self]', out).onclick = async () => {
    const rows = $$('.selfr', out).map((r, i) => ({ v: $('input:checked', r)?.value, fixed: $('.fixed', r).value.trim(), x: items[i] }));
    if (rows.some((r) => !r.v)) { toast('Mark each answer as right or wrong first.'); return; }
    await store(e, items, { items: rows.map((r) => ({ n: r.x.n, given: r.x.answer, verdict: r.v, corrected: r.v === 'wrong' ? r.fixed : r.x.answer, errors: [], explanation_en: r.v === 'wrong' ? 'You marked this as wrong.' : 'You marked this as right.', explanation_bn: r.v === 'wrong' ? 'আপনি এটিকে ভুল চিহ্নিত করেছেন।' : 'আপনি এটিকে ঠিক চিহ্নিত করেছেন।' })) }, 'self', hasDrawing);
  };
}
const BASIS = { official: ['good', 'Checked with your official answer key'], 'official+ai': ['good', 'Official answer key, explained by AI'], ai: ['warn', 'AI-suggested: there is no official key here, so it can be wrong'], self: ['', 'Checked by you'] };
const VERDICT = { correct: ['good', 'check', 'right'], partly: ['warn', 'pen', 'almost'], wrong: ['bad', 'x', 'not yet'], unclear: ['', 'eye', 'cannot be judged for sure'] };
function resultHtml(r, basis, items = []) {
  if (!r || !r.items) return items.map((x) => `<div class="small" lang="de">${esc(x.n)}: ${esc(x.answer)}</div>`).join('');
  const b = BASIS[basis] || BASIS.self;
  return `<div class="res"><span class="pill ${b[0]}">${esc(b[1])}</span>${r.items.map((x) => { const v = VERDICT[x.verdict] || VERDICT.unclear; return `<div class="ri ${v[0]}"><div class="row"><span class="pill ${v[0]}">${icon(v[1], 12)} ${v[2]}</span><b>${esc(x.n === 'text' ? 'Text' : x.n === 'hand' ? 'Handwriting' : x.n === 'x' ? 'Boxes' : x.n)}</b><span lang="de" class="${x.verdict === 'correct' ? '' : 'given'}">${esc(x.given)}</span>${x.confidence === 'low' ? '<span class="pill warn">AI is not sure</span>' : ''}</div>
    ${x.verdict !== 'correct' && x.corrected ? `<div>${icon('right', 13)} <b lang="de">${esc(x.corrected)}</b>${x.also_accepted && x.also_accepted.length ? ` <span class="muted small" lang="de">also: ${esc(x.also_accepted.join(' / '))}</span>` : ''}</div>` : ''}
    ${(x.errors || []).map((q) => `<span class="pill">${esc(q.type)}</span>`).join(' ')}<p class="small">${esc(x.explanation_en || '')}</p><p class="small" lang="bn">${esc(x.explanation_bn || '')}</p></div>`; }).join('')}
    ${r.overall_en ? `<p class="small"><b>Overall</b> ${esc(r.overall_en)}<br><span lang="bn">${esc(r.overall_bn || '')}</span></p>` : ''}</div>`;
}
async function store(e, items, result, basis, hasDrawing) {
  const id = uid(), sub = { id, book: R.book, page: R.page, exercise: e.id, items, result, basis, hasDrawing }, src = R.book === 'kb' ? 'kursbuch' : 'uebungsbuch';
  try {
    await api('POST', '/api/submissions', sub); R.subs.push({ ...sub, at: new Date().toISOString() });
    const bad = result.items.filter((x) => ['wrong', 'partly'].includes(x.verdict));
    for (const x of bad) await api('POST', '/api/mistakes', { ref: `${R.book}:${R.page}:${e.id}:${id}:${x.n}`, group: `${R.book}:${R.page}:${e.id}:${x.n}`, source: src, book: R.book, page: R.page, exercise: e.id, chapter: chapterOfPage(R.book, R.page), kind: e.kind, question: e.title, cue: (items.find((q) => q.n === x.n) || {}).around || contextOf(e).slice(0, 600), given: x.given, correct: x.corrected, explanation: x.explanation_en, explanationBn: x.explanation_bn, basis, topic: result.topic || '', errorTypes: (x.errors || []).map((q) => q.type) });
    exData(e.id).confirmed = false; touch(); R.open = e.id; drawExercises();
    $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-out]`).innerHTML = resultHtml(result, basis, items) + (bad.length ? `<p class="small muted">${bad.length} answer${bad.length === 1 ? '' : 's'} added to your <a href="#/mistakes">mistake log</a>. Change your answer and check again whenever you like; every attempt is kept.</p>` : '');
    if (!bad.length && result.items.every((x) => x.verdict === 'correct')) xpPop('Richtig!', $('#pbody'));
  } catch (er) { $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-out]`).innerHTML = `<div class="note bad small">Not saved: ${esc(er.message)}. Your answers are still here, please try again.</div>`; }
}

// ================================================================== official answer key (from the learner's own Klett download)
async function solution(e) {
  const out = $(`.exc[data-ex="${CSS.escape(e.id)}"] [data-out]`), d = exData(e.id), tried = R.subs.some((s) => s.exercise === e.id);
  if (d.key) { if (!tried && !confirm('You have not checked an answer yet. Show the solution anyway?')) return; out.innerHTML = `<div class="note good small"><b>Official solution (your key)</b><pre lang="de">${esc(d.key)}</pre><button class="link" data-edit>Change</button></div>`; $('[data-edit]', out).onclick = () => { const k = d.key; d.key = ''; solution(e).then(() => { $('[data-key]', out).value = k; }); }; return; }
  const lib = await idb.get('misc', `key:${R.book}`).catch(() => null), found = lib && findKey(lib.text, chapterOfPage(R.book, R.page), e.id);
  out.innerHTML = `<div class="note small"><b>Official solution for ${esc(e.id)}</b><p>Klett offers the solutions as a PDF to registered users: <a href="https://www.klett-sprachen.de/netzwerk-neu/medienA1" target="_blank" rel="noopener">Klett download page</a>. ${lib ? '' : 'Add that PDF once and this site finds the right place for every exercise.'}</p>
    ${found ? `<p>Found in your solutions PDF. Is this exercise ${esc(e.id)}?</p>` : lib ? '<p>This exercise was not found in your solutions PDF. You can type or paste the solution.</p>' : ''}
    <textarea data-key rows="4" lang="de" placeholder="1 heißen  2 wohnen  3 …">${esc(found || '')}</textarea>
    <div class="row"><button class="btn small primary" data-use>${found ? 'Yes, use it' : 'Save solution'}</button><label class="btn small soft">Add solutions PDF<input type="file" accept="application/pdf" data-pdf hidden></label></div></div>`;
  $('[data-use]', out).onclick = () => { const v = $('[data-key]', out).value.trim(); if (!v) return; d.key = v; touch(); out.innerHTML = '<div class="note good small">Saved. “Check” now uses this official solution.</div>'; };
  $('[data-pdf]', out).onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; out.innerHTML = loading('Reading the solutions PDF…'); try { const text = await pdfText(f); if (text.replace(/\s/g, '').length < 200) throw new Error('it contains no readable text'); await idb.put('misc', `key:${R.book}`, { name: f.name, text }); solution(e); } catch (er) { out.innerHTML = `<div class="note bad small">The solutions could not be read: ${esc(er.message)}.</div>`; } };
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

// ================================================================== saving, finishing, options
function touch() { R.dirty = true; const s = $('#rsave'); if (s) s.textContent = 'Saving…'; clearTimeout(R.saveT); R.saveT = setTimeout(save, 900); idb.put('drafts', `${R.book}:${R.page}`, { rev: R.revs[`${R.book}:${R.page}`] || 0, data: R.data }).catch(() => {}); }
let saving = Promise.resolve();
function save() {
  const b = R.book, p = R.page, data = R.data; R.dirty = false; clearTimeout(R.saveT);
  const label = (h) => { if (R.page === p && R.book === b && $('#rsave')) $('#rsave').innerHTML = h; };
  saving = saving.then(async () => {
    try { const r = await api('PUT', `/api/books/${b}/${p}`, { data, rev: R.revs[`${b}:${p}`] || 0 }); R.revs[`${b}:${p}`] = r.rev; await idb.del('drafts', `${b}:${p}`).catch(() => {}); if (!R.dirty) { label(`${icon('check', 13)} Saved`); clearTimeout(R.savedT); R.savedT = setTimeout(() => { if (!R.dirty) label(''); }, 4000); } } catch (e) {
      if (e.status === 409) { label('<span style="color:var(--bad)">Changed on another device</span>'); toast('This page was changed on another device. <button class="link" data-reload>Load the newer version</button>', 8000); } else { R.dirty = true; label('<span style="color:var(--bad)">Not saved yet, will retry</span>'); clearTimeout(R.saveT); R.saveT = setTimeout(() => R.dirty && save(), 6000); }
    }
  });
  return saving;
}
function doneButton() { const b = $('#pdone'); if (!b) return; const on = !!R.doneAt; b.classList.toggle('is-done', on); b.innerHTML = `${icon('check', 15)} <span>${on ? 'Page finished' : 'I finished this page'}</span>`; b.setAttribute('aria-label', on ? 'Page finished' : 'I finished this page'); b.title = on ? 'Page finished' : 'I finished this page'; b.setAttribute('aria-pressed', on); }
async function finishPage() {
  const done = !R.doneAt;
  try { await api('PUT', `/api/books/${R.book}/${R.page}/done`, { done }); R.doneAt = done ? new Date().toISOString() : null; app.plan = null; doneButton(); if (done) { toast(`${icon('check', 15)} Page ${R.page} finished. It counts in your plan and calendar.`); } } catch (e) { toast(esc(e.message)); }
}
/** Leaves the page and lets the learner choose another PDF. The one in use stays until then. */
const change = () => { location.hash = `#/${route(R.book)}?change=1&p=${R.page}`; };
function options() {
  const old = $('.menu'); if (old) { old.remove(); return; }
  const m = document.createElement('div'); m.className = 'menu card'; m.innerHTML = (pack() ? `<b>${esc(R.file.name)}</b><span class="muted small">${R.pdf.numPages} pages, attached to your account</span><button data-o="clear">${icon('eraser', 15)} Clear my drawing on this page</button>` : `<b class="fname">${esc(R.file.name)}</b><span class="muted small">${mb(R.file.size)}, on this device only</span>
    <button data-o="change">${icon('library', 15)} Change this PDF</button><button data-o="all">${icon('layers', 15)} Read all pages now</button><button data-o="shift">${icon('sync', 15)} Page numbers do not match</button><button data-o="clear">${icon('eraser', 15)} Clear my drawing on this page</button><button data-o="remove">${icon('x', 15)} Remove this PDF from the device</button><div class="small muted" id="allp"></div>`)
    + `<fieldset class="mlook"><legend>While reading</legend>${[['hide', 'Hide the menus by themselves'], ...(small() ? [['list', 'Open the word list when I tap a word'], ['two', 'Two lines of meaning while reading aloud']] : [])].map(([k, t]) => `<label><input type="checkbox" data-look="${k}" ${look[k] ? 'checked' : ''}> <span>${t}</span></label>`).join('')}</fieldset>`;
  m.onchange = (ev) => { const k = ev.target.dataset.look; if (k) { setLook(k, ev.target.checked); if (k === 'two') drawDuo(); } };
  $('.rtabs').append(m); const off = (ev) => { if (!m.contains(ev.target) && !ev.target.closest('#pmenu')) { m.remove(); document.removeEventListener('pointerdown', off); } }; setTimeout(() => document.addEventListener('pointerdown', off));
  m.onclick = async (ev) => {
    const o = ev.target.closest('[data-o]')?.dataset.o; if (!o) return;
    if (o === 'change') { change(); return; }
    if (o === 'shift') { const n = Number(prompt(`Which page number is printed on the page you see now? (The site thinks ${R.page}.)`, R.page)); if (Number.isInteger(n) && n > 0) { R.file = { ...R.file, offset: pdfPage(R.page) - n }; await idb.put('books', R.book, R.file); m.remove(); show(n); } }
    if (o === 'clear' && confirm('Erase everything you drew on this page? You can undo this in Draw mode.')) { R.ink.snapshot(); R.ink.s = []; R.ink.draw(); R.data.ink = []; touch(); m.remove(); }
    if (o === 'remove' && confirm('Remove the PDF from this device? Your answers, drawings and progress stay in your account.')) { await idb.del('books', R.book); await forgetPages(R.file.fp); R.pdf = null; location.hash = `#/${route(R.book)}?t=${Date.now()}`; }
    if (o === 'all') {
      const { first, last } = B(), pages = Array.from({ length: last - first + 1 }, (_, i) => first + i); let n = 0; const l = $('#allp'); ev.target.closest('button').disabled = true;
      for (const p of pages) readPage(R.file, R.pdf, pdfPage(p), { urgent: false }).then(() => { n++; if (l.isConnected) l.textContent = n === pages.length ? 'All pages are ready.' : `Read ${n} of ${pages.length} pages. You can keep studying.`; }).catch(() => {});
      l.textContent = 'Starting…';
    }
  };
}
async function audio(id) {
  V.pause();
  const e = R.pg.exercises.find((x) => x.id === id), { openTrack } = await import('./listening.js');
  openTrack({ book: R.book, page: R.page, chapter: chapterOfPage(R.book, R.page), exercise: id, title: e ? e.title : '', tracks: e ? e.tracks : [], text: e ? R.pg.sentences.filter((s) => R.pg.exercises[s.ex] === e).map((s) => s.text) : [] });
}
export const readerState = R; // read-only access for tests in the browser
