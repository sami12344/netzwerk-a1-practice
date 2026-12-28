// Copies the PDF and OCR engines from node_modules into public/vendor, so the browser loads them from this site only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = path.join(ROOT, 'node_modules'), OUT = path.join(ROOT, 'public', 'vendor');
const copy = (from, to) => { const t = path.join(OUT, to); fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(path.join(NM, from), t); };
copy('pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf/pdf.min.mjs');
copy('pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf/pdf.worker.min.mjs');
copy('pdfjs-dist/LICENSE', 'pdf/LICENSE');
for (const f of fs.readdirSync(path.join(NM, 'pdfjs-dist/wasm')).filter((x) => /^(jbig2|openjpeg|qcms|LICENSE)/.test(x))) copy(`pdfjs-dist/wasm/${f}`, `pdf/wasm/${f}`);
copy('tesseract.js/dist/tesseract.esm.min.js', 'ocr/tesseract.esm.min.js');
copy('tesseract.js/dist/worker.min.js', 'ocr/worker.min.js');
copy('tesseract.js/LICENSE.md', 'ocr/LICENSE.md');
for (const f of ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm']) copy(`tesseract.js-core/${f}.wasm.js`, `ocr/core/${f}.wasm.js`);
// Still gzip data, but without the .gz name: download managers such as IDM intercept .gz requests and hand the page an empty file.
copy('@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz', 'ocr/lang/deu.traineddata');
console.log('public/vendor is ready');
