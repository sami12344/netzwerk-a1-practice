import { resolveRange, blocks, nextRange, evaluate, headword, pad, MODE_LABEL, TOTAL_ENTRIES } from './engine.js';

const $ = (sel, root = document) => root.querySelector(sel);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = { config: null, user: null, vocab: null, byId: new Map(), gsiReady: false };

// ------------------------------------------------------------------ API
async function api(method, url, body) {
  const res = await fetch(url, {
    method, credentials: 'same-origin', keepalive: method !== 'GET' && JSON.stringify(body || {}).length < 60000,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) { const err = new Error((data && data.error) || res.statusText); err.status = res.status; throw err; }
  return data;
}

// ------------------------------------------------------------------ audio
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.startsWith('de'));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function listen(entry) {
  const a = new Audio(entry.audio);
  let fell = false;
  const fallback = () => { if (!fell) { fell = true; speak(entry.spoken); } };
  a.addEventListener('error', fallback);
  a.play().catch(fallback);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-listen]');
  if (b) { ev.preventDefault(); const e = app.byId.get(Number(b.dataset.listen)); if (e) listen(e); }
});

// ------------------------------------------------------------------ rendering helpers
function cardHtml(e, { hideNumber = false } = {}) {
  const [first, ...rest] = e.de.split('\n');
  return `<article class="vcard">
    <div class="row" style="justify-content:space-between">
      <div>${hideNumber ? '' : `<span class="num">${pad(e.id)}</span>`}<span class="ref">p.${e.page} · ${e.pos} · Kap. ${e.chapter} · ${esc(e.exercise || e.part)}</span></div>
      <button class="listen" data-listen="${e.id}" aria-label="Listen to ${esc(e.spoken)}">🔊 Listen</button>
    </div>
    <div class="de">${esc(first)}${rest.length ? `<br><small>${esc(rest.join(' · '))}</small>` : ''}</div>
    <div class="field"><b>SAY</b>${esc(e.pron)}</div>
    <div class="field bn"><b>BN</b><span class="bn">${esc(e.bn)}</span></div>
    <div class="field"><b>EN</b>${esc(e.en)}</div>
    <div class="field muted"><b>USE</b>${esc(e.ctx)}</div>
    <div class="ex" lang="de">${esc(e.ex)}</div>
  </article>`;
}
function setActiveNav() {
  const h = location.hash || '#/';
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === h || (h.startsWith('#/attempt') && a.getAttribute('href') === '#/test')));
}
const fmtDate = (s) => s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
function scoreText(o, w) {
  const parts = [];
  if (o && o.total) parts.push(`${o.earned}/${o.total} (${o.pct}%)`);
  if (w && w.count) parts.push(`writing ${w.points}/${w.possible} self-assessed`);
  return parts.join(' · ') || '—';
}

