// Daily plan, progress across all areas, and the study calendar.
import { app, $, $$, esc, icon, api, toast, view, loading, dayKey } from './app.js';
import { units, schedule, AREAS, addDays, weekday, diffDays } from './plan-engine.js';

const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const today = () => dayKey(new Date());
const nice = (iso, o = { day: 'numeric', month: 'short' }) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, o);
const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${Math.round(m % 60)} min` : ''}` : `${Math.round(m)} min`);
let month = null, picked = null;

/** Joins what is stored with what was really done: a task is finished when its pages, cards or sets are. */
export async function loadPlan(fresh = false) {
  if (app.plan && !fresh && app.plan.day === today()) return app.plan;
  const [p, cards] = await Promise.all([api('GET', '/api/plan'), app.cards ? app.cards : api('GET', '/api/cards')]); app.cards = cards;
  if (!p.settings) return (app.plan = { day: today(), settings: null, raw: p });
  const all = units({ chapters: app.chapters, areas: p.settings.areas, from: p.settings.from }), state = new Map(), own = [], known = new Set(all.map((u) => u.id));
  const pages = new Map(p.pages.map((x) => [`${x.book}:${x.page}`, x.at])), local = (iso) => dayKey(new Date(iso));
  const status = (id) => { const m = cards.manual[`v:${id}`], a = cards.auto[id]; return m && m.status === 'studied' ? m : m && (!a || m.at >= a.at) ? m : a; };
  for (const t of p.tasks) { const s = { status: t.status, day: t.day, title: t.title, minutes: t.minutes, doneDay: t.doneAt ? local(t.doneAt) : null }; if (known.has(t.id)) state.set(t.id, s); else if (t.id.startsWith('own:')) own.push({ id: t.id, area: 'own', ...s, title: t.title || 'Own task', minutes: t.minutes || 15 }); }
  for (const u of all) {
    const s = state.get(u.id) || {}; if (s.status === 'done') continue;
    if (u.area === 'kb' || u.area === 'ub') { const at = []; for (let n = u.from; n <= u.to; n++) at.push(pages.get(`${u.area}:${n}`)); u.part = at.filter(Boolean).length / at.length; if (at.every(Boolean)) state.set(u.id, { ...s, status: 'done', doneDay: local(at.sort().at(-1)) }); }
    if (u.area === 'vocab') { const at = []; for (let n = u.from; n <= u.to; n++) { const c = status(n); at.push(c && c.status === 'studied' ? c.at : null); } u.part = at.filter(Boolean).length / at.length; if (at.every(Boolean)) { state.set(u.id, { ...s, status: 'done', doneDay: local(at.sort().at(-1)) }); api('PUT', `/api/plan/tasks/${u.id}`, { status: 'done', title: u.title }).catch(() => {}); } } // kept, so a later slip in a test does not undo finished work
  }
  return (app.plan = { day: today(), settings: p.settings, all, state, own, raw: p, s: schedule({ settings: p.settings, all, state, own, today: today() }) });
}
export async function setTask(id, patch) {
  const all = [...(app.plan?.all || []), ...(app.plan?.own || [])], u = all.find((x) => x.id === id) || {}, old = app.plan?.state?.get(id) || {};
  await api('PUT', `/api/plan/tasks/${encodeURIComponent(id)}`, { status: old.status || u.status || 'todo', ...(patch.status === 'done' ? { title: old.title || u.title } : {}), ...patch }); app.plan = null;
}
export async function tickRevision() {
  const p = await loadPlan(true); const t = p.settings && [...p.s.today, ...p.s.next, ...[...p.s.days.values()].flat()].find((u) => u.area === 'fehler' && u.status === 'todo');
  if (!t) { toast('There is no open revision task in your plan.'); return; }
  await setTask(t.id, { status: 'done' }); toast(`${icon('check', 15)} Revision counted in your plan.`);
}

