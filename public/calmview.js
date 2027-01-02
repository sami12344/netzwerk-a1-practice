// Reading without distraction: the bars slide away by themselves and a tap brings them back; a finger turns the page.
import { $, toast, local } from './app.js';

/** Phones and small tablets, where the word list is a sheet over the page instead of a column beside it. */
export const small = () => innerWidth <= 900;

// ================================================================== what the learner chose, kept on this device
/** hide: bars slide away. list: tapping a word opens the word list. two: the word being said, while reading aloud. sub: the sentence in English below it. split: long words are taken apart. */
export const look = { hide: true, list: false, two: true, sub: true, split: true, say: true, gram: true, ...local.get('nw.look', {}) };
export function setLook(k, v) { look[k] = v; local.set('nw.look', look); if (k === 'hide') { body.toggle('pinned', !v); if (v) showBars(); else body.remove('quiet'); } }

// ================================================================== the bars
const body = document.body.classList, BARS = '.topbar, .tabbar, .rbar, .rtabs', WAIT = 3500;
let on = false, timer = 0, from = 0, over = false, told = null;
const inBars = (el) => !!el?.closest?.(`${BARS}, .menu`);
/** Someone is using a bar: the mouse is on it, a menu is open, a field is being filled in or the keyboard is there. */
const busy = () => { const a = document.activeElement; return over || !!$('.menu') || !!$('#sheet') || (inBars(a) && a.matches('input, select, :focus-visible')); };
const working = () => body.contains('tools');
export const barsOut = () => on && !body.contains('quiet');
/** Height of what covers the top of the page right now. */
export const covered = () => (!on || !body.contains('quiet') ? ($('.topbar')?.offsetHeight || 0) + ($('.rbar')?.offsetHeight || 0) : working() ? $('.rbar')?.offsetHeight || 0 : 0);

export function showBars(ms = WAIT) {
  if (!on || (working() && look.hide)) return;
  body.remove('quiet'); told?.remove(); from = $('#pscroll')?.scrollTop || 0; clearTimeout(timer);
  if (look.hide) timer = setTimeout(() => { if (busy()) showBars(1200); else hideBars(); }, ms);
}
export function hideBars() {
  clearTimeout(timer); if (!on || !look.hide || body.contains('quiet')) return;
  body.add('quiet');
  if (!working() && !body.contains('sheet-up') && !$('.has-duo') && !local.get('nw.barsHint', false)) { local.set('nw.barsHint', true); told = toast(matchMedia('(pointer: coarse)').matches ? 'Hold a finger on a sentence to see what it means. Swipe to turn the page. Tap an empty spot for the menu.' : 'Drag over a sentence to see what it means. For the menu, click an empty spot or move the mouse to the top.', 8000); }
}
/** Turning a page moves the scroll position back to the top. That is no reason to hide the bars someone is using. */
export const steady = () => { from = $('#pscroll')?.scrollTop || 0; };
/** Typing and drawing need the page tools all the time; only the menus of the site go away. */
export function workMode(yes) { body.toggle('tools', yes); if (!on) return; if (yes) { clearTimeout(timer); if (look.hide) body.add('quiet'); } else showBars(); }
export function startBars() {
  on = true; over = false; body.add('imm'); body.toggle('pinned', !look.hide); body.remove('tools', 'sheet-up', 'sheet-tall');
  const s = $('#pscroll'); s.addEventListener('scroll', () => { if (barsOut() && Math.abs(s.scrollTop - from) > 30 && !busy()) hideBars(); }, { passive: true });
  if (size) size.disconnect(); size = new ResizeObserver(() => { const h = $('.rbar')?.offsetHeight; if (h) document.body.style.setProperty('--rb', `${h}px`); }); size.observe($('.rbar'));
  showBars();
}
let size = null;
/** The hint makes room as soon as something is opened. */
export const noHint = () => told?.remove();
export function stopBars() { on = false; told?.remove(); clearTimeout(timer); if (size) size.disconnect(); body.remove('imm', 'quiet', 'tools', 'pinned', 'sheet-up', 'sheet-tall'); }

