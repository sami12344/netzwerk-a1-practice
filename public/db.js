// Storage in this browser (IndexedDB) for things that never leave the device: the learner's own PDFs and recordings,
// the text OCR read from them, and unsaved drafts.
let opening = null;
function open() {
  return (opening ||= new Promise((ok, no) => {
    const r = indexedDB.open('netzwerk-books', 1);
    r.onupgradeneeded = () => { for (const s of ['books', 'pages', 'media', 'drafts', 'misc']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); opening = null; }; ok(r.result); };
    r.onerror = () => { opening = null; no(r.error || new Error('Storage is not available in this browser window.')); };
  }));
}
const tx = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('Not enough free space on this device.')); });
};
export const idb = {
  get: (s, k) => tx(s, 'readonly', (o) => o.get(k)), put: (s, k, v) => tx(s, 'readwrite', (o) => o.put(v, k)), del: (s, k) => tx(s, 'readwrite', (o) => o.delete(k)),
  keys: (s, prefix) => tx(s, 'readonly', (o) => (prefix ? o.getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uffff`)) : o.getAllKeys())),
  all: (s, prefix) => tx(s, 'readonly', (o) => (prefix ? o.getAll(IDBKeyRange.bound(prefix, `${prefix}\uffff`)) : o.getAll())),
  clear: async (s, prefix) => { for (const k of await idb.keys(s, prefix)) await idb.del(s, k); },
};
/** Recognises a file again without reading all of it: size plus samples from start, middle and end. */
export async function fingerprint(file) {
  const n = 262144, parts = [file.slice(0, n), file.slice(Math.max(0, file.size / 2 - n / 2), file.size / 2 + n / 2), file.slice(Math.max(0, file.size - n))];
  const buf = await new Blob([...parts, String(file.size)]).arrayBuffer();
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}
