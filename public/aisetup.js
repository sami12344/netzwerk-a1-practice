// Owner page: switching on the AI, testing it, and letting it prepare all exercises of the attached books in advance.
import { $, esc, icon, api, loading } from './app.js';
import { buildPage, BOOKS } from './layout.js';
import { labels } from './tasks.js';
import { lexicon } from './explain.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const STEPS = `<ol class="osteps"><li>Open ${link('https://aistudio.google.com/apikey', 'Google AI Studio')} and sign in with your Google account.</li><li>Press <b>Create API key</b> and copy the key.</li>
  <li>Open your project in ${link('https://vercel.com/dashboard', 'Vercel')}, then <b>Settings → Environment Variables</b>. Name: <code>GEMINI_API_KEY</code>, value: the key. Choose <b>Production</b> and save.</li>
  <li>Open <b>Deployments</b>, press the three dots beside the newest one and choose <b>Redeploy</b>.</li><li>Come back here, load the page again and press <b>Test the AI</b>.</li></ol><p class="small muted">Treat the key like a password: never send it in a chat or an e-mail and never put it into the code. To use DeepSeek as well (paid), add <code>DEEPSEEK_API_KEY</code> the same way.</p>`;

export async function drawAI(box, books) {
  if (!box) return; box.innerHTML = `<h2 class="h-sm">AI help</h2>${loading('Loading…')}`;
  const s = await api('GET', '/api/ai').catch((e) => ({ error: e.message })), have = Object.keys(BOOKS).filter((b) => books[b]?.files);
  if (s.error) { box.innerHTML = `<h2 class="h-sm">AI help</h2><div class="note bad">${esc(s.error)}</div>`; return; }
  const why = { day: 'today’s free quota is used up', busy: 'busy, tried again soon', money: 'no balance left', model: 'not available', key: 'the key is not valid' }, on = s.order.length > 0;
  box.innerHTML = `<h2 class="h-sm">AI help</h2><p class="muted">Explains every page, shows how to solve the exercises with answers, and answers questions. ${on ? '' : 'It is not switched on yet. Google’s free plan is enough.'}</p>
    ${on ? `<table class="list">${s.order.map((m, i) => `<tr><td><b>${esc(m.by)}</b></td><td>${esc(m.model)}</td><td class="muted">${m.free ? 'free' : 'paid'}${m.resting ? `, ${why[m.resting.why] || 'resting'}` : i ? ', steps in when the one above is out' : ', used first'}</td></tr>`).join('')}</table>
      ${s.region ? '<div class="note warn">From your country Google allows only the paid plan. Set <code>GEMINI_PAID=1</code> after you switch on billing.</div>' : ''}
      <div class="row" style="margin-top:12px"><button class="btn" id="aitest">Test the AI</button><span id="aitmsg" role="status" class="muted"></span></div>
      ${have.length ? `<h3 style="margin:22px 0 6px">Prepare the books</h3><p class="muted">The AI works out every exercise once and the site keeps it, so it opens at once for all readers. The free plan allows only a limited number of requests a day: it stops when they are used up, and you go on the next day where it stopped. Keep this page open meanwhile.</p>
      <div class="row"><button class="btn" id="aiprep">${icon('spark', 17)} Prepare all exercises</button><label class="small"><input type="checkbox" id="aipages" checked> explain the pages as well</label></div><p id="aipmsg" role="status" class="muted" style="margin:10px 0 0"></p><div class="bar" id="aipbar" style="margin-top:8px" hidden><i style="width:0"></i></div>` : ''}
      <details class="custom"><summary>How to change the key</summary>${STEPS}</details>` : STEPS}`;
  if (!on) return;
  $('#aitest').onclick = async (ev) => { const b = ev.currentTarget, m = $('#aitmsg'); b.disabled = true; m.textContent = 'Asking…'; try { const r = await api('POST', '/api/ai/test', {}); m.innerHTML = `<span style="color:var(--good)">It works.</span> ${esc(r.model)} answered “${esc(r.answer)}” in ${r.seconds} seconds.`; } catch (e) { m.innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; } b.disabled = false; };
  const go = $('#aiprep'); let run = null;
  if (go) go.onclick = async () => {
    if (run) { run.stop = true; go.disabled = true; return; }
    run = { stop: false }; go.textContent = 'Stop'; $('#aipbar').hidden = false;
    const say = (t) => { if ($('#aipmsg')) $('#aipmsg').textContent = t; }, bar = (p) => { const i = $('#aipbar > i'); if (i) i.style.width = `${p}%`; };
    try { say(await prepareAll(have, books, { pages: $('#aipages').checked, run, say, bar })); } catch (e) { say(e.message); }
    run = null; if (!go.isConnected) return; go.disabled = false; go.innerHTML = `${icon('spark', 17)} Go on`;
  };
}

/** Works through the attached books page by page. Everything finished is kept on the server, so it can stop and go on at any time. */
async function prepareAll(have, books, { pages, run, say, bar }) {
  const ready = await api('GET', '/api/ai/ready'), L = lexicon(), todo = []; let total = 0, done = 0, skipped = 0;
  say('Looking at the pages…');
  for (const b of have) {
    let before = null;
    for (let n = 1; n <= books[b].pages && !run.stop; n += 8) {
      const part = await Promise.all(Array.from({ length: 8 }, (_, i) => n + i).filter((x) => x <= books[b].pages).map(async (x) => { const r = await fetch(`/api/books/${b}/file/${String(x).padStart(3, '0')}.json`); return r.ok ? { x, j: await r.json() } : null; }));
      for (const p of part.filter(Boolean)) {
        const raw = p.j.words.map(([text, line, first, x, y, w, h, conf, k]) => ({ text, line, first: !!first, conf, k, box: { x: x / 1e4, y: y / 1e4, w: w / 1e4, h: h / 1e4 } })), pg = buildPage({ raw, marks: p.j.marks, tracks: p.j.tracks, fields: p.j.fields, known: L.known, aspect: p.j.aspect });
        const l = labels(pg.exercises, before), page = p.x - BOOKS[b].offset, has = ready[`${b}:${page}`] || []; before = l.last; if (!pg.exercises.length) continue;
        const list = pg.exercises.filter((e, i, a) => a.findIndex((q) => q.id === e.id) === i).map((e) => ({ id: e.id, label: l.of[e.id], y: e.y0 })), miss = list.filter((e) => !has.includes(e.id)); total += list.length + (pages ? 1 : 0); done += list.length - miss.length + (pages && has.includes('page') ? 1 : 0);
        for (let i = 0; i < miss.length; i += 4) todo.push({ b, page, list: miss.slice(i, i + 4) }); if (pages && !has.includes('page')) todo.push({ b, page });
      }
    }
  }
  const at = () => `${done.toLocaleString()} of ${total.toLocaleString()} ready${skipped ? `, ${skipped} left out for now` : ''}`; bar(100 * done / total);
  for (const t of todo) {
    for (let tries = 0; ; tries++) {
      if (run.stop) return `Stopped. ${at()}.`;
      say(`${BOOKS[t.b].name}, page ${t.page}. ${at()}.`);
      try { const r = await api('POST', t.list ? '/api/ai/exercises' : '/api/ai/page', { book: t.b, page: t.page, prepare: true, ...(t.list ? { list: t.list } : {}) }), n = t.list ? Object.keys(r).length : 1; done += n; skipped += (t.list ? t.list.length : 1) - n; break; } catch (e) {
        if (e.until) return `Today’s free quota is used up. ${at()}. It starts again ${new Date(e.until).toLocaleString([], { weekday: 'long', hour: '2-digit', minute: '2-digit' })}; press “Go on” then.`;
        if (e.status === 503 || e.status === 403) throw e;
        if (e.status === 504 && t.list?.length > 1) { todo.push(...t.list.map((x) => ({ ...t, list: [x] }))); break; } // too much at once: one by one, at the end
        if (tries >= 3) { skipped += t.list ? t.list.length : 1; break; }
        say(`${e.message} Going on in a moment. ${at()}.`); for (let s = 0; s < (e.status === 429 ? 40 : 5) && !run.stop; s++) await wait(1000);
      }
    }
    bar(100 * done / total);
  }
  return `Finished. ${at()}.${skipped ? ' Press “Go on” to try the rest again.' : ''}`;
}
