// The grammar of a book page: small chips under each sentence, and the Grammar section of the panel with everything this page uses.
import { $, $$, esc, icon, lang } from './app.js';
import { LESSON, LESSONS, TAG, noOf } from './grammar-course.js';
import { byLesson } from './grammar-find.js';
import { gText, gSay } from './explain.js';

/** The sentence with the words of a grammar point marked. */
export const marked = (toks, w) => toks.map((t, i) => (w.includes(i) ? `<mark>${esc(t)}</mark>` : esc(t))).join(' ').replace(/<\/mark> <mark>/g, ' ');
/** The special grammar of one sentence as buttons, at most four; the rest is one tap away. */
export function chips(s, points, max = 4) {
  const l = byLesson(points).filter((g) => g.rank < 3); if (!l.length) return '';
  return `<div class="gch" data-gs="${s.i}">${l.slice(0, max).map((g) => `<button type="button" data-lesson="${g.id}" lang="de" title="${esc(LESSON.get(g.id).en)}">${esc(TAG[g.id])}</button>`).join('')}${l.length > max ? `<button type="button" data-lesson="${l[max].id}" aria-label="${l.length - max} more grammar points">+${l.length - max}</button>` : ''}</div>`;
}

/** R: state of the reader. gram(sentence): its points. show(sentence, word indexes): marks them on the page. */
export function createGrammarPanel({ R, gram, chapter, show }) {
  const lessons = () => { // lesson -> sentences of this page
    const m = new Map();
    for (const s of R.pg.sentences) for (const g of byLesson(gram(s).points)) { const e = m.get(g.id) || { id: g.id, rank: 3, list: [] }; e.rank = Math.min(e.rank, g.rank); e.list.push({ s, g }); m.set(g.id, e); }
    return m;
  };
  const line = ({ s, g }) => `<li data-gline="${s.i}" data-w="${g.w.join(',')}"><div class="gln"><span lang="de">${marked(s.toks, g.w)}</span><button class="listen tiny" data-say="${esc(s.text)}" aria-label="Listen to the sentence">${icon('vol')}</button></div>${g.list.slice(0, 3).map((p) => `<p>${gSay(p)}</p>`).join('')}</li>`;
  const SHOWN = 6;
  function body(e, first, all) {
    const l = LESSON.get(e.id), rows = [...e.list].sort((a, b) => (b.s.i === first) - (a.s.i === first) || a.g.rank - b.g.rank || a.s.i - b.s.i), list = all ? rows : rows.slice(0, SHOWN);
    return `<p class="gidea">${gText(l.idea)}</p>${lang() === 'bn' ? `<p class="gidea" lang="bn">${gText(l.bn)}</p>` : ''}
      <ul class="gls">${list.map(line).join('')}</ul>${rows.length > list.length ? `<button class="link small" data-gall="${e.id}">Show all ${rows.length} sentences</button>` : ''}
      <a class="btn small" href="#/grammar?l=${e.id}">Learn this step by step</a>`;
  }
  const api = {
    open: null, at: null,
    draw() {
      const box = $('#pbody'), m = lessons(), c = chapter();
      if (!m.size) { box.innerHTML = `<div class="empty">${icon('eye', 26)}<p>There are no whole sentences on this page, so there is no grammar to show.</p><a class="btn small soft" href="#/grammar">All A1 grammar</a></div>`; return; }
      const all = LESSONS.filter((l) => m.has(l.id)).map((l) => m.get(l.id)), isNew = (e) => c && LESSON.get(e.id).ch.includes(c);
      const now = all.filter((e) => isNew(e)), more = all.filter((e) => !isNew(e) && e.rank < 3), basic = all.filter((e) => !isNew(e) && e.rank === 3);
      const row = (e) => { const l = LESSON.get(e.id), on = api.open === e.id; return `<details class="gd" data-gd="${e.id}" ${on ? 'open' : ''}><summary><span class="gn">${noOf(e.id)}</span><span class="gt"><b lang="de">${esc(l.de)}</b><small>${esc(l.en)}</small></span><span class="gc" aria-label="${e.list.length} ${e.list.length === 1 ? 'sentence' : 'sentences'} on this page">${e.list.length}</span></summary><div class="gb">${on ? body(e, api.at) : ''}</div></details>`; };
      const part = (t, l) => (l.length ? `<h3 class="ghd">${t}</h3>${l.map(row).join('')}` : '');
      box.innerHTML = `<div class="phead"><div><b>Grammar on page ${R.page}</b></div><a class="small" href="#/grammar">All A1 grammar</a></div>
        ${part(`New in Kapitel ${c}`, now)}${part('Also in these sentences', more)}${part('The basics', basic)}`;
      $$('.gd', box).forEach((d) => d.addEventListener('toggle', () => { const e = m.get(d.dataset.gd), b = $('.gb', d); if (d.open) { api.open = e.id; if (!b.innerHTML) b.innerHTML = body(e, api.at); } else if (api.open === e.id) { api.open = null; show(null); } }));
      if (api.open) $(`[data-gd="${api.open}"]`, box)?.scrollIntoView({ block: 'start' });
    },
    /** true when the click belonged to the grammar section */
    click(ev) {
      const a = ev.target.closest('[data-gall]'); if (a) { const m = lessons(), e = m.get(a.dataset.gall); a.closest('.gb').innerHTML = body(e, api.at, true); return true; }
      const li = ev.target.closest('[data-gline]'); if (li && !ev.target.closest('button')) { $$('.gls li.on').forEach((x) => x.classList.remove('on')); li.classList.add('on'); show(R.pg.sentences[Number(li.dataset.gline)], li.dataset.w.split(',').map(Number)); return true; }
      return !!ev.target.closest('.gd, .ghd');
    },
    /** Opens one lesson, with this sentence first. */
    go(id, si) { api.open = id; api.at = si; },
  };
  return api;
}
