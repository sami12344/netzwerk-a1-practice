// Opens the learner's own PDF and reads its pages: text layer when there is one, otherwise OCR in this browser.
// Nothing is uploaded. Each page is read once and then kept on the device.
import { idb } from './db.js';
import { redMargin, readMargin, findFields } from './pagescan.js';

const OCR_VERSION = 7, OCR_WIDTH = 1800;
/** Strong computers read a page in two passes at the same time; others one after the other. */
const TWO = (navigator.hardwareConcurrency || 2) >= 6 && (navigator.deviceMemory || 4) >= 4;
let pdfjs = null; const workers = [];
async function lib() {
  if (!pdfjs) { pdfjs = await import('/vendor/pdf/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf/pdf.worker.min.mjs'; }
  return pdfjs;
}
/** Opens a PDF from a Blob in slices, so a 200 MB scan does not have to fit in memory. */
export async function openPdf(blob) {
  const L = await lib();
  const t = new L.PDFDataRangeTransport(blob.size, null);
  t.requestDataRange = async (a, b) => { t.onDataRange(a, new Uint8Array(await blob.slice(a, b).arrayBuffer())); };
  return L.getDocument({ range: t, length: blob.size, rangeChunkSize: 1 << 19, disableAutoFetch: true, disableStream: true, wasmUrl: '/vendor/pdf/wasm/', isEvalSupported: false }).promise;
}
export async function renderPage(pdf, n, width, canvas = document.createElement('canvas'), track) {
  const page = await pdf.getPage(n), base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: width / base.width });
  canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
  const task = page.render({ canvasContext: canvas.getContext('2d', { willReadFrequently: true }), viewport: vp, background: '#fff' });
  if (track) track(task);
  await task.promise;
  page.cleanup();
  return canvas;
}
async function reader(k = 0) {
  workers[k] ||= (async () => {
    const { createWorker, OEM } = (await import('/vendor/ocr/tesseract.esm.min.js')).default;
    const base = `${location.origin}/vendor/ocr`; // full addresses: the OCR worker does not accept relative ones
    return createWorker('deu', OEM.LSTM_ONLY, { workerPath: `${base}/worker.min.js`, corePath: `${base}/core`, langPath: `${base}/lang`, workerBlobURL: false, gzip: false }); // the file is stored without its .gz name; the engine detects the compression itself
  })().catch((e) => { workers[k] = null; throw e; });
  return workers[k];
}
const flat = (blocks) => { const out = []; let line = 0; for (const b of blocks || []) for (const p of b.paragraphs) for (const l of p.lines) { line++; l.words.forEach((w, i) => out.push({ text: w.text, confidence: w.confidence, bbox: w.bbox, line, first: i === 0 })); } return out; };

/** Words from a PDF that already contains text. */
async function textLayer(pdf, n) {
  const page = await pdf.getPage(n), vp = page.getViewport({ scale: 1 }), { items } = await page.getTextContent();
  const out = []; let line = 0, lastY = null;
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    const [, , , d, e, f] = it.transform, h = Math.abs(d) || it.height || 10, [x, y] = vp.convertToViewportPoint(e, f);
    if (lastY == null || Math.abs(y - lastY) > h * 0.4) line++;
    lastY = y;
    let at = 0; const per = it.width / it.str.length;
    it.str.split(/(\s+)/).forEach((t) => { if (t.trim()) out.push({ text: t, conf: 99, line, first: at === 0, box: { x: (x + at * per) / vp.width, y: (y - h * 0.8) / vp.height, w: (t.length * per) / vp.width, h: h / vp.height } }); at += t.length; });
  }
  return out;
}

