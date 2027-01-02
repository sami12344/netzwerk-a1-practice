// English subtitles for the reading voice. An attached book brings its own; for other PDFs the browser can translate by itself:
// Chrome on a computer has a translator that works on the device, free and without a key. It loads a language once, and only after a tap.

export class Subtitles {
  /** changed() is called when a sentence or the state of the translator is new. */
  constructor(changed = () => {}, env = globalThis, to = 'en') { this.changed = changed; this.env = env; this.pair = { sourceLanguage: 'de', targetLanguage: to }; this.state = 'unknown'; this.part = 0; this.known = new Map(); this.asked = new Set(); }
  set(s) { if (this.state !== s) { this.state = s; this.changed(); } }
  /** unknown -> none (no translator), ask (needs one download), load (downloading), ready */
  async check() {
    if (this.state !== 'unknown') return this.state;
    const T = this.env.Translator; if (!T?.availability) { this.set('none'); return this.state; }
    this.state = 'checking'; let a = 'unavailable';
    try { a = await T.availability(this.pair); } catch { /* blocked or not supported */ }
    if (a === 'available') await this.start(); else this.set(a === 'unavailable' ? 'none' : 'ask');
    return this.state;
  }
  /** Opens the translator. When its language still has to be downloaded this must come from a tap. */
  async start() {
    if (this.state === 'ready' || this.state === 'load') return this.state === 'ready';
    this.part = 0; this.set('load');
    try {
      this.t = await this.env.Translator.create({ ...this.pair, monitor: (m) => m.addEventListener('downloadprogress', (e) => { this.part = e.loaded; this.changed(); }) });
      this.set('ready'); return true;
    } catch { this.set('ask'); return false; }
  }
  /** The translated sentence if it is known. Otherwise it is asked for, and changed() tells when it is there. */
  get(text) {
    if (this.known.has(text)) return this.known.get(text);
    if (this.state === 'ready' && !this.asked.has(text)) {
      this.asked.add(text);
      Promise.resolve(this.t.translate(text.replace(/\s*…/g, ' …'))).then((en) => { this.known.set(text, String(en || '').trim()); this.changed(); }).catch(() => { this.known.set(text, ''); this.changed(); });
    }
    return null;
  }
}
