// Floating focus timer. Lives outside the page area, so it keeps running while the learner moves around the site.
import { app, $, $$, esc, icon, api, toast, local } from './app.js';
import * as T from './timer-core.js';

const TITLE = document.title, KEY = 'nw.timer', CFG = 'nw.timer.cfg', QUEUE = 'nw.timer.queue';
let cfg = { ...T.DEFAULTS, ...local.get(CFG, {}) }, t = null, box = null, tick = null, open = false;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const NAME = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const persist = () => local.set(KEY, t);

export function initTimer() {
  t = local.get(KEY, null) || T.fresh(cfg);
  if (!box) { box = document.createElement('div'); box.id = 'timer'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Focus timer'); document.body.append(box); }
  window.addEventListener('storage', (e) => { if (e.key === KEY) { t = local.get(KEY, t); draw(); } if (e.key === CFG) { cfg = { ...T.DEFAULTS, ...local.get(CFG, {}) }; draw(); } });
  for (const ev of ['visibilitychange', 'pageshow', 'focus']) window.addEventListener(ev, step);
  document.addEventListener('visibilitychange', step);
  clearInterval(tick); tick = setInterval(step, 500); step(); draw(); flush();
}
/** The timer only takes room on the screen while it is in use; the Plan page and the play buttons beside tasks open it. */
let wanted = false, allowed = true;
const place = () => { if (box) box.hidden = !allowed || !(wanted || (t && t.status !== 'idle')); };
export const showTimer = (on) => { allowed = on; place(); };
export const openTimer = () => { wanted = true; cfg.mini = false; local.set(CFG, cfg); draw(); };
function step() {
  if (!t) return;
  const latest = local.get(KEY, null); if (latest && latest.id !== t.id) t = latest; // another tab moved on
  const r = T.advance(t, cfg, Date.now(), uid);
  if (r.finished) { const target = t.target; t = { ...r.t, target }; persist(); save(r.saved, target); done(r.finished, r.late); draw(); return; }
  const c = $('[data-clock]', box); if (c) c.textContent = T.clock(T.remaining(t, Date.now()));
  const ring = $('.tring', box); if (ring) ring.style.setProperty('--p', String((100 * T.spent(t, Date.now())) / t.total));
  if (t.status === 'running') document.title = `${T.clock(T.remaining(t, Date.now()))} ${NAME[t.phase]}`; else if (/^\d+:\d\d/.test(document.title)) document.title = TITLE;
}
/** Saved with a fixed id and kept in a queue until the server has it, so nothing is lost or counted twice. */
function save(s, target) { if (!s || s.seconds < 60) return; local.set(QUEUE, [...local.get(QUEUE, []), { ...s, target: target || '' }]); flush(); }
let flushing = false;
export async function flush() {
  if (flushing || !app.user) return; flushing = true;
  try { let q = local.get(QUEUE, []); while (q.length) { try { await api('POST', '/api/focus', q[0]); } catch (e) { if (e.status !== 400) break; } q = local.get(QUEUE, []).filter((x) => x.id !== q[0].id); local.set(QUEUE, q); } } finally { flushing = false; }
}
function chime(kind) {
  if (!cfg.sound) return;
  try { const A = window.AudioContext || window.webkitAudioContext, c = new A(), notes = kind === 'focus' ? [523, 659, 784] : [659, 523]; notes.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + i * 0.22; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.55); }); setTimeout(() => c.close(), 1800); } catch { /* sound is optional */ }
}
function done(phase, late) {
  wanted = true; place(); // stay on the screen, so the break can be started
  if (late < 90000) chime(phase);
  toast(phase === 'focus' ? `${icon('check', 16)} <b>Focus session finished.</b> ${t.phase === 'long' ? 'Time for a longer break.' : 'Take a short break.'}` : `${icon('bolt', 16)} <b>Break is over.</b> Ready for the next session?`, 5000);
}
export function startFocus(target) {
  if (t.phase !== 'focus' || t.status === 'idle') { if (t.status !== 'running' || t.phase !== 'focus') t = { ...T.fresh(cfg, 'focus', t.round) }; }
  t = { ...T.start(t, Date.now(), uid()), target: target || t.target || '' }; persist(); draw(); toast(`${icon('timer', 15)} ${T.minutesOf(cfg, 'focus')} minutes of focus started.`);
}
function draw() {
  if (!box) return; place();
  const run = t.status === 'running', now = Date.now(); box.className = `tm c-${cfg.corner} p-${t.phase} ${cfg.mini ? 'mini' : ''} ${t.status === 'idle' ? '' : 'is-on'}`;
  if (cfg.mini) {
    box.innerHTML = `<button class="tmini" aria-label="Focus timer, ${NAME[t.phase]}, open"><span class="tring" style="--p:${(100 * T.spent(t, now)) / t.total}">${icon(run ? 'timer' : t.phase === 'focus' ? 'timer' : 'cup', 15)}</span><span data-clock>${T.clock(T.remaining(t, now))}</span></button>`;
    $('.tmini', box).onclick = () => { cfg.mini = false; local.set(CFG, cfg); draw(); }; return;
  }
  box.innerHTML = `<div class="tcard"><div class="row thead"><span class="tphase">${icon(t.phase === 'focus' ? 'timer' : 'cup', 14)} ${NAME[t.phase]}${t.phase === 'focus' ? ` ${(t.round % (Number(cfg.every) || 4)) + 1}/${cfg.every}` : ''}</span><span class="grow"></span><button class="ib" data-t="cfg" aria-label="Timer settings" aria-expanded="${open}">${icon('settings', 15)}</button><button class="ib" data-t="${t.status === 'idle' ? 'close' : 'mini'}" aria-label="${t.status === 'idle' ? 'Close the timer' : 'Make the timer small'}">${icon(t.status === 'idle' ? 'x' : 'minus', 15)}</button></div>
    ${open ? settings() : `<div class="tclock" data-clock role="timer">${T.clock(T.remaining(t, now))}</div>${t.phase === 'focus' ? `<label class="sr" for="ttarget">What are you studying?</label><input id="ttarget" type="text" maxlength="80" placeholder="What are you studying?" value="${esc(t.target || '')}">` : `<p class="small muted" style="margin:0 0 6px">Look away from the screen, stretch, drink some water.</p>`}
    <div class="row tbtns"><button class="btn small primary" data-t="${run ? 'pause' : 'start'}">${icon(run ? 'pause' : 'play', 14)} ${run ? 'Pause' : t.status === 'paused' ? 'Resume' : 'Start'}</button><button class="btn small soft" data-t="skip">${t.phase === 'focus' ? 'Finish early' : 'Skip break'}</button><button class="ib" data-t="reset" aria-label="Reset" title="Reset">${icon('sync', 15)}</button></div>`}</div>`;
  $$('[data-t]', box).forEach((b) => { b.onclick = () => act(b.dataset.t); });
  const tg = $('#ttarget', box); if (tg) tg.oninput = () => { t.target = tg.value; persist(); };
  if (open) $$('[data-c]', box).forEach((el) => { el.onchange = () => { const k = el.dataset.c; cfg[k] = el.type === 'checkbox' ? el.checked : k === 'corner' ? el.value : Math.max(1, Math.min(k === 'every' ? 12 : 240, Number(el.value) || T.DEFAULTS[k])); local.set(CFG, cfg); if (t.status === 'idle') { t = { ...T.fresh(cfg, t.phase, t.round), target: t.target }; persist(); } draw(); }; });
}
const settings = () => `<div class="tset">${[['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']].map(([k, n]) => `<label>${n}<span><input type="number" min="1" max="240" data-c="${k}" value="${cfg[k]}"> min</span></label>`).join('')}<label>Long break after<span><input type="number" min="1" max="12" data-c="every" value="${cfg.every}"> sessions</span></label>
  <label>Position<select data-c="corner">${[['br', 'bottom right'], ['bl', 'bottom left'], ['tr', 'top right'], ['tl', 'top left']].map(([v, n]) => `<option value="${v}" ${cfg.corner === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label class="ck"><input type="checkbox" data-c="auto" ${cfg.auto ? 'checked' : ''}> Start the next one automatically</label><label class="ck"><input type="checkbox" data-c="sound" ${cfg.sound ? 'checked' : ''}> Sound at the end</label><button class="btn small primary" data-t="cfg">Done</button></div>`;
function act(a) {
  const now = Date.now(), target = t.target;
  if (a === 'cfg') { open = !open; draw(); return; }
  if (a === 'close') { wanted = false; open = false; draw(); return; }
  if (a === 'mini') { cfg.mini = true; open = false; local.set(CFG, cfg); draw(); return; }
  if (a === 'start') t = T.start(t, now, uid()); if (a === 'pause') t = T.pause(t, now);
  if (a === 'skip' || a === 'reset') { const r = T.cut(t, cfg, now, { skip: a === 'skip' }); save(r.saved, target); if (r.saved) toast(`${Math.round(r.saved.seconds / 60)} min ${r.saved.kind === 'focus' ? 'of focus' : 'break'} saved.`); t = { ...r.t, target }; }
  persist(); draw(); step();
}