// ------------------------------------------------------------------ auth
function renderUserbox() {
  const box = $('#userbox');
  $('#nav').hidden = !app.user;
  if (!app.user) { box.innerHTML = ''; return; }
  box.innerHTML = `${app.user.admin ? '<a href="#/admin" style="color:#fff">Owner</a>' : ''}${app.user.picture ? `<img src="${esc(app.user.picture)}" alt="">` : ''}<span>${esc(app.user.name || app.user.email || 'Learner')}</span>
    <button class="btn small ghost" id="signout" style="color:#fff;border-color:rgba(255,255,255,.5)">Sign out</button>`;
  $('#signout').onclick = async () => {
    await api('POST', '/api/auth/logout').catch(() => {});
    try { window.google && google.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
    app.user = null; app.vocab = null; app.byId.clear();
    renderUserbox(); location.hash = '#/'; route();
  };
}
function setVocab(v) {
  app.vocab = v;
  app.byId = new Map(v.map((x) => [x.id, x]));
  app.vocabMissing = false;
}
async function afterSignIn(user) {
  app.user = user;
  renderUserbox();
  if (!app.vocab) {
    try { setVocab(await api('GET', '/api/vocab')); }
    catch (e) { if (e.status === 503) app.vocabMissing = true; else throw e; }
  }
  route();
}
function renderMissing() {
  view.innerHTML = `<div class="panel" style="max-width:640px;margin:24px auto"><h1>Almost ready</h1>
    <p>The vocabulary dataset has not been uploaded to this site yet. It is kept out of the public code repository because it comes from the copyrighted Klett glossary.</p>
    ${app.user.admin ? '<p><a class="btn" href="#/admin">Upload the vocabulary now</a></p>' : '<p class="muted">Please ask the site owner to upload it, then reload this page.</p>'}</div>`;
}
function renderAdmin() {
  if (!app.user.admin) { view.innerHTML = '<p class="error">Only the site owner can open this page.</p>'; return; }
  view.innerHTML = `<h1>Owner: vocabulary dataset</h1><div class="panel">
    <p>${app.vocab ? `Loaded: <b>${app.vocab.length}</b> entries.` : 'No vocabulary loaded yet.'} Upload <code>vocab.json</code> (array of entries with ids 1, 2, 3 … in order) to store it in this site's private database.</p>
    <div class="row"><input type="file" id="vfile" accept=".json,application/json"><button class="btn" id="vup">Upload</button></div><p id="vmsg"></p></div>`;
  $('#vup').onclick = async () => {
    const f = $('#vfile').files[0];
    if (!f) { $('#vmsg').innerHTML = '<span class="error">Choose the vocab.json file first.</span>'; return; }
    $('#vup').disabled = true; $('#vmsg').textContent = 'Uploading…';
    try {
      const data = JSON.parse(await f.text());
      const r = await api('POST', '/api/admin/vocab', data);
      setVocab(data);
      $('#vmsg').innerHTML = `<span class="ok">Uploaded ${r.entries} entries. <a href="#/">Go to your progress</a></span>`;
    } catch (e) { $('#vmsg').innerHTML = `<span class="error">${esc(e.message)}</span>`; }
    $('#vup').disabled = false;
  };
}
function renderLanding() {
  view.innerHTML = `<div class="panel" style="max-width:640px;margin:24px auto">
    <h1>Learn all 1,976 Netzwerk A1 words</h1>
    <p>Study every glossary entry with its article, plural, English-spelling pronunciation, <span class="bn">বাংলা অর্থ</span>, English meaning, usage note, example sentence and audio. Take tests by number range and keep your history on any device.</p>
    <p class="muted">Sign in with Google so your tests and progress are saved to your account.</p>
    <div id="gsi-btn" style="min-height:44px"></div>
    <div id="gsi-msg" class="muted"></div>
    ${app.config.devLogin ? `<hr><p class="warnbox">Local test mode is on (ALLOW_DEV_LOGIN=1). Use a test name instead of Google:</p>
      <div class="row"><input type="text" id="devname" placeholder="test learner name" value="learner1"><button class="btn secondary" id="devgo">Sign in for testing</button></div>` : ''}
  </div>`;
  if (app.config.devLogin) {
    $('#devgo').onclick = async () => {
      try { const r = await api('POST', '/api/auth/dev-login', { name: $('#devname').value }); afterSignIn(r.user); }
      catch (e) { $('#gsi-msg').innerHTML = `<p class="error">${esc(e.message)}</p>`; }
    };
  }
  mountGoogleButton();
}
function mountGoogleButton(tries = 0) {
  const el = $('#gsi-btn');
  if (!el) return;
  if (!app.config.googleClientId) { $('#gsi-msg').textContent = 'Google sign-in is not configured on this server yet (GOOGLE_CLIENT_ID).'; return; }
  if (!window.google || !google.accounts || !google.accounts.id) {
    if (tries < 50) setTimeout(() => mountGoogleButton(tries + 1), 200);
    else $('#gsi-msg').textContent = 'Could not load Google sign-in. Check your connection or content blockers.';
    return;
  }
  if (!app.gsiReady) {
    google.accounts.id.initialize({
      client_id: app.config.googleClientId, auto_select: false, cancel_on_tap_outside: true,
      callback: async (resp) => {
        try { const r = await api('POST', '/api/auth/google', { credential: resp.credential }); afterSignIn(r.user); }
        catch (e) { const m = $('#gsi-msg'); if (m) m.innerHTML = `<p class="error">${esc(e.message)}</p>`; }
      },
    });
    app.gsiReady = true;
  }
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill' });
}

// ------------------------------------------------------------------ dashboard
async function renderDashboard() {
  view.innerHTML = '<p class="muted">Loading your progress…</p>';
  const d = await api('GET', '/api/dashboard');
  const resume = d.inProgress.map((a) => `<div class="row warnbox" style="margin-bottom:6px">Unfinished test: words ${a.from}–${a.to}, ${MODE_LABEL[a.mode]} (saved ${fmtDate(a.updatedAt)})
      <a class="btn small" href="#/attempt/${a.id}">Resume</a></div>`).join('');
  const ch = d.chapters.map((c) => `<tr><td><b>Kap. ${c.chapter}</b> ${esc(c.title)}<div class="muted">${pad(c.first)}–${pad(c.last)}</div></td>
      <td style="min-width:150px">${c.practised}/${c.total} practised<div class="bar"><i style="width:${(100 * c.practised / c.total).toFixed(1)}%"></i></div></td>
      <td style="min-width:150px">${c.learned}/${c.total} learned<div class="bar learned"><i style="width:${(100 * c.learned / c.total).toFixed(1)}%"></i></div></td></tr>`).join('');
  const hist = d.history.map((h) => `<tr><td>${fmtDate(h.finishedAt)}</td><td>${h.from}–${h.to}</td><td>${MODE_LABEL[h.mode]}${h.retryOf ? ' <span class="badge">retry</span>' : ''}</td>
      <td>${scoreText(h.objective, h.writing)}${h.writing && h.writing.count ? ' <span class="badge warn">self-rated</span>' : ''}</td><td><a href="#/result/${h.id}">Review</a></td></tr>`).join('');
  view.innerHTML = `<h1>Your progress</h1>
    ${resume}
    <div class="tiles">
      <div class="tile"><div class="big">${d.testsCompleted}</div><div class="lbl">tests completed</div></div>
      <div class="tile"><div class="big">${d.practised}<span class="muted" style="font-size:18px"> / ${d.total.toLocaleString()}</span></div><div class="lbl">entries practised</div><div class="bar"><i style="width:${(100 * d.practised / d.total).toFixed(2)}%"></i></div></div>
      <div class="tile"><div class="big">${d.learned}<span class="muted" style="font-size:18px"> / ${d.total.toLocaleString()}</span></div><div class="lbl">entries learned</div><div class="bar learned"><i style="width:${(100 * d.learned / d.total).toFixed(2)}%"></i></div></div>
      <div class="tile"><div class="lbl">Next range to practise</div><div class="big" style="font-size:24px">${d.next ? `${d.next.from}–${d.next.to}` : 'All practised!'}</div>
        ${d.next ? `<a class="btn small" href="#/test?from=${d.next.from}&to=${d.next.to}">Set up this test</a>` : '<a class="btn small" href="#/test">Review a range</a>'}</div>
    </div>
    <p class="muted" style="font-size:14px"><b>Practised</b>: you answered or revealed the entry in a completed test (untouched skips stay new). <b>Learned</b>: ${esc(d.learnedRule)}</p>
    <h2>Chapter progress</h2><div class="panel" style="overflow-x:auto"><table class="list">${ch}</table></div>
    <h2>Test history</h2><div class="panel" style="overflow-x:auto">${hist ? `<table class="list"><tr><th>Finished</th><th>Words</th><th>Format</th><th>Score</th><th></th></tr>${hist}</table>` : '<p class="muted">No completed tests yet. <a href="#/test">Start your first test</a>.</p>'}</div>`;
}

// ------------------------------------------------------------------ study
function renderStudy(params) {
  const from = Number(params.get('from') || 1), to = Number(params.get('to') || 30);
  const r = resolveRange({ from, to });
  view.innerHTML = `<h1>Study cards</h1>
    <div class="panel"><div class="row">
      <label class="inline">From <input type="number" id="sf" min="1" max="${TOTAL_ENTRIES}" value="${r.ok ? r.from : 1}"></label>
      <label class="inline">To <input type="number" id="st" min="1" max="${TOTAL_ENTRIES}" value="${r.ok ? r.to : 30}"></label>
      <select id="sch"><option value="">Jump to chapter…</option>${[...new Set(app.vocab.map((v) => v.chapter))].map((c) => {
        const xs = app.vocab.filter((v) => v.chapter === c); return `<option value="${xs[0].id}-${xs[xs.length - 1].id}">Kapitel ${c}: ${esc(xs[0].chapter_title)} (${xs[0].id}–${xs[xs.length - 1].id})</option>`; }).join('')}</select>
      <button class="btn" id="sgo">Show</button>
      <input type="text" id="sq" placeholder="Search German, Bengali or English" style="flex:1;min-width:200px">
    </div><div id="smsg"></div></div>
    <div id="scards" class="cards"></div>`;
  const show = (list) => { $('#scards').innerHTML = list.slice(0, 300).map((e) => cardHtml(e)).join('') + (list.length > 300 ? `<p class="muted">Showing the first 300 of ${list.length}.</p>` : ''); };
  if (r.ok) show(app.vocab.filter((v) => v.id >= r.from && v.id <= r.to)); else $('#smsg').innerHTML = `<p class="error">${esc(r.error)}</p>`;
  $('#sgo').onclick = () => { location.hash = `#/study?from=${$('#sf').value}&to=${$('#st').value}`; };
  $('#sch').onchange = (ev) => { if (ev.target.value) { const [a, b] = ev.target.value.split('-'); location.hash = `#/study?from=${a}&to=${b}`; } };
  $('#sq').oninput = (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    if (q.length < 2) { if (r.ok) show(app.vocab.filter((v) => v.id >= r.from && v.id <= r.to)); return; }
    show(app.vocab.filter((v) => (v.de + ' ' + v.en + ' ' + v.bn + ' ' + v.ex + ' ' + v.id).toLowerCase().includes(q)));
  };
}

// ------------------------------------------------------------------ test setup
async function renderSetup(params) {
  const pf = params.get('from'), pt = params.get('to');
  let inProg = [];
  try { inProg = await api('GET', '/api/attempts?status=in_progress'); } catch { /* ignore */ }
  const bl = blocks(30);
  view.innerHTML = `<h1>New test</h1>
    ${inProg.map((a) => `<div class="row warnbox" style="margin-bottom:6px">Unfinished: words ${a.from}–${a.to}, ${MODE_LABEL[a.mode]}, ${a.answered}/${a.questionCount} answered
      <a class="btn small" href="#/attempt/${a.id}">Resume</a><button class="btn small danger" data-discard="${a.id}">Discard</button></div>`).join('')}
    <div class="panel">
      <h2 style="margin-top:0">1. Choose the words</h2>
      <div class="grid2">
        <div><label class="inline"><input type="radio" name="rt" value="ft" checked> <b>From word … To word …</b></label>
          <div class="row" style="margin-top:6px"><label class="inline">From <input type="number" id="rf" min="1" max="${TOTAL_ENTRIES}" value="${pf || 1}"></label>
          <label class="inline">To <input type="number" id="rto" min="1" max="${TOTAL_ENTRIES}" value="${pt || 30}"></label></div></div>
        <div><label class="inline"><input type="radio" name="rt" value="sc"> <b>Starting word … Number of words …</b></label>
          <div class="row" style="margin-top:6px"><label class="inline">Start <input type="number" id="rs" min="1" max="${TOTAL_ENTRIES}" value="${pf || 1}"></label>
          <label class="inline">Words <input type="number" id="rc" min="1" value="${pf && pt ? Number(pt) - Number(pf) + 1 : 30}"></label></div></div>
        <div><label class="inline"><input type="radio" name="rt" value="bl"> <b>Block of 30</b></label>
          <div style="margin-top:6px"><select id="rb">${bl.map((b) => `<option value="${b.from}-${b.to}">${b.label}</option>`).join('')}</select></div></div>
      </div>
      <p id="rinfo" style="margin-top:12px"></p>
      <h2>2. Choose the format</h2>
      <div class="grid2">
        ${[['mc', 'Choose a meaning, the German expression or the article from four options.'],
           ['short', 'Type the German (with article for nouns) or the English meaning.'],
           ['writing', 'Write your own German sentence, then compare with a model and self-check.'],
           ['mixed', 'A mix of all three formats across the selected words.']].map(([m, d], i) =>
           `<label class="panel" style="margin:0;cursor:pointer"><input type="radio" name="mode" value="${m}" ${i === 0 ? 'checked' : ''}> <b>${MODE_LABEL[m]}</b><div class="muted" style="font-size:14px">${d}</div></label>`).join('')}
      </div>
      <div class="row" style="margin-top:14px"><button class="btn" id="start">Start test</button><span id="smsg2"></span></div>
    </div>`;
  document.querySelectorAll('[data-discard]').forEach((b) => b.onclick = async () => {
    if (!confirm('Discard this unfinished test? Completed tests are never deleted.')) return;
    await api('DELETE', '/api/attempts/' + b.dataset.discard); renderSetup(params);
  });
  const current = () => {
    const t = document.querySelector('input[name=rt]:checked').value;
    if (t === 'ft') return resolveRange({ from: $('#rf').value, to: $('#rto').value });
    if (t === 'sc') return resolveRange({ start: $('#rs').value, count: $('#rc').value });
    const [f, to] = $('#rb').value.split('-'); return resolveRange({ from: f, to });
  };
  const upd = () => {
    const r = current();
    $('#rinfo').innerHTML = r.ok ? `<span class="ok">Words ${esc(r.label)} → <b>${r.count} question${r.count === 1 ? '' : 's'}</b>, one per word (vocabulary ${pad(r.from)}–${pad(r.to)}).</span>`
      : `<span class="error">${esc(r.error)}</span>`;
    $('#start').disabled = !r.ok;
  };
  view.querySelectorAll('input, select').forEach((el) => { el.addEventListener('input', upd); el.addEventListener('change', upd); });
  ['rf', 'rto'].forEach((id) => $('#' + id).addEventListener('focus', () => { document.querySelector('input[name=rt][value=ft]').checked = true; upd(); }));
  ['rs', 'rc'].forEach((id) => $('#' + id).addEventListener('focus', () => { document.querySelector('input[name=rt][value=sc]').checked = true; upd(); }));
  $('#rb').addEventListener('focus', () => { document.querySelector('input[name=rt][value=bl]').checked = true; upd(); });
  upd();
  $('#start').onclick = async () => {
    const r = current(); if (!r.ok) return;
    $('#start').disabled = true;
    try {
      const a = await api('POST', '/api/attempts', { range: { from: r.from, to: r.to }, mode: document.querySelector('input[name=mode]:checked').value });
      location.hash = '#/attempt/' + a.id;
    } catch (e) { $('#smsg2').innerHTML = `<span class="error">${esc(e.message)}</span>`; $('#start').disabled = false; }
  };
}

// ------------------------------------------------------------------ taking a test
const T = { a: null, cur: 0, state: {}, saveTimer: null, saving: false, dirty: false, finishing: false };

function qs(i) { return (T.state[i] ||= {}); }
function scheduleSave() {
  T.dirty = true;
  const el = $('#savestate'); if (el) el.textContent = 'Saving…';
  clearTimeout(T.saveTimer);
  T.saveTimer = setTimeout(saveNow, 300);
}
async function saveNow() {
  if (!T.a || T.a.status !== 'in_progress' || T.saving) return;
  T.saving = true; T.dirty = false;
  try {
    await api('PUT', `/api/attempts/${T.a.id}/state`, { state: T.state });
    const el = $('#savestate'); if (el) el.textContent = T.dirty ? 'Saving…' : 'Saved ✓';
  } catch (e) {
    const el = $('#savestate'); if (el) el.innerHTML = `<span class="error">Not saved: ${esc(e.message)}</span>`;
  } finally {
    T.saving = false;
    if (T.dirty) scheduleSave();
  }
}
window.addEventListener('beforeunload', () => { if (T.dirty && T.a) { clearTimeout(T.saveTimer); saveNow(); } });

async function renderAttempt(id) {
  view.innerHTML = '<p class="muted">Loading test…</p>';
  const a = await api('GET', '/api/attempts/' + id);
  if (a.status === 'completed') { location.hash = '#/result/' + id; return; }
  T.a = a; T.state = a.state || {}; T.finishing = false;
  const firstOpen = a.questions.findIndex((q) => !(T.state[q.index] && T.state[q.index].first));
  T.cur = firstOpen >= 0 ? firstOpen : 0;
  drawAttempt();
}

function navClass(q) {
  const s = T.state[q.index] || {};
  if (s.assisted) return 'assisted';
  if (s.first) return q.format === 'writing' || s.first.correct ? 'done' : 'wrong';
  return '';
}

function drawAttempt() {
  const a = T.a, q = a.questions[T.cur], e = app.byId.get(q.entryId), s = qs(q.index);
  const answered = a.questions.filter((x) => T.state[x.index] && T.state[x.index].first).length;
  const committed = !!s.first;
  const shown = !!s.shown;
  let cue = '';
  if (q.cueDe) cue += `<div class="cue" lang="de">${esc(q.cueDe)} <button class="listen" data-listen="${e.id}">🔊</button></div>${q.cueExample ? `<div class="hint">Example: <i lang="de">${esc(q.cueExample)}</i></div>` : ''}`;
  if (q.cueBn) cue += `<div class="cue bn">${esc(q.cueBn)}</div><div class="hint">English: ${esc(q.cueEn)}</div>`;
  if (q.cueCtx) cue += `<div class="hint">Context: ${esc(q.cueCtx)}</div>`;
  let body = '';
  const fb = committed ? evaluate(q, e, s.first.value) : null;
  if (q.format === 'mc') {
    body = `<div class="options">${q.options.map((o, i) => {
      let cls = 'opt';
      if (committed && Number(s.first.value) === i) cls += ' chosen ' + (i === q.correctIndex ? 'right' : 'wrongpick');
      if ((shown) && i === q.correctIndex) cls += ' right';
      return `<button class="${cls}" data-opt="${i}" ${q.optionLang === 'bn' ? 'lang="bn"' : q.kind === 'german' || q.kind === 'article' ? 'lang="de"' : ''}><span class="${q.optionLang === 'bn' ? 'bn' : ''}">${String.fromCharCode(65 + i)}. ${esc(o)}</span></button>`;
    }).join('')}</div>`;
  } else if (q.format === 'short') {
    body = `<div class="row"><input type="text" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1;min-width:220px" ${q.kind === 'type-german' ? 'lang="de"' : ''}
        value="${esc(s.latest ?? (committed ? s.first.value : ''))}" placeholder="${q.kind === 'type-german' ? (q.articleRequired ? 'e.g. die Oma' : 'German') : 'English meaning'}">
      <button class="btn" id="check">${committed ? 'Check again (practice)' : 'Check answer'}</button></div>`;
  } else {
    body = `<textarea id="ans" lang="de" placeholder="Schreiben Sie einen Satz …">${esc(s.latest ?? (committed ? s.first.value : ''))}</textarea>
      <div class="row" style="margin-top:6px"><button class="btn" id="check">${committed ? 'Sentence saved ✓ (edit for practice)' : 'Save my sentence'}</button></div>`;
  }
  let status = '';
  if (s.assisted) status = '<p class="warnbox">Assisted: the answer was shown before you answered, so this question earns 0 points. You can still practise it.</p>';
  if (committed && q.format !== 'writing') status += `<p class="${s.first.correct ? 'ok' : 'error'}">First answer: ${esc(q.format === 'mc' ? q.options[Number(s.first.value)] : s.first.value)} — ${esc(fb.feedback)}</p>`;
  if (committed && q.format === 'writing') status += `<p class="ok">Your sentence is saved. Now use <b>Show answer</b> to compare it with a model sentence and rate it.</p>`;
  if (T.practiceMsg && T.practiceMsg.i === q.index) status += `<p class="${T.practiceMsg.ok ? 'ok' : 'error'}">Practice check: ${esc(T.practiceMsg.text)} (your score keeps your first answer)</p>`;
  const reveal = shown ? `<div class="answer"><b>Answer:</b> <span lang="de">${esc(q.format === 'writing' ? 'Model sentence: ' + q.answerText : q.answerText)}</span>
      ${q.format === 'mc' && q.kind !== 'article' ? '' : ''}<div style="margin-top:8px">${cardHtml(e)}</div>
      ${q.format === 'writing' ? `<div class="panel" style="margin-top:8px"><b>Self-check (1 point each)</b> ${committed && !s.assisted ? '' : '<span class="badge warn">not scored: no sentence committed before the answer was shown</span>'}
        <div><label class="inline"><input type="checkbox" data-self="meaning" ${s.self && s.self.meaning ? 'checked' : ''} ${committed ? '' : 'disabled'}> My sentence uses the word with the right meaning</label></div>
        <div><label class="inline"><input type="checkbox" data-self="grammar" ${s.self && s.self.grammar ? 'checked' : ''} ${committed ? '' : 'disabled'}> My sentence is grammatical (verb form, word order, endings)</label></div>
        <div><label class="inline"><input type="checkbox" data-self="usage" ${s.self && s.self.usage ? 'checked' : ''} ${committed ? '' : 'disabled'}> The usage and politeness level fit the situation</label></div>
        <button class="btn small secondary" id="rate" ${committed ? '' : 'disabled'}>${s.self && s.self.rated ? 'Update my rating' : 'Save my rating'}</button>
        ${s.self && s.self.rated ? `<span class="badge">self-assessed ${(s.self.meaning ? 1 : 0) + (s.self.grammar ? 1 : 0) + (s.self.usage ? 1 : 0)}/3</span>` : ''}</div>` : ''}
    </div>` : '';
  view.innerHTML = `<div class="qhead"><span>Words ${a.from}–${a.to} · ${MODE_LABEL[a.mode]}</span><span>${answered}/${a.questions.length} answered · <span id="savestate" class="save">Saved ✓</span></span></div>
    <div class="qnav">${a.questions.map((x, i) => `<button class="${navClass(x)} ${i === T.cur ? 'cur' : ''}" data-go="${i}" title="Question ${i + 1} · ${pad(x.entryId)}">${i + 1}</button>`).join('')}</div>
    <div class="panel">
      <div class="qhead"><span>Question <b>${T.cur + 1}</b> of ${a.questions.length}</span><span class="vno">Vocabulary ${pad(q.entryId)}</span></div>
      <div class="prompt">${esc(q.prompt)}</div>${cue}${body}${status}
      <div class="row" style="margin-top:10px"><button class="btn secondary" id="reveal">${shown ? 'Hide answer' : 'Show answer'}</button>
        ${!committed && !shown ? '<span class="muted" style="font-size:14px">Showing the answer before answering marks this question as assisted.</span>' : ''}</div>
      ${reveal}
    </div>
    <div class="sticky-actions row"><button class="btn ghost" id="prev" ${T.cur === 0 ? 'disabled' : ''}>← Previous</button>
      <button class="btn ghost" id="next" ${T.cur === a.questions.length - 1 ? 'disabled' : ''}>Next →</button>
      <span style="flex:1"></span><button class="btn" id="finish">Finish test</button></div>`;
  wireAttempt(q, e, s);
}

function commit(q, e, value) {
  const s = qs(q.index);
  if (s.first) {
    const ev = evaluate(q, e, value);
    T.practiceMsg = { i: q.index, ok: !!ev.correct, text: ev.feedback };
    s.latest = value; scheduleSave(); drawAttempt(); return;
  }
  if (String(value).trim() === '') return;
  const ev = evaluate(q, e, value);
  s.first = { value, at: new Date().toISOString(), correct: ev.correct };
  s.latest = value;
  if (s.everRevealed) s.assisted = true;
  T.practiceMsg = null;
  scheduleSave(); drawAttempt();
}

function wireAttempt(q, e, s) {
  view.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { T.cur = Number(b.dataset.go); T.practiceMsg = null; drawAttempt(); });
  $('#prev').onclick = () => { if (T.cur > 0) { T.cur--; T.practiceMsg = null; drawAttempt(); } };
  $('#next').onclick = () => { if (T.cur < T.a.questions.length - 1) { T.cur++; T.practiceMsg = null; drawAttempt(); } };
  view.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => commit(q, e, Number(b.dataset.opt)));
  const ans = $('#ans');
  if (ans) {
    ans.addEventListener('input', () => { s.latest = ans.value; scheduleSave(); });
    if (q.format === 'short') ans.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commit(q, e, ans.value); } });
  }
  const chk = $('#check'); if (chk) chk.onclick = () => commit(q, e, ans.value);
  $('#reveal').onclick = () => {
    s.shown = !s.shown;
    if (s.shown) { s.everRevealed = true; if (!s.first) { s.assisted = true; s.revealedBeforeFirst = true; } }
    scheduleSave(); drawAttempt();
  };
  const rate = $('#rate');
  if (rate) rate.onclick = () => {
    const get = (k) => !!view.querySelector(`[data-self=${k}]`).checked;
    s.self = { meaning: get('meaning'), grammar: get('grammar'), usage: get('usage'), rated: true };
    scheduleSave(); drawAttempt();
  };
  $('#finish').onclick = async () => {
    if (T.finishing) return;
    const unanswered = T.a.questions.filter((x) => !(T.state[x.index] && T.state[x.index].first)).length;
    const unrated = T.a.questions.filter((x) => x.format === 'writing' && T.state[x.index] && T.state[x.index].first && !(T.state[x.index].self && T.state[x.index].self.rated)).length;
    let msg = 'Finish this test and save your result?';
    if (unanswered) msg += `\n${unanswered} question(s) have no answer and will count as skipped.`;
    if (unrated) msg += `\n${unrated} writing answer(s) are not self-rated yet.`;
    if (!confirm(msg)) return;
    T.finishing = true; $('#finish').disabled = true;
    clearTimeout(T.saveTimer);
    try {
      const done = await api('POST', `/api/attempts/${T.a.id}/finish`, { state: T.state });
      T.dirty = false; T.a = null;
      location.hash = '#/result/' + done.id;
    } catch (err) { T.finishing = false; $('#finish').disabled = false; alert('Could not finish: ' + err.message); }
  };
}

