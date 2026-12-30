// Drawing layer: strokes are stored as page fractions (0..10000), apart from the PDF, so they fit at any zoom.
export const COLORS = ['#3b3f8f', '#0e8fa3', '#d9485f', '#1b8a5a', '#1d1015'];
export class Ink {
  constructor(canvas, strokes, onChange) {
    this.c = canvas; this.s = strokes || []; this.undoStack = []; this.redoStack = []; this.onChange = onChange; this.tool = 'pen'; this.color = COLORS[0]; this.on = false; this.cur = null;
    canvas.addEventListener('pointerdown', (e) => this.down(e)); canvas.addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => this.up(e));
  }
  enable(on) { this.on = on; this.c.style.pointerEvents = on ? 'auto' : 'none'; this.c.style.touchAction = on ? 'none' : 'auto'; }
  resize(w, h) { const d = Math.min(2, devicePixelRatio || 1); this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.draw(); }
  at(e) { const r = this.c.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 10000), Math.round(((e.clientY - r.top) / r.height) * 10000)]; }
  snapshot() { this.undoStack.push(this.s.slice()); if (this.undoStack.length > 60) this.undoStack.shift(); this.redoStack = []; }
  down(e) {
    if (!this.on || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.pointerType === 'touch' && !e.isPrimary) return; // the second finger enlarges the page
    if (this.pen && e.pointerType === 'touch') return; // palm rejection once a stylus was used
    if (e.pointerType === 'pen') this.pen = true;
    e.preventDefault(); this.c.setPointerCapture(e.pointerId);
    this.snapshot();
    if (this.tool === 'eraser') { this.erasing = true; this.erase(this.at(e)); return; }
    this.cur = { t: this.tool === 'marker' ? 'hl' : 'pen', c: this.color, w: this.tool === 'marker' ? 170 : 24, p: this.at(e) }; this.s = [...this.s, this.cur]; this.draw();
  }
  move(e) {
    if (this.erasing) { this.erase(this.at(e)); return; }
    if (!this.cur) return;
    for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const [x, y] = this.at(ev), p = this.cur.p, n = p.length; if (Math.abs(x - p[n - 2]) + Math.abs(y - p[n - 1]) > 8) p.push(x, y); }
    this.draw();
  }
  up() {
    if (this.erasing) { this.erasing = false; if (this.undoStack.at(-1)?.length === this.s.length) this.undoStack.pop(); else this.onChange(this.s); return; }
    if (this.cur) { this.cur = null; this.onChange(this.s); }
  }
  /** Forgets the line that has just begun, because it turned out to be two fingers. */
  cancel() { if (this.erasing) { this.up(); return; } if (this.cur) { this.cur = null; this.s = this.undoStack.pop() || []; this.draw(); } }
  erase([x, y]) { const n = this.s.length; this.s = this.s.filter((s) => { for (let i = 0; i < s.p.length; i += 2) if (Math.hypot(s.p[i] - x, (s.p[i + 1] - y) * 1.38) < 130 + s.w / 2) return false; return true; }); if (n !== this.s.length) this.draw(); }
  undo() { if (!this.undoStack.length) return; this.redoStack.push(this.s); this.s = this.undoStack.pop(); this.draw(); this.onChange(this.s); }
  redo() { if (!this.redoStack.length) return; this.undoStack.push(this.s); this.s = this.redoStack.pop(); this.draw(); this.onChange(this.s); }
  set(strokes) { this.s = strokes || []; this.undoStack = []; this.redoStack = []; this.draw(); }
  paint(ctx, W, H, list = this.s) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const s of list) {
      ctx.globalAlpha = s.t === 'hl' ? 0.34 : 1; ctx.strokeStyle = s.c; ctx.lineWidth = Math.max(1.2, (s.w / 10000) * W); ctx.beginPath();
      const p = s.p, X = (i) => (p[i] / 10000) * W, Y = (i) => (p[i + 1] / 10000) * H;
      ctx.moveTo(X(0), Y(0)); if (p.length === 2) ctx.lineTo(X(0) + 0.1, Y(0));
      for (let i = 2; i < p.length - 2; i += 2) ctx.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2);
      if (p.length > 2) ctx.lineTo(X(p.length - 2), Y(p.length - 2));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  draw() { const ctx = this.c.getContext('2d'); ctx.clearRect(0, 0, this.c.width, this.c.height); this.paint(ctx, this.c.width, this.c.height); }
  /** Strokes inside a horizontal band of the page. */
  within(y0, y1) { return this.s.filter((s) => { let n = 0; for (let i = 1; i < s.p.length; i += 2) if (s.p[i] >= y0 * 10000 && s.p[i] <= y1 * 10000) n++; return n > s.p.length / 4; }); }
  /** The handwriting of one exercise as a picture on white, cropped to what was written. */
  picture(y0, y1, aspect) {
    const list = this.within(y0, y1).filter((s) => s.t !== 'hl');
    if (!list.length) return null;
    const xs = list.flatMap((s) => s.p.filter((_, i) => i % 2 === 0)), ys = list.flatMap((s) => s.p.filter((_, i) => i % 2 === 1)), W = 1700, H = W / aspect;
    const x0 = Math.max(0, (Math.min(...xs) / 10000) * W - 40), x1 = Math.min(W, (Math.max(...xs) / 10000) * W + 40), a = Math.max(0, (Math.min(...ys) / 10000) * H - 40), b = Math.min(H, (Math.max(...ys) / 10000) * H + 40);
    const c = document.createElement('canvas'); c.width = Math.max(60, x1 - x0); c.height = Math.max(60, b - a);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.translate(-x0, -a); this.paint(ctx, W, H, list);
    return c.toDataURL('image/png');
  }
}
