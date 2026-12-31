// The AI section beside a book page: what the page is about, its grammar, and questions about it. The exercises use the same connection for
// "how to solve" and the answers. Nothing is sent before the learner has agreed once; what was explained before opens without asking the AI again.
import { app, $, $$, esc, icon, api, local, lang, toast } from './app.js';
import { richText } from './tasks.js';

/** Shows Bengali to learners who chose Bengali, otherwise English. */
export const tx = (en, bn) => (lang() === 'bn' && bn ? `<span lang="bn">${esc(bn)}</span>` : esc(en));
const plain = (en, bn) => (lang() === 'bn' && bn ? bn : en);
const QUICK = [['Explain the grammar with easy examples.', 'সহজ উদাহরণ দিয়ে ব্যাকরণ বুঝিয়ে দিন।'], ['Which words should I learn first?', 'কোন শব্দগুলো আগে শিখব?'], ['Give me 5 short practice questions.', '৫টি ছোট অনুশীলনী প্রশ্ন দিন।'], ['Practise a short dialogue with me.', 'আমার সাথে ছোট একটি সংলাপ অনুশীলন করুন।']];

export function createHelp({ R, own, texts, redraw, openTab }) {
  const mem = new Map();
  const cur = () => { const k = `${R.book}:${own() ? R.file.fp : ''}:${R.page}`; if (!mem.has(k)) mem.set(k, { ex: {}, busy: new Set(), err: {}, chat: [], about: null, page: R.page }); return mem.get(k); };
  const on = () => !!R.status.enabled, agreed = () => local.get('nw.aiOk', false);

  /** A learner's own PDF is not on the server, so its page goes along with the request. */
  function picture() {
    const c = $('#pcanvas'); if (!c || !c.width) return '';
    const w = Math.min(1200, c.width), o = document.createElement('canvas'); o.width = w; o.height = Math.round(c.height * w / c.width); const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', 0.72);
  }
  const body = (extra = {}, send = true) => ({ book: R.book, page: R.page, ...(own() ? { own: R.file.fp, ...(send ? { text: texts(), image: picture() } : {}) } : {}), ...extra });
  const still = (m) => cur() === m;

  /** What is already explained on this page. Asked once per page, and only when the exercises or the AI section are open. */
  function load() {
    const m = cur(); if (m.asked) return m.ready; m.asked = true; m.ready = false;
    api('POST', '/api/ai/saved', body({}, false)).then((r) => { Object.assign(m.ex, r.ex); m.about ||= r.about; }).catch(() => {}).then(() => { m.ready = true; if (still(m)) redraw(); });
    return false;
  }
  /** Lets the AI prepare one exercise, and the next ones on the page with it: up to four cost one request. */
  async function prepare(list, first, redo = false) {
    const m = cur(), i = list.findIndex((x) => x.id === first), free = (x) => (redo ? x.id === first : !m.ex[x.id] && !m.busy.has(x.id)), want = [...list.slice(i), ...list.slice(0, i)].filter(free).slice(0, 4); if (!want.length || !want.some((x) => x.id === first)) return;
    want.forEach((x) => { m.busy.add(x.id); delete m.err[x.id]; }); if (still(m)) redraw();
    const get = async (part) => { const r = await api('POST', '/api/ai/exercises', body({ list: part, ...(redo ? { redo } : {}) })); Object.assign(m.ex, r); part.forEach((x) => { if (!r[x.id]) m.err[x.id] = 'The AI could not find this exercise on the page.'; }); };
    const done = (l) => l.forEach((x) => m.busy.delete(x.id)), no = (e) => { m.err[first] = e.message; };
    try { await get(want); } catch (e) { if (e.status === 504 && want.length > 1) { done(want.slice(1)); try { await get(want.slice(0, 1)); } catch (e2) { no(e2); } } else no(e); } // too much at once: only the open one
    done(want); if (still(m)) redraw();
  }
  async function explain(redo = false) {
    const m = cur(); m.busyPage = true; m.errPage = ''; if (still(m)) redraw();
    try { m.about = await api('POST', '/api/ai/page', body(redo ? { redo } : {})); } catch (e) { m.errPage = e.message; }
    m.busyPage = false; if (still(m)) redraw();
  }
  async function send(question) {
    const m = cur(), q = String(question || '').trim(); if (!q || m.wait) return;
    const history = m.chat.filter((x) => !x.error).map(({ me, text }) => ({ me, text })), focus = m.focus; m.chat = m.chat.filter((x) => !x.error); m.chat.push({ me: true, text: q, focus }); m.draft = ''; m.focus = null; m.wait = true; if (still(m)) { redraw(); toEnd(); }
    try { const r = await api('POST', '/api/ai/chat', body({ question: q, about: focus?.text || '', history, lang: lang() })); m.chat.push({ me: false, text: r.answer, next: r.next }); } catch (e) { m.chat.push({ me: false, error: e.message, q, focus }); }
    m.wait = false; if (still(m)) { redraw(); toEnd(); }
  }
  const toEnd = () => { const b = $('#pbody'), l = $$('.aim', b).at(-1); if (!l) return; b.scrollTop += l.getBoundingClientRect().top - b.getBoundingClientRect().top - 70; };
  /** Opens the AI section. With a question it is sent at once, otherwise the learner writes it. focus: { label, text } is what it is about. */
  function ask(question, focus = null) { const m = cur(); if (focus) m.focus = focus; if (question) m.draft = question; openTab(); if (question && on() && agreed()) send(question); else if (!question) $('#aiq')?.focus({ preventScroll: true }); }

  // ---------------------------------------------------------------- what the learner sees
  const start = () => `<div class="aicard"><h3>${icon('spark', 18)} ${tx('Before you start', 'শুরু করার আগে')}</h3><p>${tx(`AI help comes from ${R.status.by}. The page you are on and what you write here are sent there.`, `AI সাহায্য দেয় ${R.status.by}। আপনি যে পাতায় আছেন এবং এখানে যা লেখেন তা সেখানে পাঠানো হয়।`)}</p><ul>${R.status.free ? `<li>${tx('It is free. In return Google may read these texts and use them to improve its products, so write nothing private.', 'এটি ফ্রি। বিনিময়ে Google এই লেখাগুলো পড়তে ও নিজের পণ্য উন্নত করতে ব্যবহার করতে পারে, তাই ব্যক্তিগত কিছু লিখবেন না।')}</li>` : `<li>${tx('Please write nothing private.', 'ব্যক্তিগত কিছু লিখবেন না।')}</li>`}<li>${tx('AI can be wrong. Your official solutions always count more.', 'AI ভুল করতে পারে। অফিসিয়াল সমাধানই আসল।')}</li></ul><button class="btn primary" data-agree>${tx('I am 18 or older, use AI help', 'আমার বয়স ১৮ বা বেশি, AI সাহায্য চালু করুন')}</button></div>`;
  const off = () => (R.status.region ? `<div class="aicard"><h3>${icon('spark', 18)} AI help</h3><p>The free AI of this site cannot be used from your country. Everything else works as usual.</p></div>`
    : app.user?.admin ? `<div class="aicard"><h3>${icon('spark', 18)} Switch on the free AI</h3><p>It explains every page, shows how to solve the exercises and answers questions. You need one free key from Google; it takes about three minutes.</p><a class="btn primary" href="#/admin">Show me how</a></div>`
      : `<div class="aicard"><h3>${icon('spark', 18)} AI help</h3><p>${tx('AI help is not switched on for this site yet. Tapping words, reading aloud and the exercises work without it.', 'এই সাইটে AI সাহায্য এখনও চালু হয়নি। শব্দে চাপ দেওয়া, জোরে পড়া ও অনুশীলন এটি ছাড়াই চলে।')}</p></div>`);
  /** What stands between the learner and the AI, or nothing. */
  const gate = () => (!on() ? off() : !agreed() ? start() : '');
  const de = (t) => `<span lang="de">${esc(t)}</span><button class="listen tiny" data-say="${esc(t)}" aria-label="Listen: ${esc(t)}">${icon('vol')}</button>`;
  function about(m) {
    const a = m.about, wait = (t) => `<div class="aiwait"><span class="spinner"></span> ${t}</div>`;
    if (m.busyPage) return wait(tx('Reading the page. This takes about 10 to 30 seconds.', 'পাতাটি পড়া হচ্ছে। ১০ থেকে ৩০ সেকেন্ড লাগে।'));
    if (!a) return `${m.errPage ? `<div class="note bad small">${esc(m.errPage)}</div>` : ''}<button class="btn aigo" data-explain>${icon('spark', 17)} ${tx('Explain this page', 'এই পাতাটি বুঝিয়ে দিন')}</button>`;
    return `<section class="aiabout"><h3>${tx('What this page is about', 'এই পাতায় কী আছে')}</h3><p>${tx(a.about_en, a.about_bn)}</p>
      ${a.grammar.length ? `<h3>${tx('Grammar', 'ব্যাকরণ')}</h3>${a.grammar.map((g, i) => `<details class="aig" ${i ? '' : 'open'}><summary>${esc(g.title)}</summary><p>${tx(g.en, g.bn)}</p><ul class="aiex">${g.examples.map((x) => `<li>${de(x.de)}<span class="muted">${tx(x.en, x.bn)}</span></li>`).join('')}</ul></details>`).join('')}` : ''}
      ${a.phrases.length ? `<h3>${tx('Useful sentences', 'দরকারি বাক্য')}</h3><ul class="aiex">${a.phrases.map((x) => `<li>${de(x.de)}<span class="muted">${tx(x.en, x.bn)}</span></li>`).join('')}</ul>` : ''}
      <p class="aisrc">${tx('Written by AI, so it can be wrong.', 'AI-এর লেখা, তাই ভুল থাকতে পারে।')}${app.user?.admin && on() ? ' <button class="link" data-explain="new">Write it again</button>' : ''}</p></section>`;
  }
  function draw() {
    const box = $('#pbody'), m = cur(), y = box.scrollTop, g = gate(), had = document.activeElement?.id === 'aiq'; load();
    box.classList.add('is-ai');
    box.innerHTML = `<div class="aitop">${g && m.about ? about(m) + g : g || about(m)}
      <div class="aichat" id="aichat" aria-live="polite">${m.chat.map((x, i) => (x.me ? `<div class="aim me">${x.focus ? `<span class="aifocus">${esc(x.focus.label)}</span>` : ''}${esc(x.text)}</div>` : x.error ? `<div class="aim err">${esc(x.error)} <button class="link" data-again="${i}">Try again</button></div>` : `<div class="aim it">${richText(x.text, true)}</div>${i === m.chat.length - 1 && !m.wait && x.next?.length ? `<div class="aiq">${x.next.map((q) => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}`)).join('')}${m.wait ? `<div class="aim it aiwait"><span class="spinner"></span> ${tx('Thinking…', 'ভাবছে…')}</div>` : ''}</div>
      ${g || m.chat.length ? '' : `<div class="aiq">${QUICK.map((q) => `<button data-q="${esc(plain(...q))}">${tx(...q)}</button>`).join('')}</div>`}</div>
      ${g ? '' : `<form class="askbar" id="askbar">${m.focus ? `<div class="aiab"><span>${tx('About:', 'বিষয়:')} <b lang="de">${esc(m.focus.label)}</b></span><button type="button" class="ib" data-nofocus aria-label="Ask about the whole page instead">${icon('x', 15)}</button></div>` : ''}<textarea id="aiq" rows="1" maxlength="800" aria-label="${esc(plain('Ask about this page', 'এই পাতা নিয়ে প্রশ্ন করুন'))}" placeholder="${esc(plain('Ask about this page …', 'এই পাতা নিয়ে প্রশ্ন করুন …'))}">${esc(m.draft || '')}</textarea><button class="btn primary" id="aisend" aria-label="Send" ${m.wait ? 'disabled' : ''}>${icon('right', 19)}</button></form>`}`;
    box.scrollTop = y;
    const q = $('#aiq'); if (q) {
      const grow = () => { q.style.height = 'auto'; q.style.height = `${Math.min(130, q.scrollHeight + 2)}px`; }; grow(); if (had) q.focus({ preventScroll: true });
      q.oninput = () => { m.draft = q.value; grow(); }; q.onkeydown = (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && !matchMedia('(pointer: coarse)').matches) { ev.preventDefault(); send(q.value); } };
      $('#askbar').onsubmit = (ev) => { ev.preventDefault(); if (!q.value.trim()) { q.focus(); return; } send(q.value); };
    }
  }
  /** Clicks anywhere in the panel that belong to the AI. Returns true when it was one. */
  function click(ev) {
    const t = ev.target.closest('[data-agree], [data-explain], [data-q], [data-again], [data-nofocus]'); if (!t) return false;
    const m = cur(), d = t.dataset;
    if ('agree' in d) { local.set('nw.aiOk', true); redraw(); if (R.tab === 'ai' && m.draft) send(m.draft); } else if ('explain' in d) explain(d.explain === 'new'); else if ('q' in d) send(d.q); else if ('again' in d) { const x = m.chat[Number(d.again)]; m.chat.splice(Number(d.again) - 1, 2); m.focus = x.focus; send(x.q); } else { m.focus = null; draw(); }
    return true;
  }
  return { cur, load, prepare, ask, draw, click, gate, on, agreed, toast };
}