// ------------------------------------------------------------------ results
async function renderResult(id) {
  view.innerHTML = '<p class="muted">Loading result…</p>';
  const a = await api('GET', '/api/attempts/' + id);
  if (a.status !== 'completed') { location.hash = '#/attempt/' + id; return; }
  const r = a.result, o = r.objective, w = r.writing;
  const nx = nextRange(a.from, a.to);
  const list = r.questions.map((x) => {
    const q = a.questions[x.index], e = app.byId.get(q.entryId), s = a.state[q.index] || {};
    const badge = x.status === 'correct' ? 'good' : x.status === 'wrong' ? 'bad' : x.status.startsWith('self') ? '' : 'warn';
    const given = s.first ? (q.format === 'mc' ? q.options[Number(s.first.value)] : s.first.value) : '—';
    const fb = s.first && q.format !== 'writing' ? evaluate(q, e, s.first.value).feedback : '';
    return `<details class="qres"><summary><b>Q${x.index + 1}</b> <span class="muted">${pad(q.entryId)}</span> <span lang="de">${esc(headword(e).split('\n')[0])}</span>
        <span class="badge ${badge}">${esc(x.status)}</span>${x.format === 'writing' ? '<span class="badge warn">self-assessed</span>' : ''}</summary>
      <div class="prompt" style="font-size:16px">${esc(q.prompt)}</div>
      ${q.cueDe ? `<div lang="de"><b>${esc(q.cueDe)}</b></div>` : ''}${q.cueBn ? `<div class="bn">${esc(q.cueBn)}</div><div class="muted">${esc(q.cueEn)}</div>` : ''}
      ${q.format === 'mc' ? `<ol type="A">${q.options.map((op) => `<li class="${q.optionLang === 'bn' ? 'bn' : ''}">${esc(op)}</li>`).join('')}</ol>` : ''}
      <p>Your first answer: <b>${esc(given)}</b>${fb ? ` — ${esc(fb)}` : ''}${s.assisted ? ' <span class="badge warn">assisted</span>' : ''}</p>
      ${s.latest && s.first && s.latest !== s.first.value && q.format !== 'mc' ? `<p class="muted">Later practice answer: ${esc(s.latest)}</p>` : ''}
      <button class="btn small secondary" data-rv="${x.index}">Show answer</button>
      <div class="answer hidden" id="rv${x.index}"><b>Answer:</b> <span lang="de">${esc(q.format === 'writing' ? 'Model sentence: ' + q.answerText : q.answerText)}</span>${cardHtml(e)}</div>
    </details>`;
  }).join('');
  const objLine = o.total ? `<div class="score">${o.earned} / ${o.total} <span style="font-size:22px">(${o.pct}%)</span></div>
      <div class="muted">Objective questions: 1 point per correct unaided first answer. Wrong: ${o.wrong.length}${o.wrong.length ? ` (Q${o.wrong.join(', Q')})` : ''} · Assisted: ${o.assisted.length}${o.assisted.length ? ` (Q${o.assisted.join(', Q')})` : ''} · Skipped: ${o.skipped.length}${o.skipped.length ? ` (Q${o.skipped.join(', Q')})` : ''}</div>` : '';
  const wLine = w.count ? `<div class="${o.total ? '' : 'score'}" style="${o.total ? 'font-size:20px;font-weight:700;margin-top:10px' : ''}">Writing: ${w.points} / ${w.possible} self-assessed points</div>
      <div class="muted">Self-assessed, not marked by a teacher. Assisted: ${w.assisted.length ? 'Q' + w.assisted.join(', Q') : 'none'} · Skipped: ${w.skipped.length ? 'Q' + w.skipped.join(', Q') : 'none'} · Unrated: ${w.unrated.length ? 'Q' + w.unrated.join(', Q') : 'none'}</div>` : '';
  view.innerHTML = `<h1>Result</h1>
    <div class="panel"><div class="muted">Words ${a.from}–${a.to} · ${MODE_LABEL[a.mode]} · finished ${fmtDate(a.finishedAt)}${a.retryOf ? ' · retry' : ''}</div>${objLine}${wLine}
      <div class="row" style="margin-top:14px"><button class="btn" id="retry">Retry this test</button>
      ${nx ? `<button class="btn secondary" id="cont">Continue with the next words (${nx.from}–${nx.to})</button>` : `<span class="ok">You reached the end of the glossary (#1976).</span><a class="btn secondary" href="#/test">Review a range</a><a class="btn ghost" href="#/test?from=1&to=30">Start again at 1–30</a>`}
      <a class="btn ghost" href="#/">Progress</a></div><p id="rmsg"></p></div>
    <h2>Questions</h2><p class="muted">Open a question to review your response. Answers stay hidden until you press its own Show answer button.</p>${list}`;
  view.querySelectorAll('[data-rv]').forEach((b) => b.onclick = () => {
    const box = $('#rv' + b.dataset.rv); const hid = box.classList.toggle('hidden'); b.textContent = hid ? 'Show answer' : 'Hide answer';
  });
  $('#retry').onclick = async () => {
    $('#retry').disabled = true;
    try { const n = await api('POST', `/api/attempts/${a.id}/retry`); location.hash = '#/attempt/' + n.id; }
    catch (e) { $('#rmsg').innerHTML = `<span class="error">${esc(e.message)}</span>`; $('#retry').disabled = false; }
  };
  const c = $('#cont');
  if (c) c.onclick = async () => {
    c.disabled = true;
    try { const n = await api('POST', '/api/attempts', { range: nx, mode: a.mode }); location.hash = '#/attempt/' + n.id; }
    catch (e) { $('#rmsg').innerHTML = `<span class="error">${esc(e.message)}</span>`; c.disabled = false; }
  };
}

// ------------------------------------------------------------------ router
async function route() {
  setActiveNav();
  if (!app.user) { renderLanding(); return; }
  const h = location.hash || '#/';
  const [path, query] = h.slice(1).split('?');
  const params = new URLSearchParams(query || '');
  try {
    if (path === '/admin') { renderAdmin(); return; }
    if (app.vocabMissing || !app.vocab) { renderMissing(); return; }
    if (path === '/' || path === '') await renderDashboard();
    else if (path === '/study') renderStudy(params);
    else if (path === '/test') await renderSetup(params);
    else if (path.startsWith('/attempt/')) await renderAttempt(path.split('/')[2]);
    else if (path.startsWith('/result/')) await renderResult(path.split('/')[2]);
    else view.innerHTML = '<p>Page not found. <a href="#/">Go to your progress</a>.</p>';
  } catch (e) {
    if (e.status === 401) { app.user = null; renderUserbox(); renderLanding(); return; }
    view.innerHTML = `<p class="error">${esc(e.message)}</p><p><a href="#/">Back to your progress</a></p>`;
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { if (T.dirty) saveNow(); route(); });

(async function init() {
  app.config = await api('GET', '/api/config');
  try { const r = await api('GET', '/api/me'); await afterSignIn(r.user); }
  catch { renderUserbox(); route(); }
})();