const badge = (a) => `<span class="abadge s-${AREAS[a].cls}">${AREAS[a].name}</span>`;
function taskHtml(u) {
  const done = u.status === 'done';
  return `<div class="task ${done ? 'is-done' : ''}" data-id="${esc(u.id)}"><button class="tk" data-do="toggle" role="checkbox" aria-checked="${done}" aria-label="${done ? 'Mark as not done' : 'Mark as done'}: ${esc(u.title)}">${done ? icon('check', 15) : ''}</button>
    <div class="grow"><a class="tt" href="${u.href || '#/plan'}">${esc(u.title)}</a><div class="small muted">${badge(u.area)} ${[u.chapter ? `Kapitel ${u.chapter}` : '', `${u.minutes} min`, u.part > 0 && !done ? `${Math.round(u.part * 100)}% done` : '', u.overdue ? '<b class="late">moved here, was due earlier</b>' : '', u.pinned ? 'you moved this' : ''].filter(Boolean).join(', ')}</div></div>
    ${done ? '' : `<button class="ib" data-do="focus" title="Start the focus timer for this" aria-label="Start the focus timer for ${esc(u.title)}">${icon('timer', 16)}</button><button class="ib" data-do="edit" aria-label="Edit ${esc(u.title)}">${icon('settings', 15)}</button>`}</div>`;
}
export function wireTasks(root, after) {
  $$('.task', root).forEach((el) => {
    const id = el.dataset.id, find = () => [...app.plan.s.days.values()].flat().concat(app.plan.s.next).find((x) => x.id === id);
    $$('[data-do]', el).forEach((b) => { b.onclick = async () => {
      const u = find();
      if (b.dataset.do === 'focus') { const { startFocus } = await import('./timer.js'); startFocus(u.title); return; }
      if (b.dataset.do === 'toggle') { try { b.disabled = true; await setTask(id, { status: u.status === 'done' ? 'todo' : 'done' }); after(); } catch (e) { toast(esc(e.message)); b.disabled = false; } return; }
      const old = $('.tedit', el); if (old) { old.remove(); return; }
      const f = document.createElement('div'); f.className = 'tedit'; f.innerHTML = `<label class="small">Day <input type="date" value="${u.day || today()}" min="${today()}"></label><label class="small">Minutes <input type="number" min="5" max="240" step="5" value="${u.minutes}"></label><button class="btn small primary" data-s>Save</button><button class="link small" data-k>${u.area === 'own' ? 'Delete' : 'Leave this out'}</button>${u.pinned ? '<button class="link small" data-a>Back to automatic</button>' : ''}`;
      el.append(f); $('[data-s]', f).onclick = async () => { await setTask(id, { status: 'todo', day: $('input[type=date]', f).value, minutes: Number($('input[type=number]', f).value) }); after(); }; $('[data-k]', f).onclick = async () => { await setTask(id, { status: u.area === 'own' ? 'deleted' : 'skipped' }); after(); }; const a = $('[data-a]', f); if (a) a.onclick = async () => { await setTask(id, { status: 'todo', day: null }); after(); };
    }; });
  });
}
/** Compact card for the home page. */
export async function planCard() {
  const p = await loadPlan(true), pages = p.raw.pages;
  if (!p.settings) return { empty: true, pages, next: null, wire: () => {}, html: `<div class="card plan-home"><h2>Your daily plan</h2><p class="muted">Choose when you want to finish A1 and how many minutes you have. Each day mixes the three books with listening and your own mistakes.</p>
    <div class="daybar big" aria-hidden="true"><i class="s-kb" style="--m:15"><b>15</b> Kursbuch</i><i class="s-ub" style="--m:12"><b>10</b> Übungsbuch</i><i class="s-gl" style="--m:10"><b>10</b> Glossar</i><i class="s-pr" style="--m:7"><b>5</b> Hören</i></div>
    <div class="row" style="margin-top:18px"><a class="btn" href="#/plan">Make my plan</a></div></div>` };
  const t = p.s.today, d = t.filter((u) => u.status === 'done').length;
  return { pages, next: t.find((u) => u.status === 'todo') || null, html: `<div class="card plan-home"><div class="section-head" style="margin:0 0 12px"><h2>${t.length ? (d === t.length ? 'Done for today' : 'Today’s plan') : 'Nothing planned today'}</h2><a href="#/plan">${t.length ? `${d} of ${t.length} done` : 'Plan and calendar'}</a></div><div class="tasks">${t.slice(0, 7).map(taskHtml).join('')}</div></div>`, wire: (after) => wireTasks($('.plan-home'), after) };
}