const jobs = []; let busy = false; const waiting = new Map(), dropped = new Set();
/** Forgets the recognised pages of a PDF that is no longer used, also the one that is being read right now. */
export function forgetPages(fp) { dropped.add(fp); return idb.clear('pages', `${fp}:`); }
/** Reads one page. Pages asked for by the learner jump ahead of background work. */
export function readPage(book, pdf, n, { urgent = true } = {}) {
  const key = `${book.fp}:${String(n).padStart(3, '0')}`; dropped.delete(book.fp);
  if (waiting.has(key)) { const j = jobs.find((x) => x.key === key); if (j && urgent) j.urgent = true; return waiting.get(key); }
  const p = (async () => {
    const hit = await idb.get('pages', key).catch(() => null);
    if (hit && hit.v === OCR_VERSION) return hit;
    return new Promise((ok, no) => { jobs.push({ key, book, pdf, n, urgent, ok, no }); pump(); });
  })().finally(() => waiting.delete(key));
  waiting.set(key, p);
  return p;
}
export const cancelBackground = () => { for (let i = jobs.length - 1; i >= 0; i--) if (!jobs[i].urgent) jobs.splice(i, 1)[0].no(new Error('cancelled')); };
async function pump() {
  if (busy || !jobs.length) return;
  busy = true;
  const i = Math.max(0, jobs.findIndex((j) => j.urgent)), j = jobs.splice(i, 1)[0];
  try { const r = j.run ? await j.run() : await scan(j.pdf, j.n); if (!j.run && !dropped.has(j.book.fp)) await idb.put('pages', j.key, r).catch(() => {}); j.ok(r); } catch (e) { j.no(e); } finally { busy = false; pump(); }
}
/** Which of the two books a PDF is, read from its first pages: 'kb', 'ub', or null when they do not say. */
export function whichBook(pdf) {
  return new Promise((ok, no) => { jobs.push({ key: `cover:${Math.random()}`, urgent: true, run: () => cover(pdf), ok, no }); pump(); });
}
export function bookName(text) { const t = text.toLowerCase().replace(/u\u0308/g, 'ü'), ub = /[üu]bungs\s?buch/.test(t), kb = /kurs\s?buch/.test(t); return ub === kb ? null : ub ? 'ub' : 'kb'; }
async function cover(pdf) {
  for (let n = 1; n <= Math.min(3, pdf.numPages); n++) {
    let words = await textLayer(pdf, n).catch(() => []);
    if (words.length < 3) { const w = await reader(); await w.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' }); const r = await w.recognize(await renderPage(pdf, n, 1100), {}, { blocks: true, text: false }); words = flat(r.data.blocks); }
    const is = bookName(words.map((x) => x.text).join(' ')); if (is) return is;
  }
  return null;
}
async function scan(pdf, n) {
  const canvas = await renderPage(pdf, n, OCR_WIDTH), W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, W, H), m = redMargin(img), fields = findFields(img);
  const w = await reader();
  let marks = [], tracks = [];
  if (m.count) {
    const c = document.createElement('canvas'); c.width = m.image.width; c.height = m.image.height;
    c.getContext('2d').putImageData(new ImageData(m.image.data, m.image.width, m.image.height), 0, 0);
    await w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789abcdefgh.-' });
    const r = await w.recognize(c, {}, { blocks: true, text: false });
    ({ marks, tracks } = readMargin(flat(r.data.blocks).map((x) => ({ text: x.text, confidence: x.confidence, box: m.toPage(x.bbox) }))));
  }
  let raw = await textLayer(pdf, n).catch(() => []), extra = [], source = 'text';
  if (raw.length < 15) {
    source = 'ocr';
    const pass = async (wk, mode, pic) => { await wk.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: '' }); const r = await wk.recognize(pic, {}, { blocks: true, text: false }); return flat(r.data.blocks).map((x) => ({ text: x.text, conf: x.confidence, line: x.line, first: x.first, box: { x: x.bbox.x0 / W, y: x.bbox.y0 / H, w: (x.bbox.x1 - x.bbox.x0) / W, h: (x.bbox.y1 - x.bbox.y0) / H } })); };
    // second pass: single words anywhere on a high-contrast copy, which finds labels inside pictures and coloured boxes
    const strong = document.createElement('canvas'); strong.width = W; strong.height = H;
    for (let i = 0, d = img.data; i < d.length; i += 4) { const v = Math.min(d[i], d[i + 1], d[i + 2]); d[i] = d[i + 1] = d[i + 2] = v < 90 ? 0 : v > 222 ? 255 : ((v - 90) * 255) / 132; }
    strong.getContext('2d').putImageData(img, 0, 0);
    if (TWO) [raw, extra] = await Promise.all([pass(w, '3', canvas), reader(1).then((x) => pass(x, '11', strong)).catch(() => [])]);
    else { raw = await pass(w, '3', canvas); extra = await pass(w, '11', strong).catch(() => []); }
    strong.width = strong.height = 0;
  }
  canvas.width = canvas.height = 0;
  return { v: OCR_VERSION, raw, extra, marks, tracks, fields, aspect: W / H, source };
}
/** Plain text of a PDF such as the official solutions (needs a text layer). */
export async function pdfText(blob, onPage) {
  const pdf = await openPdf(blob), out = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const { items } = await (await pdf.getPage(i)).getTextContent(); let y = null, s = '';
    for (const it of items) { const ny = Math.round(it.transform[5]); if (y !== null && Math.abs(ny - y) > 3) s += '\n'; else if (s && !/\s$/.test(s) && it.str) s += ' '; s += it.str; y = ny; }
    out.push(s); if (onPage) onPage(i, pdf.numPages);
  }
  return out.join('\n');
}
