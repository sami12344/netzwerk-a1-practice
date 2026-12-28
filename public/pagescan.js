// Looks at the pixels of a scanned book page and finds the things OCR misses:
//   * red print in the margin (exercise numbers such as "3 a", audio track numbers such as "1.4-6")
//   * blank answer lines and tick boxes, so answers can be typed exactly where the book wants them
// Pure functions on { data, width, height } (RGBA), used by the browser and by the tests.
// All returned positions are fractions of the page (0..1), so they stay aligned at any zoom.

/** Connected components of a 0/1 mask (8-neighbourhood). Returns [{x0,y0,x1,y1,n}] and a label map. */
export function components(mask, w, h, maxCount = 60000) {
  const label = new Int32Array(w * h), out = [], stack = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || label[i]) continue;
    const id = out.length + 1;
    if (id > maxCount) break;
    const c = { x0: w, y0: h, x1: 0, y1: 0, n: 0, id };
    stack.push(i); label[i] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p - x) / w;
      c.n++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x;
      if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (mask[q] && !label[q]) { label[q] = id; stack.push(q); }
        }
      }
    }
    out.push(c);
  }
  return { list: out, label };
}

/** The left margin with only letter-sized red print kept, enlarged and cleaned for OCR. */
export function redMargin(img, from = 0.045, to = 0.2) {
  const { data, width: W, height: H } = img;
  const x0 = Math.round(W * from), x1 = Math.round(W * to), y0 = Math.round(H * 0.045), y1 = Math.round(H * 0.965);
  const w = x1 - x0, h = y1 - y0, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = ((y + y0) * W + x + x0) * 4, r = data[p], g = data[p + 1], b = data[p + 2];
      if (r > 110 && r - g > 50 && r - b > 28) mask[y * w + x] = 1;
    }
  }
  const { list, label } = components(mask, w, h);
  const keep = new Set(), glyphs = [];
  // letters cut off by the right edge belong to a red heading, not to an exercise number
  const cut = list.filter((c) => c.x1 >= w - 2 && c.y1 - c.y0 > H * 0.004);
  const heading = (c) => cut.some((k) => c.y0 < k.y1 + H * 0.004 && c.y1 > k.y0 - H * 0.004 && k.x0 - c.x1 < W * 0.09);
  for (const c of list) {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1, fill = c.n / (cw * ch);
    const letter = ch >= H * 0.0045 && ch <= H * 0.021 && cw <= W * 0.03 && fill > 0.16 && !heading(c);
    const dot = ch < H * 0.0045 && cw < W * 0.006 && c.n >= 4;
    const dash = ch < H * 0.004 && cw >= W * 0.003 && cw < W * 0.012;
    if (letter) { keep.add(c.id); glyphs.push(c); } else if (dot || dash) c.maybe = true;
  }
  // dots and dashes only count next to a letter or digit (as in 1.4-6)
  for (const c of list) {
    if (!c.maybe) continue;
    if (glyphs.some((g) => c.y0 >= g.y0 - 4 && c.y1 <= g.y1 + 6 && (Math.abs(c.x0 - g.x1) < W * 0.008 || Math.abs(g.x0 - c.x1) < W * 0.008))) keep.add(c.id);
  }
  const scale = 2, pad = 40, ow = w * scale + pad * 2, oh = h * scale + pad * 2;
  const out = new Uint8ClampedArray(ow * oh * 4).fill(255);
  for (let y = 0; y < h * scale; y++) {
    for (let x = 0; x < w * scale; x++) {
      const id = label[Math.floor(y / scale) * w + Math.floor(x / scale)];
      if (!id || !keep.has(id)) continue;
      const q = ((y + pad) * ow + x + pad) * 4;
      out[q] = out[q + 1] = out[q + 2] = 0;
    }
  }
  return {
    image: { data: out, width: ow, height: oh }, count: glyphs.length,
    toPage: (b) => ({ x: ((b.x0 - pad) / scale + x0) / W, y: ((b.y0 - pad) / scale + y0) / H, w: (b.x1 - b.x0) / scale / W, h: (b.y1 - b.y0) / scale / H }),
  };
}