export async function renderPlan(params) {
  view.innerHTML = loading('Loading your plan…');
  const [p, cal] = await Promise.all([loadPlan(true), api('GET', `/api/calendar?tz=${new Date().getTimezoneOffset()}`)]);
  const again = () => renderPlan(params);
  if (!p.settings) { setup(null, again); return; }
  const s = p.s, st = p.settings, t = today(), pc = Math.round((100 * s.done) / Math.max(1, s.total)), todo = s.today.filter((u) => u.status === 'todo'), left = diffDays(t, st.target);
  view.innerHTML = `<div class="section-head" style="margin-top:0"><div><h1>${todo.length ? 'Today’s tasks' : 'Today is done'}</h1><p class="muted" style="margin:6px 0 0">A1 finished by ${nice(st.target, { day: 'numeric', month: 'long', year: 'numeric' })}${left >= 0 ? ` (${left} days)` : ' (date has passed)'}, with ${st.minutes} minutes on ${st.days.map((d) => DAYN[d]).join(', ')}.</p></div><div class="row"><button class="btn" id="ft">${icon('timer', 17)} Focus timer</button><button class="btn soft" id="cfg">Change plan</button></div></div>
    ${s.open && !s.fits ? `<div class="note warn"><b>${left < 0 ? 'The finish date has passed.' : 'The date is too tight.'}</b> ${hm(s.openMinutes)} of work are left. With ${st.minutes} minutes a day you finish around <b>${nice(s.finish, { day: 'numeric', month: 'long', year: 'numeric' })}</b>. ${Number.isFinite(s.need) ? `To keep your date you need about <b>${s.need} minutes</b> on each study day, or more study days.` : 'Choose a new date.'}</div>` : ''}
    ${s.fits && s.behind > st.minutes ? `<div class="note small">You are about ${hm(s.behind)} behind a steady pace. The missed work is already spread over the coming days, so just do today’s tasks.</div>` : ''}
    <div class="plan-grid"><div class="card"><div class="tasks">${s.today.length ? s.today.map(taskHtml).join('') : `<p class="muted">${st.days.includes(weekday(t)) ? 'Nothing planned today.' : 'Today is one of your free days.'}</p>`}</div>
        ${!todo.length && s.next.length ? `<p class="small muted" style="margin:14px 0 6px">Want to do more? Next up:</p><div class="tasks">${s.next.map(taskHtml).join('')}</div>` : ''}
        <form class="row own" id="own"><input type="text" class="grow" maxlength="120" placeholder="Add your own task" aria-label="Own task"><input type="number" min="5" max="240" step="5" value="15" aria-label="Minutes"><button class="btn small soft">${icon('plus', 14)} Add</button></form></div>
      <div class="card"><div class="row"><div class="ring" style="--p:${pc}"><div><b>${pc}%</b><small>of A1</small></div></div><div class="grow"><b>${s.done} of ${s.total} tasks</b><div class="small muted">${hm(s.openMinutes)} left, about ${s.pace} min a day</div></div></div>
        <div class="areas">${Object.entries(s.byArea).map(([a, x]) => `<div><div class="row small"><span>${badge(a)}</span><span class="grow"></span><span class="muted">${x.done}/${x.total}</span></div><div class="bar b-${AREAS[a].cls}"><i style="width:${(100 * x.done) / x.total}%"></i></div></div>`).join('')}</div></div></div>
    <div class="section-head"><div><h2>Calendar</h2><p class="muted" style="margin:4px 0 0">Only real work counts: finished tasks and pages, answers given and focus time.</p></div><div class="row"><button class="ib" id="mp" aria-label="Previous month">${icon('left', 18)}</button><b id="mn"></b><button class="ib" id="mx" aria-label="Next month">${icon('right', 18)}</button></div></div>
    <div class="cal-wrap"><div class="card cal" id="cal"></div><div class="card" id="cday"></div></div>`;
  wireTasks(view, again);
  $('#cfg').onclick = () => setup(st, again); $('#ft').onclick = async () => (await import('./timer.js')).openTimer();
  $('#own').onsubmit = async (ev) => { ev.preventDefault(); const [a, b] = $$('input', ev.target); if (!a.value.trim()) return; await api('PUT', `/api/plan/tasks/own:${Date.now()}`, { status: 'todo', title: a.value.trim(), minutes: Number(b.value) || 15, area: 'own', day: t }); app.plan = null; again(); };
  month ||= t.slice(0, 7); picked ||= t; const cd = () => calendar(p, cal.days, again);
  $('#mp').onclick = () => { month = addDays(`${month}-01`, -1).slice(0, 7); cd(); }; $('#mx').onclick = () => { month = addDays(`${month}-28`, 5).slice(0, 7); cd(); }; cd();
}
function calendar(p, days, again) {
  const first = `${month}-01`, t = today(), pad = (weekday(first) + 6) % 7, n = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate(); $('#mn').textContent = nice(first, { month: 'long', year: 'numeric' });
  const load = (d) => (d ? d.answers * 0.5 + d.tasks.length * 12 + d.pages.length * 10 + d.focus / 60 + d.reviews * 0.5 + d.submissions * 4 : 0);
  $('#cal').innerHTML = `<div class="cg ch">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<span>${DAYN[d]}</span>`).join('')}</div><div class="cg">${'<span></span>'.repeat(pad)}${Array.from({ length: n }, (_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`, d = days[k], pl = (p.s.days.get(k) || []).filter((u) => u.status === 'todo'), v = load(d), lv = v ? Math.min(4, 1 + Math.floor(v / 20)) : 0; return `<button class="cd l${lv} ${k === t ? 'now' : ''} ${k === picked ? 'on' : ''}" data-d="${k}" aria-label="${nice(k)}: ${d ? `${Math.round(d.focus / 60)} minutes focus, ${d.answers} answers, ${d.tasks.length + d.pages.length} finished` : 'no study'}${pl.length ? `, ${pl.length} planned` : ''}"><b>${i + 1}</b>${d && d.focus ? `<small>${Math.round(d.focus / 60)}′</small>` : pl.length && k >= t ? `<small class="pl">${pl.length}</small>` : ''}</button>`; }).join('')}</div>
    <div class="small muted" style="margin-top:10px">Darker means more study. <b>25′</b> is focus time; a small number is tasks planned for that day.</div>`;
  $$('.cd').forEach((b) => { b.onclick = () => { picked = b.dataset.d; calendar(p, days, again); }; });
  const d = days[picked], pl = p.s.days.get(picked) || [];
  $('#cday').innerHTML = `<b>${nice(picked, { weekday: 'long', day: 'numeric', month: 'long' })}</b>${d ? `<ul class="hl">${d.focus ? `<li>${icon('timer', 14)} ${hm(d.focus / 60)} focus in ${d.sessions} session${d.sessions === 1 ? '' : 's'}${d.breaks ? `, ${hm(d.breaks / 60)} break` : ''}</li>` : ''}${d.answers ? `<li>${icon('test', 14)} ${d.answers} test answers</li>` : ''}${d.pages.length ? `<li>${icon('book', 14)} Finished pages: ${d.pages.map((x) => `${x.book === 'kb' ? 'KB' : 'ÜB'} ${x.page}`).join(', ')}</li>` : ''}${d.submissions ? `<li>${icon('pen', 14)} ${d.submissions} exercise${d.submissions === 1 ? '' : 's'} checked</li>` : ''}${d.reviews ? `<li>${icon('loop', 14)} ${d.reviews} mistakes practised</li>` : ''}${d.tasks.map((x) => `<li>${icon('check', 14)} ${esc(x.title || x.id)}</li>`).join('')}</ul>` : `<p class="small muted">${picked > today() ? '' : 'No study recorded.'}</p>`}${pl.filter((u) => u.status === 'todo').length ? `<p class="small muted">Planned</p><div class="tasks">${pl.filter((u) => u.status === 'todo').map(taskHtml).join('')}</div>` : ''}`;
  wireTasks($('#cday'), again);
}
function setup(st, again) {
  const t = today(), d = { start: t, target: addDays(t, 120), minutes: 60, days: [1, 2, 3, 4, 5, 6], from: 1, areas: ['kb', 'ub', 'hoeren', 'vocab', 'fehler'], ...(st || {}) };
  view.innerHTML = `<div class="section-head" style="margin-top:0"><div><h1>${st ? 'Change your plan' : 'Make your plan'}</h1><p class="muted" style="margin:6px 0 0">${st ? 'Finished work stays finished. The rest is spread again.' : 'Small daily tasks from all three books, chapter by chapter.'}</p></div>${st ? '' : `<button class="btn soft" id="ft">${icon('timer', 17)} Focus timer</button>`}</div>
    <form class="card pform" id="pf"><label>Finish by<input type="date" name="target" value="${d.target}" min="${addDays(t, 1)}" required></label><label>Minutes per study day<input type="number" name="minutes" min="10" max="600" step="5" value="${d.minutes}" required></label><label>Start with<select name="from">${app.chapters.map((c) => `<option value="${c.chapter}" ${c.chapter === d.from ? 'selected' : ''}>Kapitel ${c.chapter}: ${esc(c.title)}</option>`).join('')}</select></label>
      <fieldset><legend>Study days</legend><div class="row">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<label class="dayb"><input type="checkbox" name="day" value="${x}" ${d.days.includes(x) ? 'checked' : ''}><span>${DAYN[x]}</span></label>`).join('')}</div></fieldset>
      <fieldset><legend>What to include</legend><div class="row">${['kb', 'ub', 'vocab', 'hoeren', 'fehler'].map((a) => `<label class="dayb"><input type="checkbox" name="area" value="${a}" ${d.areas.includes(a) ? 'checked' : ''}><span>${icon(AREAS[a].icon, 14)} ${AREAS[a].name}</span></label>`).join('')}</div><p class="small muted">No books? Leave out Kursbuch and Übungsbuch; the rest works without them.</p></fieldset>
      <div id="fit" role="status"></div><div class="row"><button class="btn primary">${st ? 'Save' : 'Start this plan'}</button>${st ? '<button type="button" class="btn ghost" id="cx">Cancel</button>' : ''}</div></form>`;
  const f = $('#pf'), val = () => { const x = new FormData(f); return { start: d.start, target: x.get('target'), minutes: Number(x.get('minutes')), from: Number(x.get('from')), days: x.getAll('day').map(Number), areas: x.getAll('area') }; };
  const fit = () => {
    const v = val(), out = $('#fit'); if (!v.days.length || !v.areas.length || !v.target || !(v.minutes >= 10)) { out.innerHTML = '<div class="note warn small">Choose a date, at least one day and at least one area.</div>'; return; }
    const all = units({ chapters: app.chapters, areas: v.areas, from: v.from }), s = schedule({ settings: v, all, state: app.plan?.state || new Map(), today: t });
    out.innerHTML = s.fits ? `<div class="note good small">${icon('check', 14)} That works: about <b>${s.pace} minutes</b> on ${s.studyDaysLeft} study days (${hm(s.openMinutes)} in total).</div>` : `<div class="note warn small"><b>This does not fit.</b> ${hm(s.openMinutes)} of work into ${s.studyDaysLeft} study days needs about <b>${Number.isFinite(s.need) ? s.need : '–'} minutes a day</b>. With ${v.minutes} minutes you would finish around <b>${nice(s.finish, { day: 'numeric', month: 'long', year: 'numeric' })}</b>. You can still start; the plan then simply runs until then.</div>`;
  };
  f.oninput = fit; fit(); const cx = $('#cx'), ft = $('#ft'); if (cx) cx.onclick = again; if (ft) ft.onclick = async () => (await import('./timer.js')).openTimer();
  f.onsubmit = async (ev) => { ev.preventDefault(); try { await api('PUT', '/api/plan', val()); app.plan = null; again(); } catch (e) { toast(esc(e.message)); } };
}