document.addEventListener('pointermove', (ev) => {
  if (!on || ev.pointerType !== 'mouse') return; over = inBars(ev.target);
  if (!barsOut() && !ev.buttons && (ev.clientY < 8 || (small() && ev.clientY > innerHeight - 8))) showBars();
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { over = false; });
document.addEventListener('pointerdown', (ev) => { if (on && inBars(ev.target) && !(body.contains('sheet-up') && ev.target.closest('.rtabs, .menu'))) showBars(); }, { passive: true });
document.addEventListener('focusin', (ev) => { if (on && inBars(ev.target) && ev.target.matches(':focus-visible')) showBars(); });

// ================================================================== turning pages by hand
const PULL = 84;
/**
 * Swiping sideways turns the page. So does pulling on past its end or its beginning, with a finger or the mouse wheel.
 * can(target): may this touch turn a page. turn(1 | -1, 'side' | 'pull'). hint(direction, 0..1) shows how far it still is; hint(0) removes it.
 */
export function wireTurns(box, sheet, { can, turn, hint }) {
  let s = null;
  const pinched = () => (window.visualViewport?.scale || 1) > 1.02;
  const top = () => box.scrollTop <= 1, end = () => box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
  const back = () => { sheet.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)'; sheet.style.transform = ''; };
  const drop = () => { if (s?.dir === 'x') back(); if (s) hint(0); s = null; };
  // A page that is zoomed with two fingers has to move in every direction again.
  if (window.visualViewport) visualViewport.onresize = () => box.classList.toggle('pinched', pinched());
  box.addEventListener('touchstart', (ev) => {
    if (ev.touches.length > 1 || pinched() || !can(ev.target)) { drop(); return; }
    const t = ev.touches[0]; s = { x: t.clientX, y: t.clientY, at: ev.timeStamp, dir: '', left: box.scrollLeft <= 1, right: box.scrollLeft + box.clientWidth >= box.scrollWidth - 2, d: 0, pull: 0 };
  }, { passive: true });
  box.addEventListener('touchmove', (ev) => {
    if (!s) return; if (ev.touches.length > 1) { drop(); return; }
    const t = ev.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (!s.dir) { if (Math.hypot(dx, dy) < 9) return; s.dir = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y'; if (s.dir === 'x' && !(dx < 0 ? s.right : s.left)) { s = null; return; } } // zoomed in: the page moves first
    if (s.dir === 'x') { s.d = dx; sheet.style.transition = 'none'; sheet.style.transform = `translateX(${dx * 0.92}px)`; return; }
    // the finger goes on although the page has reached its end
    const way = t.clientY < s.last ? 1 : t.clientY > s.last ? -1 : 0; s.last = t.clientY;
    if (!s.edge) { if ((way > 0 && end()) || (way < 0 && top())) { s.edge = way; s.mark = t.clientY; } return; }
    s.pull = (s.mark - t.clientY) * s.edge; if (s.pull <= 0) { s.edge = 0; s.pull = 0; hint(0); return; }
    if (s.pull > 14) hint(s.edge, Math.min(1, s.pull / PULL));
  }, { passive: true });
  box.addEventListener('touchend', (ev) => {
    if (!s) return; const g = s; s = null; hint(0);
    if (g.dir === 'x') { const fast = Math.abs(g.d) / Math.max(1, ev.timeStamp - g.at) > 0.45; if (Math.abs(g.d) > box.clientWidth * 0.24 || (fast && Math.abs(g.d) > 28)) turn(g.d < 0 ? 1 : -1, 'side'); else back(); } else if (g.pull >= PULL) turn(g.edge, 'pull');
  }, { passive: true });
  box.addEventListener('touchcancel', drop, { passive: true });
  // Mouse wheel: only a new turn of the wheel that starts at the end counts, never the last part of a long scroll.
  let sum = 0, last = 0, armed = false, idle = 0;
  box.addEventListener('wheel', (ev) => {
    if (ev.ctrlKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY) || !can(ev.target)) return;
    const way = Math.sign(ev.deltaY), fresh = ev.timeStamp - last > 220; last = ev.timeStamp;
    const at = way > 0 ? end() : top(); if (fresh) { armed = at; if (!at || Math.sign(sum) !== way) sum = 0; }
    if (!armed || !at) return;
    sum += ev.deltaY * (ev.deltaMode === 1 ? 33 : 1); hint(way, Math.min(1, Math.abs(sum) / 320));
    clearTimeout(idle); idle = setTimeout(() => { sum = 0; hint(0); }, 900);
    if (Math.abs(sum) >= 320) { sum = 0; armed = false; clearTimeout(idle); hint(0); turn(way, 'pull'); }
  }, { passive: true });
  return { back, drop };
}

/**
 * Two fingers enlarge only the page; the bars, the player and the two lines stay where they are.
 * zoom(): the size now. set(size, fx, fy, x, y): this spot of the page (0..1) has to end up at x, y of the box. begin(): two fingers are down.
 */
export function wirePinch(box, sheet, { zoom, set, begin }) {
  let g = null;
  const mid = (ev) => { const [a, b] = ev.touches, r = box.getBoundingClientRect(); return { d: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top }; };
  box.addEventListener('touchstart', (ev) => {
    if (ev.touches.length !== 2 || (window.visualViewport?.scale || 1) > 1.02) return;
    begin(); const m = mid(ev), r = sheet.getBoundingClientRect(), q = box.getBoundingClientRect();
    g = { ...m, z: zoom(), k: 1, now: m, fx: (m.x + q.left - r.left) / r.width, fy: (m.y + q.top - r.top) / r.height };
    sheet.style.transition = 'none'; sheet.style.transformOrigin = `${g.fx * 100}% ${g.fy * 100}%`;
  }, { passive: true });
  box.addEventListener('touchmove', (ev) => {
    if (!g || ev.touches.length !== 2) return; if (ev.cancelable) ev.preventDefault();
    g.now = mid(ev); g.k = Math.min(4 / g.z, Math.max(0.8 / g.z, g.now.d / g.d));
    sheet.style.transform = `translate(${g.now.x - g.x}px, ${g.now.y - g.y}px) scale(${g.k})`;
  }, { passive: false });
  const done = () => { if (!g) return; const { z, k, fx, fy, now } = g; g = null; sheet.style.transform = ''; sheet.style.transformOrigin = ''; set(z * k, fx, fy, now.x, now.y); };
  box.addEventListener('touchend', done, { passive: true }); box.addEventListener('touchcancel', done, { passive: true });
}
