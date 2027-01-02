// Choosing a whole sentence on the page: drag over it with the mouse, or hold a finger on it. A card beside it shows what it means.
import { $, $$, esc, icon } from './app.js';

const HOLD = 380, MOVE = 8, MOST = 12;
/**
 * R: state of the reader. lines(): what the reading voice says, sentence by sentence. meaning(line): HTML with the translation.
 * extra(lines): HTML under it (grammar). begin(): something is being chosen now. act(what, lines, event): a button of the card. covered(): height of the bar on top.
 */
export function createPick({ R, lines, meaning, extra, begin, act, covered }) {
  let from = null, hold = 0, list = [], busy = false, ended = 0, touch = false;
  const layer = () => $('#wlayer'), card = () => $('#pick');
  /** The word under the pointer, or the one right beside it. */
  function near(x, y, far = 0.03) {
    const r = layer().getBoundingClientRect(), px = (x - r.left) / r.width, py = (y - r.top) / r.height, tall = r.height / r.width; let best = null, d = far;
    for (const w of R.pg?.words || []) { if (!R.byWord.has(w.i)) continue; const b = w.box, dx = Math.max(b.x - px, 0, px - b.x - b.w), dy = Math.max(b.y - py, 0, py - b.y - b.h) * tall, e = Math.hypot(dx, dy * 2); if (e < d) { d = e; best = w; } }
    return best;
  }
  /** The sentence of a word. Words the voice skips, such as the line at the top of the page, keep the sentence of the word list. */
  const lineAt = (i) => { const all = lines(), k = all.findIndex((l) => l.words.includes(i)); return k >= 0 ? { k, l: all[k] } : { k: -1, l: R.pg.sentences.find((s) => s.words.includes(i)) }; };
  const span = (l) => { const b = l.words.map((i) => R.pg.words[i].box); return [Math.min(...b.map((x) => x.y)), Math.max(...b.map((x) => x.y + x.h))]; };
  function choose(a, b) {
    const p = lineAt(a), q = lineAt(b); if (!p.l) return;
    if (p.k < 0 || q.k < 0 || p.k === q.k) { mark([p.l]); return; }
    // everything between the two sentences, but not what stands in another column above or below them
    const y = [span(p.l), span(q.l)], lo = Math.min(y[0][0], y[1][0]) - 0.004, hi = Math.max(y[0][1], y[1][1]) + 0.004, all = lines();
    const mid = all.slice(Math.min(p.k, q.k), Math.max(p.k, q.k) + 1).filter((l) => l === p.l || l === q.l || (span(l)[0] >= lo && span(l)[1] <= hi));
    mark(p.k < q.k ? mid.slice(0, MOST) : mid.slice(-MOST));
  }
  function mark(l) {
    if (l.length === list.length && l.every((x, i) => x === list[i])) return;
    list = l; $$('.w.pick').forEach((x) => x.classList.remove('pick'));
    for (const s of l) for (const i of s.words) $(`.w[data-w="${i}"]`)?.classList.add('pick');
  }
  function start(i, x, y, byTouch) { from = i; busy = true; touch = byTouch; card().hidden = true; begin(); layer().classList.add('picking'); choose(i, i); const w = near(x, y); if (w && w.i !== i) choose(i, w.i); }
  function move(x, y) { const w = near(x, y, 0.08); if (w) choose(from, w.i); }
  function finish() { if (!busy) return; busy = false; ended = performance.now(); layer().classList.remove('picking'); draw(); }

  function draw() {
    const c = card(); if (!c || !list.length || busy) return;
    c.innerHTML = `<button class="ib pk-x" data-pk="x" aria-label="Close">${icon('x', 17)}</button><div class="pk-t">${list.map((l) => `<div><p class="pk-de" lang="de">${esc(l.text)}</p>${meaning(l)}</div>`).join('')}</div>${extra(list)}
      <div class="tip-b"><button data-say="${esc(list.map((l) => l.text).join(' '))}" aria-label="Listen to the sentence">${icon('vol', 19)} Listen</button><button data-pk="read">${icon('play', 17)} Read on</button><button data-pk="words">Words</button></div>`;
    c.hidden = false; place();
  }
  /** Under the sentence, or above it where there is no room. */
  function place() {
    const c = card(); if (!c || c.hidden) return; const b = $$('.w.pick').map((x) => x.getBoundingClientRect()); if (!b.length) { close(); return; }
    const top = Math.min(...b.map((r) => r.top)), end = Math.max(...b.map((r) => r.bottom)), left = Math.min(...b.map((r) => r.left)), right = Math.max(...b.map((r) => r.right)), s = $('#pscroll').getBoundingClientRect();
    if (end < s.top || top > s.bottom) { c.style.visibility = 'hidden'; return; } c.style.visibility = '';
    const h = c.offsetHeight, w = c.offsetWidth, up = top - h - 12, down = end + 12, low = innerHeight - 8, high = covered() + 6;
    const y = down + h <= low ? down : up >= high ? up : low - h;
    c.style.top = `${Math.max(high, y)}px`; c.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, (left + right - w) / 2))}px`;
  }
  function close() { const c = card(); list = []; busy = false; clearTimeout(hold); layer()?.classList.remove('picking'); $$('.w.pick').forEach((x) => x.classList.remove('pick')); if (c) c.hidden = true; }

  return {
    draw: () => { if (!card()?.hidden) draw(); }, place, close,
    get open() { return !!card() && !card().hidden; },
    get busy() { return busy; },
    /** The click that ends a drag is not a tap on a word. */
    just: () => performance.now() - ended < (touch ? 700 : 120),
    /** The whole sentence of a word, without dragging. */
    word(i) { list = []; begin(); choose(i, i); draw(); },
    wire() {
      const l = layer(); let p = null;
      const can = () => R.mode === 'read' && R.pg;
      l.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' || ev.button || !can() || ev.target.closest('.aud')) return; p = { x: ev.clientX, y: ev.clientY, w: near(ev.clientX, ev.clientY) }; });
      document.addEventListener('pointermove', (ev) => {
        if (!p || !l.isConnected) return; if (!(ev.buttons & 1)) { p = null; finish(); return; }
        if (!busy) { if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < MOVE) return; p.w ||= near(ev.clientX, ev.clientY); if (!p.w) return; start(p.w.i, ev.clientX, ev.clientY, false); } else move(ev.clientX, ev.clientY);
      }, { signal: R.life?.signal });
      document.addEventListener('pointerup', () => { if (p) { p = null; finish(); } }, { signal: R.life?.signal });
      // a finger: hold it still for a moment; after that it may move on to more sentences
      l.addEventListener('touchstart', (ev) => {
        clearTimeout(hold); if (busy) { close(); return; } if (ev.touches.length > 1 || !can() || ev.target.closest('.aud')) return;
        const t = ev.touches[0]; p = null; const at = { x: t.clientX, y: t.clientY }; l.dataset.hx = at.x; l.dataset.hy = at.y;
        hold = setTimeout(() => { const w = near(at.x, at.y); if (!w) return; start(w.i, at.x, at.y, true); try { navigator.vibrate?.(12); } catch { /* not allowed */ } }, HOLD);
      }, { passive: true });
      l.addEventListener('touchmove', (ev) => {
        const t = ev.touches[0]; if (busy) { if (ev.cancelable) ev.preventDefault(); if (Math.hypot(t.clientX - l.dataset.hx, t.clientY - l.dataset.hy) > 16) move(t.clientX, t.clientY); return; } // a finger is never quite still
        if (Math.hypot(t.clientX - l.dataset.hx, t.clientY - l.dataset.hy) > MOVE) clearTimeout(hold);
      }, { passive: false });
      for (const e of ['touchend', 'touchcancel']) l.addEventListener(e, (ev) => { clearTimeout(hold); if (busy) { if (ev.cancelable) ev.preventDefault(); finish(); } });
      l.addEventListener('contextmenu', (ev) => { if (busy || (touch && performance.now() - ended < 700)) ev.preventDefault(); });
      $('#pscroll').addEventListener('scroll', () => { clearTimeout(hold); place(); }, { passive: true });
      card().addEventListener('click', (ev) => { const b = ev.target.closest('[data-pk], [data-lesson], [data-get]'); if (!b) return; if (b.dataset.pk === 'x') close(); else act(b.dataset.pk || (b.dataset.lesson ? 'lesson' : 'get'), list, b); });
    },
  };
}
