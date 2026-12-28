// Hören: the learner's own official recordings linked to book exercises, checked extra videos, and practice sets with a computer voice.
import { app, $, $$, esc, icon, api, toast, view, loading, speak, stopSpeaking, xpPop, meaning, lang, practiceTabs } from './app.js';
import { idb } from './db.js';
import { compareWords } from './grade.js';
import { tappable, lexicon, native } from './explain.js';
import { LISTEN_SETS } from './plan-engine.js';

export const KLETT = 'https://www.klett-sprachen.de/netzwerk-neu/medienA1';
const ALLANGO = 'https://www.allango.net/library?searchString=Netzwerk%20neu';
// Uploader and title of every video were checked with YouTube on 28 Dec 2026: all are on DW's own channel (@dwlearngerman).
const VIDEOS = [
  { id: 'dC6ZGLzdaTs', title: 'Folge 1: Hallo!', ch: [1] }, { id: 'upvuC9FR-xU', title: 'Folge 2: Kein Problem!', ch: [1] }, { id: 'idFrq0H1Af0', title: 'Folge 3: Tschüss!', ch: [1] }, { id: '-qAuGimugds', title: 'Folge 4: Von A bis Z', ch: [1] },
  { id: 'p1dci7nBJRo', title: 'Folge 9: Zahlen von 1 bis 100', ch: [2] }, { id: '5wyalwdmpzk', title: 'Folge 10: Wichtige Nummern', ch: [2] }, { id: 'IQ3cDBISOao', title: 'Folge 17: Ich war schon in Berlin', ch: [3] }, { id: 'sEu2PqmGrgw', title: 'Folge 46: Ich mag (nicht)!', ch: [4] },
  { id: '2v6H7fnWuts', title: 'Folge 36: Zu spät?!', ch: [5] }, { id: 'oJmH9eD7Lao', title: 'Folge 64: Mein Bruder', ch: [5] }, { id: 'YRWehEtSPQY', title: 'Folge 26: Meine Wohnung', ch: [9] }, { id: 'eYaoCcvPd_U', title: 'Folge 60: Schick!', ch: [11] },
  { id: '4-eDoThe6qo', title: 'Nicos Weg: the whole A1 film', ch: [] },
];
const BOOK = { kb: 'Kursbuch', ub: 'Übungsbuch' };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
let items = null;
const load = async (fresh) => (items = !items || fresh ? await api('GET', '/api/listening') : items);
const save = async (x) => { const { id, updatedAt, ...d } = x; void updatedAt; await api('PUT', `/api/listening/${encodeURIComponent(id)}`, d); const i = items.findIndex((y) => y.id === id); if (i >= 0) items[i] = x; else items.push(x); };