/** Reads the OCR words of the margin into exercise marks and track numbers. */
export function readMargin(words) {
  const marks = [], tracks = [];
  const sorted = words.map((w) => ({ ...w, t: String(w.text).replace(/[^0-9a-z.\-]/gi, '') })).filter((w) => w.t).sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
  // words on the same height belong together ("3" + "a")
  const rows = [];
  for (const w of sorted) {
    const r = rows.find((q) => Math.abs((q.y + q.h / 2) - (w.box.y + w.box.h / 2)) < Math.max(q.h, w.box.h) * 0.55);
    if (r) { r.items.push(w); r.h = Math.max(r.h, w.box.h); } else rows.push({ y: w.box.y, h: w.box.h, items: [w] });
  }
  for (const r of rows) {
    r.items.sort((a, b) => a.box.x - b.box.x);
    for (const w of r.items) {
      const m = w.t.match(/^(\d)[.,](\d{1,3})(?:-(\d{1,3}))?$/);
      if (m) { w.used = true; tracks.push({ track: `${m[1]}.${Number(m[2])}${m[3] ? `-${Number(m[3])}` : ''}`, cd: Number(m[1]), from: Number(m[2]), to: m[3] ? Number(m[3]) : Number(m[2]), y: w.box.y, x: w.box.x, h: w.box.h, conf: w.confidence }); }
    }
    const rest = r.items.filter((w) => !w.used), t = rest.map((w) => w.t).join('').toLowerCase();
    const m = t.match(/^(\d{1,2})?([a-h])?$/);
    if (rest.length && m && (m[1] || m[2]) && Number(m[1] || 1) <= 20 && r.h > 0.0065) {
      marks.push({ num: m[1] ? Number(m[1]) : null, letter: m[2] || '', y: Math.min(...rest.map((w) => w.box.y)), x: rest[0].box.x, h: r.h, conf: Math.min(...rest.map((w) => w.confidence)) });
    }
  }
  return { marks, tracks };
}