// ================================================================== adding files
/** Guesses "1.4" from names such as NWneu_A1_KB_1_04.mp3, 1-04 Track.mp3 or CD1_Track04.mp3 */
export function guessTrack(name) {
  const n = name.replace(/\.[a-z0-9]+$/i, '').replace(/A1(\.\d)?|607\d{3}|978\d+/gi, ' ');
  const m = n.match(/CD[\s_-]*(\d)\D{0,12}?(\d{1,3})(?!\d)/i) || n.match(/(?:^|[^\d])([1-4])[._\s-]+(\d{1,3})(?!\d)/) || n.match(/(?:^|[^\d])([1-4])(\d{2})(?!\d)/);
  const book = /(^|[^a-z])(ub|üb|ueb|uebungsbuch|übungsbuch|arbeitsbuch)([^a-z]|$)/i.test(n) ? 'ub' : /(^|[^a-z])(kb|kursbuch)([^a-z]|$)/i.test(n) ? 'kb' : null;
  return { book, track: m ? `${Number(m[1])}.${Number(m[2])}` : null };
}
/** Minimal ZIP reader (stored and deflated entries), so Klett's ZIP downloads can be added directly. */
async function unzip(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer()); let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This ZIP file could not be read.');
  const n = tail.getUint16(e + 10, true), dir = new DataView(await file.slice(tail.getUint32(e + 16, true), tail.getUint32(e + 16, true) + tail.getUint32(e + 12, true)).arrayBuffer()), out = [];
  for (let i = 0, p = 0; i < n && p < dir.byteLength; i++) {
    const method = dir.getUint16(p + 10, true), size = dir.getUint32(p + 20, true), nl = dir.getUint16(p + 28, true), xl = dir.getUint16(p + 30, true), cl = dir.getUint16(p + 32, true), at = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, dir.byteOffset + p + 46, nl)); p += 46 + nl + xl + cl;
    if (!/\.(mp3|m4a|wav|ogg|mp4|m4v|webm)$/i.test(name) || /__MACOSX/.test(name)) continue;
    const h = new DataView(await file.slice(at, at + 30).arrayBuffer()), start = at + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = file.slice(start, start + size);
    const type = /\.mp3$/i.test(name) ? 'audio/mpeg' : /\.(mp4|m4v)$/i.test(name) ? 'video/mp4' : /\.webm$/i.test(name) ? 'video/webm' : 'audio/mp4';
    const blob = method === 0 ? raw : await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    out.push(new File([blob], name.split('/').pop(), { type }));
  }
  return out;
}
async function addFiles(list, preset, onStep) {
  let files = []; for (const f of list) files.push(...(/\.zip$/i.test(f.name) ? await unzip(f) : [f]));
  files = files.filter((f) => /^(audio|video)\//.test(f.type) || /\.(mp3|m4a|wav|ogg|mp4|m4v|webm)$/i.test(f.name));
  await load(); const added = [];
  for (const [i, f] of files.entries()) {
    if (onStep) onStep(i + 1, files.length);
    const known = items.find((x) => x.file === f.name && x.size === f.size), g = guessTrack(f.name);
    const x = known || { id: `m-${uid()}`, kind: 'file', file: f.name, size: f.size, video: /^video\//.test(f.type) || /\.(mp4|m4v|webm)$/i.test(f.name), book: preset?.book || g.book, track: preset?.track || g.track, page: preset?.page || null, exercise: preset?.exercise || null, chapter: preset?.chapter || null, confirmed: !!preset };
    await idb.put('media', x.id, f); if (!known) await save(x); added.push(x);
  }
  return added;
}

// ================================================================== the player
/** Finds pauses in a recording, so single sentences can be repeated without a transcript. */
async function segments(blob) {
  if (blob.size > 25e6) return [];
  const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 8000, 8000), buf = await ctx.decodeAudioData(await blob.arrayBuffer()), d = buf.getChannelData(0), hop = Math.round(buf.sampleRate * 0.05), rms = [];
  for (let i = 0; i < d.length; i += hop) { let s = 0; for (let k = i; k < Math.min(d.length, i + hop); k++) s += d[k] * d[k]; rms.push(Math.sqrt(s / hop)); }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.9)] || 0, th = loud * 0.09, out = []; let a = null, quiet = 0;
  rms.forEach((v, i) => { if (v > th) { if (a == null) a = i; quiet = 0; } else if (a != null && ++quiet >= 8) { if (i - quiet - a > 5) out.push([Math.max(0, a * 0.05 - 0.12), (i - quiet) * 0.05 + 0.2]); a = null; quiet = 0; } });
  if (a != null) out.push([Math.max(0, a * 0.05 - 0.12), buf.duration]);
  return out.length > 1 ? out : [];
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
async function mountPlayer(host, x) {
  const blob = await idb.get('media', x.id).catch(() => null);
  if (!blob) { host.innerHTML = `<div class="note warn small">“${esc(x.file)}” is not on this device. Recordings stay on the device where you added them. <label class="link">Add the file here<input type="file" accept="audio/*,video/*,.zip" hidden></label></div>`; $('input', host).onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; if (/\.zip$/i.test(f.name)) await addFiles([f]); else await idb.put('media', x.id, f); mountPlayer(host, x); }; return; }
  const url = URL.createObjectURL(blob);
  host.innerHTML = `<div class="player">${x.video ? `<video src="${url}" playsinline></video>` : `<audio src="${url}"></audio>`}
    <div class="pbar"><button class="listen" data-p="play" aria-label="Play">${icon('play')}</button><button class="ib" data-p="back" aria-label="Back 5 seconds">−5</button><button class="ib" data-p="fwd" aria-label="Forward 5 seconds">+5</button><input type="range" min="0" max="1000" value="0" aria-label="Position"><span class="time small">0:00</span>
      <select aria-label="Speed">${[0.6, 0.75, 0.9, 1, 1.25].map((s) => `<option value="${s}" ${s === 1 ? 'selected' : ''}>${s}×</option>`).join('')}</select></div>
    <div class="pbar"><button class="btn small soft" data-p="prev" hidden>${icon('left', 14)} Sentence</button><button class="btn small soft" data-p="again" hidden>${icon('sync', 14)} Repeat sentence</button><button class="btn small soft" data-p="next" hidden>Sentence ${icon('right', 14)}</button><button class="btn small ghost" data-p="ab" aria-pressed="false">Loop from here</button><span class="small muted" data-seg></span></div></div>`;
  const m = $('audio, video', host), r = $('input[type=range]', host), b = (k) => $(`[data-p="${k}"]`, host); let seg = [], cur = -1, stopAt = null, A = null, Bp = null;
  const ui = () => { b('play').innerHTML = icon(m.paused ? 'play' : 'pause'); b('play').setAttribute('aria-label', m.paused ? 'Play' : 'Pause'); };
  m.onplay = m.onpause = ui;
  m.ontimeupdate = () => { if (m.duration) { r.value = (1000 * m.currentTime) / m.duration; $('.time', host).textContent = `${mmss(m.currentTime)} / ${mmss(m.duration)}`; } if (stopAt != null && m.currentTime >= stopAt) { m.pause(); stopAt = null; } if (A != null && Bp != null && m.currentTime >= Bp) m.currentTime = A; };
  r.oninput = () => { if (m.duration) m.currentTime = (r.value / 1000) * m.duration; };
  $('select', host).onchange = (ev) => { m.playbackRate = Number(ev.target.value); m.preservesPitch = true; };
  b('play').onclick = () => { stopAt = null; if (m.paused) m.play(); else m.pause(); }; b('back').onclick = () => { m.currentTime = Math.max(0, m.currentTime - 5); }; b('fwd').onclick = () => { m.currentTime += 5; };
  const go = (i) => { cur = Math.max(0, Math.min(seg.length - 1, i)); m.currentTime = seg[cur][0]; stopAt = seg[cur][1]; m.play(); $('[data-seg]', host).textContent = `sentence ${cur + 1} of ${seg.length}`; };
  const at = () => { const i = seg.findIndex((s) => m.currentTime <= s[1] + 0.05); return i < 0 ? seg.length - 1 : i; };
  b('prev').onclick = () => go((cur < 0 ? at() : cur) - 1); b('again').onclick = () => go(cur < 0 ? at() : cur); b('next').onclick = () => go(cur < 0 ? at() : cur + 1);
  b('ab').onclick = () => { if (A == null) { A = m.currentTime; b('ab').textContent = 'Loop to here'; } else if (Bp == null) { Bp = Math.max(A + 0.5, m.currentTime); m.currentTime = A; m.play(); b('ab').textContent = 'Stop loop'; b('ab').setAttribute('aria-pressed', 'true'); } else { A = Bp = null; b('ab').textContent = 'Loop from here'; b('ab').setAttribute('aria-pressed', 'false'); } };
  segments(blob).then((s) => { seg = s; if (s.length) { for (const k of ['prev', 'again', 'next']) b(k).hidden = false; $('[data-seg]', host).textContent = `${s.length} parts found by their pauses`; } }).catch(() => {});
}
function transcriptHtml(x) {
  return `<details class="custom tr" ${x.transcript ? '' : ''}><summary>Transcript ${x.transcript ? '(hidden while you listen)' : ''}</summary>${x.transcript ? `<div class="trt">${x.transcript.split(/\n+/).filter(Boolean).map((l) => `<p>${tappable(l)} <button class="listen tiny" data-say="${esc(l)}" aria-label="Computer voice">${icon('vol')}</button></p>`).join('')}</div><button class="btn small soft" data-tl>Translate</button> <button class="link small" data-te>Edit</button>` : `<p class="small muted">Klett offers the transcripts for download. Paste the text here to read along and tap words.</p><textarea rows="4" lang="de" data-tt></textarea><button class="btn small soft" data-ts>Save transcript</button>`}<div data-tout></div></details>`;
}
function wireTranscript(host, x) {
  const s = $('[data-ts]', host); if (s) s.onclick = async () => { const t = $('[data-tt]', host).value.trim(); if (!t) return; x.transcript = t.slice(0, 20000); await save(x); drawTr(host, x); };
  const e = $('[data-te]', host); if (e) e.onclick = () => { const t = x.transcript; x.transcript = ''; drawTr(host, x); $('details', host).open = true; $('[data-tt]', host).value = t; };
  const t = $('[data-tl]', host); if (t) t.onclick = async () => { t.disabled = true; const ls = x.transcript.split(/\n+/).filter(Boolean); try { const out = $('[data-tout]', host); out.innerHTML = ''; for (let i = 0; i < ls.length; i += 8) { const r = await api('POST', '/api/ai/explain', { sentences: ls.slice(i, i + 8).map((text, k) => ({ id: i + k, text })) }); out.insertAdjacentHTML('beforeend', ls.slice(i, i + 8).map((l, k) => (r[i + k] ? `<p class="small"><b lang="de">${esc(l)}</b><br><span lang="bn">${esc(r[i + k].bn)}</span><br>${esc(r[i + k].en)}</p>` : '')).join('')); } out.insertAdjacentHTML('beforeend', '<span class="tag">AI translation</span>'); } catch (er) { toast(esc(er.message), 4500); } t.disabled = false; };
}
function drawTr(host, x) { host.innerHTML = transcriptHtml(x); wireTranscript(host, x); }

// ================================================================== the audio button in the books
const inRange = (x, ts) => ts.some((t) => { const [c, n] = String(x.track || '').split('.').map(Number); return c === t.cd && n >= t.from && n <= t.to; });
export async function openTrack({ book, page, chapter, exercise, title, tracks, text }) {
  closeDock(); const d = document.createElement('section'); d.className = 'dock'; d.id = 'dock'; d.setAttribute('aria-label', 'Audio');
  d.innerHTML = `<div class="row"><b>${icon('vol', 16)} ${BOOK[book]} p. ${page}, ${esc(exercise)}${tracks.length ? ` · track ${esc(tracks.map((t) => t.track).join(', '))}` : ''}</b><span class="grow"></span><button class="ib" data-close aria-label="Close audio">${icon('x', 18)}</button></div><div data-body>${loading('')}</div>`;
  document.body.append(d); $('[data-close]', d).onclick = closeDock;
  const body = $('[data-body]', d);
  const draw = async () => {
    try { await load(); } catch (e) { body.innerHTML = `<div class="note bad small">${esc(e.message)}</div>`; return; }
    const mine = items.filter((x) => (x.book === book && x.page === page && x.exercise === exercise) || (x.track && tracks.length && (x.book === book || !x.book) && inRange(x, tracks) && !(x.page && (x.page !== page || x.exercise !== exercise)))).sort((a, b) => String(a.track).localeCompare(String(b.track), undefined, { numeric: true }));
    const vids = VIDEOS.filter((v) => v.ch.includes(chapter));
    body.innerHTML = `${mine.length ? mine.map((x, i) => `<div class="trk" data-i="${i}"><div class="row small"><span class="pill ${x.confirmed ? 'good' : 'warn'}">${x.confirmed ? 'Your recording for this exercise' : 'Matched by its file name'}</span><span class="muted">${esc(x.file)}${x.track ? ` · ${esc(x.track)}` : ''}</span></div>${x.confirmed ? '' : `<div class="note small">Does this recording belong to ${esc(exercise)}? <button class="btn small soft" data-yes="${i}">Yes</button> <button class="btn small ghost" data-no="${i}">No</button></div>`}<div data-pl></div><div data-tr></div></div>`).join('')
      : `<div class="note small"><b>The original recording is not on this device yet.</b><p>${tracks.length ? `The book asks for track ${esc(tracks.map((t) => t.track).join(', '))}.` : 'The track number could not be read from the page.'} Klett plays it for free on <a href="${ALLANGO}" target="_blank" rel="noopener">allango</a>, and offers it as a <a href="${KLETT}" target="_blank" rel="noopener">download</a> with the code printed on page 2 of your book.</p></div>`}
      <div class="row"><label class="btn small ${mine.length ? 'ghost' : 'primary'}">${icon('plus', 14)} Add the recording<input type="file" accept="audio/*,video/*,.zip" multiple hidden data-add></label>${text.length ? `<button class="btn small soft" data-tts>${icon('vol', 14)} Computer voice</button>` : ''}<a class="btn small ghost" href="#/hoeren?ch=${chapter || 1}">More listening</a></div><div data-tts-out></div>
      ${vids.length ? `<details class="custom"><summary>Extra videos for this topic (not from the book)</summary>${vids.map(videoCard).join('')}</details>` : ''}`;
    $$('.trk', body).forEach((t) => { const x = mine[Number(t.dataset.i)]; mountPlayer($('[data-pl]', t), x); drawTr($('[data-tr]', t), x); });
    $$('[data-yes]', body).forEach((b) => { b.onclick = async () => { const x = mine[Number(b.dataset.yes)]; Object.assign(x, { confirmed: true, book, page, exercise, chapter }); await save(x); draw(); }; });
    $$('[data-no]', body).forEach((b) => { b.onclick = async () => { const x = mine[Number(b.dataset.no)]; x.track = null; await save(x); draw(); }; });
    $('[data-add]', body).onchange = async (ev) => { const fs = [...ev.target.files]; body.innerHTML = loading('Adding…'); try { const one = fs.length === 1 && !/\.zip$/i.test(fs[0].name); await addFiles(fs, one ? { book, page, exercise, chapter, track: tracks[0]?.track || null } : null); } catch (e) { toast(esc(e.message)); } draw(); };
    const t = $('[data-tts]', body); if (t) t.onclick = () => { const o = $('[data-tts-out]', body), lines = text.filter((s) => s.split(' ').length > 1).slice(0, 40); o.innerHTML = `<div class="note warn small"><b>Computer voice, not the original recording.</b> It reads the text printed in this exercise.</div>${lines.map((l) => `<p class="ttl"><button class="listen tiny" data-say="${esc(l)}" aria-label="Listen">${icon('vol')}</button> ${tappable(l)}</p>`).join('')}`; };
    wireVideos(body);
  };
  draw();
}
export function closeDock() { const d = $('#dock'); if (d) { $$('audio, video', d).forEach((m) => m.pause()); d.remove(); } stopSpeaking(); }
const videoCard = (v) => `<div class="vid" data-v="${v.id}"><button class="vthumb"><span>${icon('play', 22)}</span></button><div><b>${esc(v.title)}</b><div class="small muted">Nicos Weg (A1) by Deutsche Welle. Playing it loads YouTube.</div></div></div>`;
function wireVideos(root) { $$('.vid', root).forEach((c) => { $('.vthumb', c).onclick = () => { $('.vthumb', c).outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${c.dataset.v}?autoplay=1&rel=0&cc_load_policy=1&cc_lang_pref=de" title="${esc($('b', c).textContent)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`; c.classList.add('on'); }; $('.vthumb', c).setAttribute('aria-label', `Play ${$('b', c).textContent}`); }); }

// ================================================================== section page
export async function renderListening(params) {
  const ch = Math.min(12, Math.max(1, Number(params.get('ch')) || 1)), set = Number(params.get('set'));
  if (set >= 1 && set <= LISTEN_SETS) { practice(ch, set); return; }
  view.innerHTML = loading('Loading…');
  const [, plan] = await Promise.all([load(true), api('GET', '/api/plan').catch(() => ({ tasks: [] }))]), here = new Set(await idb.keys('media').catch(() => []));
  const done = new Set(plan.tasks.filter((t) => t.status === 'done').map((t) => t.id)), c = app.chapters.find((x) => x.chapter === ch), recs = items.filter((x) => x.chapter === ch), loose = items.filter((x) => !x.chapter), vids = VIDEOS.filter((v) => v.ch.includes(ch)), film = VIDEOS.at(-1);
  const row = (x) => `<tr><td>${icon(x.video ? 'play' : 'vol', 15)}</td><td><b>${esc(x.track || '–')}</b></td><td>${x.exercise ? `<a href="#/${x.book === 'ub' ? 'uebungsbuch' : 'kursbuch'}?p=${x.page}&ex=${encodeURIComponent(x.exercise)}">${BOOK[x.book]} p. ${x.page}, ${esc(x.exercise)}</a>` : `<span class="muted">${x.book ? BOOK[x.book] : 'not linked yet'}</span>`}</td><td class="small muted">${esc(x.file)}${here.has(x.id) ? '' : ' · not on this device'}</td><td><button class="btn small soft" data-play="${esc(x.id)}">Play</button> <button class="link small" data-del="${esc(x.id)}">Remove</button></td></tr>`;
  view.innerHTML = `${practiceTabs('hoeren')}<div class="section-head" style="margin-top:0"><div><h1 lang="de">Hören</h1><p class="muted" style="margin:6px 0 0">Kapitel ${ch}: <span lang="de">${esc(c.title)}</span></p></div></div>
    <div class="scroller" aria-label="Chapters">${app.chapters.map((x) => `<a class="tabchip ${x.chapter === ch ? 'on' : ''}" title="${esc(x.title)}" aria-label="Kapitel ${x.chapter}: ${esc(x.title)}" href="#/hoeren?ch=${x.chapter}">${x.chapter}</a>`).join('')}</div>
    <div class="section-head"><div><h2>Practice sets</h2><p class="muted" style="margin:4px 0 0">Short sentences with this chapter’s words. Works without the book. <span class="tag">computer voice</span></p></div></div>
    <div class="three">${Array.from({ length: LISTEN_SETS }, (_, i) => { const d = done.has(`ho:${ch}:${i + 1}`); return `<a class="card lset ${d ? 'is-done' : ''}" href="#/hoeren?ch=${ch}&set=${i + 1}"><span class="muted">Set ${i + 1}</span><b>${['Which word do you hear?', 'What does it mean?', 'Dictation'][i]}</b><span class="muted small">${d ? `${icon('check', 13)} finished, play again` : '8 sentences, about 10 minutes'}</span></a>`; }).join('')}</div>
    <div class="section-head" id="own"><div><h2>Recordings from your books</h2><p class="muted" style="margin:4px 0 0">In the Kursbuch and Übungsbuch, tap the ${icon('vol', 14)} button beside an exercise: its recording opens there.</p></div><label class="btn soft">${icon('plus', 16)} Add recordings<input type="file" id="addrec" accept="audio/*,video/*,.zip" multiple hidden></label></div>
    <div class="note small">Klett plays all audios and films of the book for free on <a href="${ALLANGO}" target="_blank" rel="noopener">allango</a>. For use inside this site, <a href="${KLETT}" target="_blank" rel="noopener">download the ZIP files</a> with the code printed in your book and add them here. They stay on this device.</div><div id="addst" class="small muted"></div>
    ${recs.length || loose.length ? `<div class="card" style="overflow-x:auto;margin-top:10px"><table class="list">${recs.map(row).join('')}${loose.map(row).join('')}</table></div>` : ''}<div id="pl"></div>
    <div class="section-head"><div><h2>Extra videos</h2><p class="muted" style="margin:4px 0 0">From Deutsche Welle’s own YouTube channel. They fit the topic but are not part of the book.</p></div></div>
    <div class="vids">${[...vids, film].map(videoCard).join('')}</div>${vids.length ? '' : '<p class="small muted">No single episode was checked for this chapter yet; the whole film covers all A1 topics.</p>'}`;
  wireVideos(view);
  if (params.get('own')) setTimeout(() => $('#own')?.scrollIntoView({ block: 'start' }), 60);
  $('#addrec').onchange = async (ev) => { try { const a = await addFiles([...ev.target.files], null, (i, n) => { $('#addst').textContent = `Adding ${i} of ${n}…`; }); toast(`${a.length} recording${a.length === 1 ? '' : 's'} added. ${a.filter((x) => x.track).length} matched to a track number by file name.`, 4500); renderListening(params); } catch (e) { $('#addst').innerHTML = `<span style="color:var(--bad)">${esc(e.message)}</span>`; } };
  $$('[data-play]').forEach((b) => { b.onclick = () => { const x = items.find((y) => y.id === b.dataset.play); $('#pl').innerHTML = '<div class="card" style="margin-top:10px"><div data-pl></div><div data-tr></div></div>'; mountPlayer($('#pl [data-pl]'), x); drawTr($('#pl [data-tr]'), x); }; });
  $$('[data-del]').forEach((b) => { b.onclick = async () => { if (!confirm('Remove this recording from the site and this device?')) return; await api('DELETE', `/api/listening/${encodeURIComponent(b.dataset.del)}`); await idb.del('media', b.dataset.del).catch(() => {}); renderListening(params); }; });
}

// ================================================================== practice sets
const seeded = (n) => { let s = n * 7919 + 13; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
export function buildSet(vocab, ch, set) {
  const r = seeded(ch * 10 + set), mix = (a) => a.map((x) => [r(), x]).sort((p, q) => p[0] - q[0]).map((x) => x[1]), own = vocab.filter((e) => e.chapter === ch);
  const ok = mix(own.filter((e) => { const n = e.ex.split(/\s+/).length; return n >= 3 && n <= 9 && !/[„“…/()]/.test(e.ex); })), seen = new Set(), pick = ok.filter((e) => !seen.has(e.ex) && seen.add(e.ex)).slice((set - 1) * 8 % Math.max(1, ok.length - 8), ((set - 1) * 8 % Math.max(1, ok.length - 8)) + 8);
  return pick.map((e) => {
    if (set === 3) return { e, type: 'dictation' };
    if (set === 2) { const o = mix(own.filter((x) => x.id !== e.id && x.kind === e.kind && x.bn !== e.bn && x.en !== e.en)).slice(0, 3); return { e, type: 'meaning', options: mix([e, ...o]) }; }
    const words = e.ex.replace(/[.,!?]/g, '').split(/\s+/), t = mix(words.filter((w) => w.length > 3))[0] || words.at(-1), pool = [...new Set(own.flatMap((x) => x.ex.replace(/[.,!?„“]/g, '').split(/\s+/)).filter((w) => w.length > 3 && !words.includes(w) && /^[A-ZÄÖÜ]/.test(w) === /^[A-ZÄÖÜ]/.test(t)))];
    const near = mix(pool).sort((a, b) => Math.abs(a.length - t.length) - Math.abs(b.length - t.length)).slice(0, 3); return { e, type: 'word', target: t, options: mix([t, ...near]) };
  });
}
function practice(ch, set) {
  const qs = buildSet(app.vocab, ch, set), run = uid(); let i = 0, right = 0; const log = [];
  const next = () => {
    if (i >= qs.length) { finish(); return; }
    const q = qs[i], e = q.e; let plays = 0, answered = false;
    view.innerHTML = `<div class="test-top"><a class="chip-btn icon-only" href="#/hoeren?ch=${ch}" aria-label="Back to Hören">${icon('x', 18)}</a><div class="progress"><i style="width:${(100 * i) / qs.length}%"></i></div><span class="small muted">${i + 1}/${qs.length}</span></div>
      <div class="qcard"><div class="qmeta"><span>Kapitel ${ch} · Set ${set}</span><span class="tag">computer voice</span></div>
      <div class="hear"><button class="listen big" id="hear" aria-label="Play the sentence">${icon('vol', 30)}</button><button class="btn small soft" id="slow">Slow</button><span class="small muted">${q.type === 'word' ? 'Which word is in the sentence?' : q.type === 'meaning' ? 'Which word from this chapter is it about?' : 'Write what you hear.'}</span></div>
      ${q.type === 'dictation' ? `<div class="row"><input type="text" id="dict" class="grow answer-input" lang="de" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Write the sentence"><button class="btn primary" id="dgo">Check</button></div><div class="umlauts">${['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((c) => `<button data-ins="${c}">${c}</button>`).join('')}</div>`
    : `<div class="options">${q.options.map((o, k) => `<button class="opt" data-o="${k}"><span class="key">${k + 1}</span><span lang="${q.type === 'word' ? 'de' : lang()}">${esc(q.type === 'word' ? o : `${meaning(o, lang())}${lang() !== 'en' ? ` · ${o.en}` : ''}`)}</span></button>`).join('')}</div>`}
      <div id="fb"></div></div>`;
    const play = (rate) => { plays++; speak(e.ex, rate); };
    $('#hear').onclick = () => play(0.92); $('#slow').onclick = () => play(0.65); setTimeout(() => $('#hear') && !answered && play(0.92), 350);
    const done = (ok, given, correct, extra = '') => {
      if (answered) return; answered = true; if (ok) { right++; xpPop('Richtig!'); } log.push({ ok });
      const g = lexicon().explain(e.ex.split(/\s+/)).filter((u) => u.a && u.a.pos !== 'name').map((u) => native(u.a).text.split(/[;/(]/)[0].trim()).filter(Boolean).join(' · ');
      $('#fb').innerHTML = `<div class="note ${ok ? 'good' : 'bad'}"><b>${ok ? 'Richtig!' : 'Not quite.'}</b> ${extra}<div class="trt">${tappable(e.ex)}</div><div class="small"><span class="tag">word by word</span> <span lang="bn">${esc(g)}</span></div><p class="small muted">Tap a word to see its meaning.</p></div><button class="btn primary" id="nx">${i + 1 < qs.length ? 'Next' : 'Finish'} ${icon('right', 16)}</button>`;
      $('#nx').onclick = () => { i++; next(); }; $('#nx').focus();
      if (!ok) api('POST', '/api/mistakes', { ref: `ho:${ch}:${set}:${e.id}:${run}`, group: `ho:${q.type}:${e.id}`, source: 'listening', chapter: ch, kind: q.type === 'dictation' ? 'dictation' : 'listening', question: q.type === 'dictation' ? 'Write what you hear.' : q.type === 'word' ? 'Which word is in the sentence?' : 'Which word is it about?', cue: e.ex, given, correct, explanation: `Sentence: ${e.ex}`, basis: 'official' }).catch(() => {});
    };
    $$('[data-o]').forEach((b) => { b.onclick = () => { if (answered) return; const o = q.options[Number(b.dataset.o)], ok = q.type === 'word' ? o === q.target : o.id === e.id; b.classList.add(ok ? 'right' : 'wrongpick'); $$('[data-o]').forEach((x) => { const y = q.options[Number(x.dataset.o)]; if (q.type === 'word' ? y === q.target : y.id === e.id) x.classList.add('right'); }); done(ok, q.type === 'word' ? o : meaning(o, 'en'), q.type === 'word' ? q.target : e.en); }; });
    const dg = () => { const v = $('#dict').value; if (!v.trim()) return; const r = compareWords(v, e.ex); done(r.correct, v, e.ex, `${r.right} of ${r.total} words. <span class="dwords" lang="de">${r.words.map((w) => `<span class="${w.ok ? 'ok' : 'no'}">${w.ok ? '' : '<span class="sr">missing or wrong: </span>'}${esc(w.word)}</span>`).join(' ')}</span>`); $('#dict').disabled = true; };
    if (q.type === 'dictation') { $('#dgo').onclick = dg; $('#dict').onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); if (!answered) dg(); } }; $('#dict').focus(); $$('[data-ins]').forEach((b) => { b.onclick = () => { const x = $('#dict'), p = x.selectionStart ?? x.value.length; x.value = x.value.slice(0, p) + b.dataset.ins + x.value.slice(x.selectionEnd ?? p); x.focus(); x.setSelectionRange(p + 1, p + 1); }; }); }
    app.keys = (ev) => { const k = '1234'.indexOf(ev.key); if (k >= 0 && !answered && q.options && q.options[k] !== undefined && ev.target.tagName !== 'INPUT') { ev.preventDefault(); $(`[data-o="${k}"]`).click(); } };
  };
  const finish = async () => {
    stopSpeaking(); app.plan = null;
    let saved = true; try { await api('PUT', `/api/plan/tasks/ho:${ch}:${set}`, { status: 'done', title: `Hören, chapter ${ch}, set ${set}` }); } catch { saved = false; }
    view.innerHTML = `<div class="card result-hero"><div class="ring big-ring" style="--p:${Math.round((100 * right) / qs.length)}"><div><b>${right}/${qs.length}</b><small>right</small></div></div><div><div class="eyebrow">Kapitel ${ch} · Set ${set}</div><div class="verdict">${right >= 7 ? 'Sehr gut!' : right >= 5 ? 'Gut gemacht!' : 'Weiter so!'}</div><p class="muted">${saved ? 'Counted in your plan and calendar.' : 'Your result could not be saved; you are offline.'} ${qs.length - right ? 'What you missed is in your mistake log.' : ''}</p><div class="row"><a class="btn primary" href="#/hoeren?ch=${ch}${set < LISTEN_SETS ? `&set=${set + 1}` : ''}">${set < LISTEN_SETS ? 'Next set' : 'Back to Hören'}</a><button class="btn soft" id="re">Again</button></div></div></div>`;
    $('#re').onclick = () => practice(ch, set); void log;
  };
  next();
}