/** Blank answer lines and tick boxes printed on the page. */
export function findFields(img) {
  const { data, width: W, height: H } = img;
  const dark = new Uint8Array(W * H), faint = new Uint8Array(W * H), tone = new Uint8Array(W * H);
  for (let i = 0, p = 0; i < dark.length; i++, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    tone[i] = (r * 3 + g * 6 + b) / 10;
    if (r - g > 45) continue; // red print or red pen
    if (tone[i] < 178) dark[i] = 1;
    if (tone[i] < 206) faint[i] = 1; // dotted and thin lines are often light grey in a scan
  }
  // ---- horizontal rules: long thin runs of dark pixels
  const minRun = Math.round(W * 0.018), maxRun = Math.round(W * 0.8), open = [], rules = [];
  const close = (r) => { if (r.y1 - r.y0 + 1 <= Math.max(5, H * 0.0028)) rules.push(r); };
  for (let y = Math.round(H * 0.07); y < Math.round(H * 0.955); y++) {
    const runs = [];
    let s = -1, gap = 0;
    for (let x = 0; x <= W; x++) {
      const on = x < W && faint[y * W + x];
      if (on) { if (s < 0) s = x; gap = 0; } else if (s >= 0 && ++gap > 4) { if (x - gap - s >= minRun) runs.push([s, x - gap]); s = -1; gap = 0; }
    }
    for (const [a, b] of runs) {
      const m = open.find((o) => o.y1 >= y - 2 && a <= o.x1 + 6 && b >= o.x0 - 6);
      if (m) { m.y1 = y; m.x0 = Math.min(m.x0, a); m.x1 = Math.max(m.x1, b); } else open.push({ x0: a, x1: b, y0: y, y1: y });
    }
    for (let i = open.length - 1; i >= 0; i--) if (open[i].y1 < y - 2) close(open.splice(i, 1)[0]);
  }
  open.forEach(close);
  const ink = (x0, y0, x1, y1) => {
    let n = 0, t = 0;
    for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { t++; n += dark[y * W + x]; }
    return t ? n / t : 1;
  };
  const grey = (x0, y0, x1, y1) => { let n = 0, t = 0; for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) { t++; n += faint[y * W + x]; } return t ? n / t : 1; };
  const up = Math.round(H * 0.0135);
  /** Share of rows between a and b with something drawn close to x: about 1 next to a frame, well below it next to letters. */
  const wall = (x, a, b) => { let n = 0, t = 0; for (let y = Math.max(0, a); y < Math.min(H, b); y++) { t++; for (let q = Math.max(0, x - 7); q <= Math.min(W - 1, x + 7); q++) if (faint[y * W + q]) { n++; break; } } return t ? n / t : 0; };
  /** Photos and drawings are never a place to write: above a blank there is evenly light paper. */
  const paper = (x0, x1, y, from = y - up, to = y - 3) => {
    let n = 0, t = 0, lo = 255, hi = 0; const seen = [];
    for (let yy = Math.max(0, from); yy < Math.min(H, to); yy += 2) for (let x = Math.max(0, x0); x < Math.min(W, x1); x += 3) { t++; const v = tone[yy * W + x]; if (v < 205) n++; else seen.push(v); }
    if (!t || n / t > 0.2) return false;
    seen.sort((a, b) => a - b); lo = seen[Math.floor(seen.length * 0.1)]; hi = seen[Math.floor(seen.length * 0.9)];
    return hi - lo < 26;
  };
  const photo = (x0, x1, y) => { let n = 0, t = 0; for (let yy = y + 4; yy < Math.min(H, y + Math.round(up * 0.6)); yy += 2) for (let x = Math.max(0, x0); x < Math.min(W, x1); x += 3) { t++; if (tone[yy * W + x] < 205) n++; } return t > 0 && n / t > 0.3; };
  // ---- "_ _ D _ _ _": rows of at least three short dashes with even gaps, one blank per word
  const dashes = [];
  { const lo = Math.round(W * 0.0035), hi = minRun; const live = [];
    for (let y = Math.round(H * 0.07); y < Math.round(H * 0.955); y++) {
      let s = -1;
      for (let x = 0; x <= W; x++) {
        const on = x < W && dark[y * W + x];
        if (on) { if (s < 0) s = x; } else if (s >= 0) { const len = x - s; if (len >= lo && len < hi) { const m = live.find((o) => o.y1 >= y - 1 && Math.abs(o.x0 - s) < 4 && Math.abs(o.x1 - x) < 4); if (m) m.y1 = y; else live.push({ x0: s, x1: x, y0: y, y1: y }); } s = -1; }
      }
      for (let i = live.length - 1; i >= 0; i--) if (live[i].y1 < y - 1) { const d = live.splice(i, 1)[0]; if (d.y1 - d.y0 + 1 <= Math.max(5, H * 0.0024) && ink(d.x0, d.y0 - up, d.x1, d.y0 - 2) < 0.03 && ink(d.x0, d.y1 + 3, d.x1, d.y1 + 3 + Math.round(up * 0.4)) < 0.05) dashes.push(d); }
    } }
  const rows = [];
  for (const d of dashes.sort((a, b) => a.x0 - b.x0)) { const r = rows.find((o) => Math.abs(o.y0 - d.y0) < H * 0.0025 && d.x0 - o.x1 < W * 0.03 && d.x0 >= o.x1 - 2); if (r) { r.x1 = d.x1; r.n++; } else rows.push({ ...d, n: 1 }); }
  const lines = rules.filter((r) => {
    const len = r.x1 - r.x0;
    if (len > maxRun) return false;
    // a table or box border has a vertical line standing on one of its ends
    const post = (x) => ink(x - 3, r.y0 - up * 2, x + 4, r.y0 - 3) > 0.12 && ink(x - 3, r.y0 - up * 2, x + 4, r.y0 - up) > 0.12;
    const drop = (x) => ink(x - 3, r.y1 + 3, x + 4, r.y1 + up) > 0.14;
    if ((post(r.x0) && post(r.x1)) || (drop(r.x0) && drop(r.x1))) return false;
    const small = Math.round(up * 0.8), a0 = r.y0 - small, a1 = r.y0 - 3, b0 = r.y1 + 3, b1 = r.y1 + small;
    if (len < W * 0.05 && ((wall(r.x0, a0, a1) > 0.9 && wall(r.x1, a0, a1) > 0.9) || (wall(r.x0, b0, b1) > 0.9 && wall(r.x1, b0, b1) > 0.9))) return false; // small frames around picture numbers
    if (len > W * 0.12 && [r.x0, r.x1].some((x) => wall(x, r.y0 - up * 2, a1) > 0.95 || wall(x, b0, r.y1 + up * 2) > 0.95)) return false; // one corner of a frame
    if (grey(r.x0 + 4, r.y0 - up, r.x1 - 4, r.y0 - 3) > 0.17) return false; // the lower edge of a line of small print
    if (!paper(r.x0 + 2, r.x1 - 2, r.y0) || photo(r.x0 + 2, r.x1 - 2, r.y1) || !paper(r.x0 + 2, r.x1 - 2, 0, r.y1 + 5, r.y1 + Math.round(up * 0.6))) return false;
    if (len > W * 0.12 && (post(r.x0) || post(r.x1) || drop(r.x0) || drop(r.x1))) return false; // one corner is enough for a long line
    // underlined words: the space above a blank is (almost) empty, below it too
    return ink(r.x0 + 4, r.y0 - up, r.x1 - 4, r.y0 - 3) < 0.13 && ink(r.x0 + 4, r.y1 + 3, r.x1 - 4, r.y1 + Math.round(up * 0.35)) < 0.09;
  });
  for (const r of rows) if (r.n >= 3 && r.x1 - r.x0 > W * 0.03 && paper(r.x0, r.x1, r.y0) && paper(r.x0, r.x1, 0, r.y1 + 5, r.y1 + Math.round(up * 0.6)) && !lines.some((l) => Math.abs(l.y0 - r.y0) < H * 0.006 && l.x0 < r.x1 && l.x1 > r.x0)) lines.push({ x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y1, dashed: true });
  const joined = [];
  for (const r of lines.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const m = joined.find((o) => Math.abs(o.y0 - r.y0) < H * 0.0035 && r.x0 - o.x1 < W * 0.008 && o.x0 - r.x1 < W * 0.008); // table cells next to each other stay apart
    if (m) { m.x0 = Math.min(m.x0, r.x0); m.x1 = Math.max(m.x1, r.x1); } else joined.push({ ...r });
  }
  const blanks = joined.filter((r) => r.x1 - r.x0 >= W * 0.03).map((r) => ({ type: 'line', x: r.x0 / W, y: (r.y0 - H * 0.0165) / H, w: (r.x1 - r.x0) / W, h: 0.0175 }));
  // ---- tick boxes: small hollow squares
  const { list } = components(dark, W, H, 200000);
  const boxes = [];
  /** A box has four filled corners and four closed sides; O has no corners, M and U have an open side. */
  const square = (c) => {
    const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1, q = Math.max(3, Math.round(w * 0.2)), a = Math.round(w * 0.36), b = Math.round(h * 0.36);
    const corner = [[c.x0, c.y0], [c.x1 - q + 1, c.y0], [c.x0, c.y1 - q + 1], [c.x1 - q + 1, c.y1 - q + 1]].every(([x, y]) => ink(x, y, x + q, y + q) > 0.21);
    return corner && ink(c.x0 + a, c.y0, c.x1 - a + 1, c.y0 + q) > 0.11 && ink(c.x0 + a, c.y1 - q + 1, c.x1 - a + 1, c.y1 + 1) > 0.11 && ink(c.x0, c.y0 + b, c.x0 + q, c.y1 - b + 1) > 0.11 && ink(c.x1 - q + 1, c.y0 + b, c.x1 + 1, c.y1 - b + 1) > 0.11;
  };
  for (const c of list) {
    const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
    if (cw < W * 0.0085 || cw > W * 0.02 || ch < W * 0.0085 || ch > W * 0.02 || cw / ch < 0.8 || cw / ch > 1.25) continue;
    const t = Math.max(2, Math.round(cw * 0.16)), edge = (a, b, d, e) => ink(a, b, d, e) > 0.24;
    if (edge(c.x0, c.y0, c.x1 + 1, c.y0 + t) && edge(c.x0, c.y1 - t + 1, c.x1 + 1, c.y1 + 1) && edge(c.x0, c.y0, c.x0 + t, c.y1 + 1) && edge(c.x1 - t + 1, c.y0, c.x1 + 1, c.y1 + 1)
      && ink(c.x0 + t * 2, c.y0 + t * 2, c.x1 - t * 2 + 1, c.y1 - t * 2 + 1) < 0.2 && square(c)) {
      boxes.push({ type: 'box', x: c.x0 / W, y: c.y0 / H, w: cw / W, h: ch / H });
    }
  }
  return [...blanks, ...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
}
