// The word explanation used everywhere: books, transcripts and listening practice share one look and one behaviour.
import { app, esc, icon, api, toast, speak, listen, lang, meaning } from './app.js';
import { createLexicon, posLabel, formNote } from './lexicon.js';
import { createParts } from './lexicon-parts.js';
import { look } from './calmview.js';
import { findGrammar, forWord } from './grammar-find.js';
import { LESSON, TAG } from './grammar-course.js';
import { sayEnglish, sayBengali } from './sound.js';

let lex = null, forVocab = null, split = null;
export function lexicon() { if (!lex || forVocab !== app.vocab) { lex = createLexicon(app.vocab); split = createParts(lex); forVocab = app.vocab; } return lex; }
/** The pieces of a long word, or null. The learner can switch this off. */
export const partsOf = (u) => (look.split && u && u.a && u.key !== 'phrase' && lexicon() ? split(u.a) : null);

/** The grammar of one printed sentence. Fixed expressions are looked at word by word. */
export const grammar = (toks, labels = []) => findGrammar(toks, lexicon().explain(toks, labels, { whole: false }), (u) => split(u.a));
/** {German} and *the part to look at* inside an explanation. */
export const gText = (s) => esc(s).replace(/(^|[\s({*/])-(?=[\p{L}*])/gu, '$1-\u2060').replace(/\{([^{}]*)\}/g, '<span class="gde" lang="de">$1</span>').replace(/\*([^*]+)\*/g, '<b class="gm">$1</b>');
/** An explanation in the learner's language: Bengali where it was chosen, otherwise English. */
export const gSay = (p) => (lang() === 'bn' && p.bn ? `<span lang="bn">${gText(p.bn)}</span>` : gText(p.en));
/** What one word does in its sentence, the special things first. */
export function wordGrammar(points, at, max = 3) {
  const seen = new Set(), l = forWord(points, at).filter((p) => !seen.has(p.id) && seen.add(p.id)), top = l.filter((p) => p.rank < 3);
  return (top.length ? top : l).slice(0, max);
}
const gramRow = (l) => (l && l.length ? `<div class="we-g"><dt>Grammar</dt><dd>${l.map((p) => `<span class="gp"><a class="gl" href="#/grammar?l=${p.id}" data-lesson="${p.id}" lang="de" title="${esc(LESSON.get(p.id).en)}">${esc(TAG[p.id])}</a> ${gSay(p)}</span>`).join('')}</dd></div>` : '');

const ART = { der: 'der', die: 'die', das: 'das' };
/** Colour family of a word. Always shown together with a text label, never as the only signal. */
export const tone = (a) => (!a ? 'x' : a.pos === 'noun' ? ART[(a.article || '').split('/')[0]] || 'pl' : a.pos === 'verb' ? 'verb' : a.pos === 'adj' || a.pos === 'adv' ? 'adj' : a.pos === 'phrase' ? 'phrase' : a.pos === 'name' ? 'x' : 'small');
export const head = (a) => `${a.article && a.pos === 'noun' ? `<b class="art-${(a.article || '').split('/')[0]}">${esc(a.article)}</b> ` : ''}${esc(a.lemma.replace(/\|/g, '·'))}`;
export const pluralText = (a) => (a.pos !== 'noun' ? '' : a.number === 'Pl' || a.number === 'only plural' ? 'only plural' : a.plural ? a.plural : a.number === 'Sg' || a.number === 'only singular' ? 'no usual plural' : 'plural not in the dictionary');
/** Meaning in the learner's own language (Bengali is always shown too, as asked for the books). */
export const native = (a) => { const l = lang(); return l !== 'en' && l !== 'bn' && a.m && a.m[l] ? { code: l, text: a.m[l] } : { code: 'bn', text: a.bn }; };
/** What the word means at this very place ("vor zwei Jahren": ago). Without a special case that is its general meaning. */
export const meant = (u) => { const a = u.a, h = u.here, n = native(a); return { en: (h && h.en) || a.en, n: h && h.bn && n.code === 'bn' ? { code: 'bn', text: h.bn } : n, bn: (h && h.bn) || a.bn, special: !!h && h.en !== a.en }; };

const bare = (a) => `${a.pos === 'noun' && a.article ? `${a.article.split('/')[0]} ` : ''}${a.lemma.replace(/\|/g, '')}`;
const partSay = (p) => `${p.art ? `${p.art.split('/')[0]} ` : ''}${p.word}`;
/** What the listen button of a long word says: every piece with its article, then the whole word. */
export const partsSay = (u, ps) => [...ps.map(partSay), bare(u.a)].join('. ');
function partText(p) {
  const l = lang(), own = l === 'bn' ? p.bn : l !== 'en' && p.m ? p.m[l] : '';
  return own ? `<span class="pt-o" lang="${l}" dir="auto">${esc(own)}</span> <span class="pt-e">${esc(p.en)}</span>` : `<span class="pt-o">${esc(p.en)}</span>`;
}
/**
 * The long word as a diagram: the word cut into its pieces, a line from each piece to its box (article, dictionary form, meaning),
 * and the lines meeting again above the whole word, which the caller puts underneath. With sound the boxes are buttons that say the piece.
 */
export function partsHtml(ps, sound) {
  const col = (p, i) => {
    const art = (p.art || '').split('/')[0], word = `${p.art ? `<span class="art-${art}">${esc(p.art)}</span> ` : ''}${esc(p.word)}${p.pos === 'prefix' ? '-' : ''}`;
    const inner = `<span class="pt-w" lang="de">${word}</span> ${partText(p)}${p.plural ? ' <small>plural</small>' : ''}${p.sub ? ` <small class="pd-sub" lang="de">${p.sub.map((x) => `<span>${esc(x)}</span>`).join(' + ')}</small>` : ''}`;
    return `<span class="pd-c t-${ART[art] || 'x'}"><span class="pd-s" lang="de" aria-hidden="true">${esc(i && !/-$/.test(ps[i - 1].piece) ? p.piece.toLowerCase() : p.piece)}${p.link ? `<i>${esc(p.link)}</i>` : ''}</span>${sound ? `<button type="button" class="pt" data-say="${esc(partSay(p))}" aria-label="Listen: ${esc(partSay(p))}, ${esc(p.en)}">${inner}${icon('vol', 15)}</button>` : `<span class="pt">${inner}</span>`}</span>`;
  };
  return `<span class="pd pd-${ps.length}">${ps.map(col).join('')}</span>`;
}
/** "The last word decides": only said where it is true for this word. */
function rule(a, ps) { const p = ps.at(-1); return a.pos === 'noun' && p.art && !p.plural && a.article && p.art === a.article ? `<span class="pt-r">The last word decides the article: <span lang="de">${esc(partSay(p))}</span>, so <span lang="de">${esc(bare(a))}</span>.</span>` : a.pos === 'verb' ? '<span class="pt-r">In a sentence the first part often goes to the end.</span>' : ''; }

/** Merges what the AI said about a sentence into the dictionary result: the contextual meaning wins, sounds come from the rules. */
export function mergeAI(units, words, tokens) {
  if (!words || !words.length) return units;
  const used = new Set(), out = [];
  for (const w of words) {
    const at = [...w.at].sort((x, y) => x - y); if (at.some((i) => used.has(i))) continue; at.forEach((i) => used.add(i));
    const old = units.find((u) => u.at.length === at.length && u.at.every((x, i) => x === at[i])), o = old && old.a, noun = w.pos === 'noun';
    const base = o && o.lemma.replace(/\|/g, '') === w.lemma.replace(/\|/g, '') ? o : null;
    out.push({ at, key: 'ai', ai: true, senses: [], noteAI: w.form_en ? { en: w.form_en, bn: w.form_bn || '' } : null,
      a: { entryId: base ? base.entryId : undefined, lemma: base ? base.lemma : w.lemma, noun: noun ? w.lemma : null, pos: w.pos, article: noun ? w.article : null, plural: noun ? w.plural : null, number: noun ? w.number : null, en: w.en, bn: w.bn, m: base ? base.m : null, source: 'AI, for this sentence',
        pron: base ? base.pron : sayEnglish(`${noun && w.article ? `${w.article} ` : ''}${w.lemma}`), pronBn: sayBengali(`${noun && w.article ? `${w.article} ` : ''}${w.lemma}`) } });
  }
  for (const u of units) if (u.at.every((i) => !used.has(i))) out.push(u);
  void tokens;
  return out.sort((a, b) => a.at[0] - b.at[0]);
}

/**
 * One vocabulary entry. id links it to its word on the page.
 * The row shows what is needed while reading: word, base form with article and plural, meaning. The rest opens when the word is chosen.
 */
export function entryHtml(u, printed, id, { unsure = false, open = false, gram = null } = {}) {
  const a = u.a, say = printed.replace(/ … /g, ' '), listenB = `<button class="listen tiny" data-say="${esc(say)}" aria-label="Listen: ${esc(printed)}">${icon('vol')}</button>`;
  const sound = `<div><dt>Say</dt><dd>${esc(sayEnglish(say))} <span lang="bn">${esc(sayBengali(say))}</span></dd></div>`, fixB = `<button class="link" data-fix="${id}">Correct the text</button>`;
  if (!a) {
    return `<div class="we t-x ${open ? 'on' : ''}" data-entry="${id}" tabindex="0"><div class="we-r"><div class="we-w"><span class="we-p" lang="de">${esc(printed)}</span></div><div class="we-m"><span class="we-e">${unsure ? 'not read clearly' : 'no entry yet'}</span></div><div class="we-x">${listenB}</div></div>
      <dl class="we-t">${sound}</dl><div class="we-n">${unsure ? 'This word was not read clearly from the scan.' : 'This site has no meaning for this word yet. If the page says something else, you can fix it.'} ${fixB}</div></div>`;
  }
  const w = meant(u), n = w.n, note = u.noteAI || formNote(u) || (a.pos === 'art' && u.note && u.note.en ? u.note : null), [pe, pb] = posLabel(a.pos === 'adv' ? 'adj' : a.pos), same = printed.replace(/[^\p{L}]/gu, '').toLowerCase() === a.lemma.replace(/[^\p{L}]/gu, '').toLowerCase();
  const plural = a.pos !== 'noun' ? '' : a.plural ? `Pl. <b class="art-pl">${esc(a.plural)}</b>${a.number === 'Pl' ? ' (always plural)' : ''}` : esc(pluralText(a));
  const ps = partsOf(u);
  return `<div class="we t-${tone(a)} ${open ? 'on' : ''}" data-entry="${id}" tabindex="0">
    <div class="we-r"><div class="we-w"><span class="we-p" lang="de">${esc(printed)}</span>${a.pos === 'noun' || !same ? `<span class="we-b" lang="de">${head(a)}</span>` : ''}${plural ? `<span class="we-b" lang="de">${plural}</span>` : ''}</div>
      <div class="we-m"><span class="we-1" lang="${n.code}"${/^(ar|ur)$/.test(n.code) ? ' dir="rtl"' : ''}>${esc(n.text)}</span><span class="we-e">${esc(w.en)}</span></div>
      <div class="we-x">${listenB}${a.pos !== 'name' && a.pos !== 'num' ? `<button class="tiny-btn" data-save="${id}" aria-label="Save ${esc(a.lemma)} to my cards" title="Save to my cards">${icon('plus', 14)}</button>` : ''}</div></div>
    <dl class="we-t">
      ${ps ? `<div class="we-ps"><dt>Parts</dt><dd>${partsHtml(ps, true)}<button type="button" class="pt pd-all" data-say="${esc(partsSay(u, ps))}" aria-label="Listen to the parts and the whole word"><span class="pt-w" lang="de">${head(a)}</span> <span class="pt-o">${esc(a.en)}</span>${icon('vol', 16)}</button>${rule(a, ps)}</dd></div>` : ''}
      ${gramRow(gram)}
      <div><dt>Type</dt><dd>${esc(pe)} <span lang="bn">${esc(pb)}</span></dd></div>
      ${sound}
      ${n.code !== 'bn' ? `<div><dt lang="bn">বাংলা</dt><dd lang="bn">${esc(w.bn)}</dd></div>` : ''}
      ${note && (!same || u.key === 'sep' || u.key === 'phrase' || a.pos === 'art') ? `<div><dt>Form</dt><dd>${esc(note.en)}${note.bn ? ` <span lang="bn">${esc(note.bn)}</span>` : ''}</dd></div>` : ''}
      ${w.special ? `<div><dt>Usually</dt><dd>${esc(a.en)}${a.bn ? ` <span lang="bn">${esc(a.bn)}</span>` : ''}</dd></div>` : ''}
      ${a.pos !== 'art' && u.senses && u.senses.length ? `<div><dt>Also</dt><dd>${u.senses.map((s) => `<span lang="de">${esc(s.a.lemma.replace(/\|/g, ''))}</span>: ${esc(s.a.en)} <span lang="bn">${esc(s.a.bn)}</span>`).join('<br>')}</dd></div>` : ''}
    </dl>
    ${unsure ? `<div class="we-n">Not read clearly from the scan. ${fixB}</div>` : ''}
    ${a.source === 'worked out' || u.ai ? `<div class="we-n">${u.ai ? 'AI explanation for this sentence' : 'Worked out from its parts, not looked up'}</div>` : ''}
  </div>`;
}
/** Short text for the hover stamp. A long word first shows its pieces, then the whole. act: it can be tapped. */
export function tipHtml(u, printed, act = false, gram = null) {
  const a = u && u.a;
  if (!a) return `<b lang="de">${esc(printed)}</b><span>no entry yet</span>`;
  const { n, en } = meant(u), pl = a.pos === 'noun' ? pluralText(a) : '';
  const ps = partsOf(u);
  return `${ps ? partsHtml(ps, act) : ''}<b lang="de">${head(a)}</b>${pl ? `<span class="tip-pl" lang="de">Pl. ${esc(pl)}</span>` : ''}<span class="tip-m" lang="${n.code}">${esc(n.text)}</span><span>${esc(en)}</span>${gram ? `<${act ? 'button type="button"' : 'span'} class="tip-g" ${act ? `data-tip="gram" data-l="${gram.id}"` : ''}><i lang="de">${esc(TAG[gram.id])}</i> ${gSay(gram)}</${act ? 'button' : 'span'}>` : ''}`;
}
/** Saves a word as a flashcard; a word the course already teaches is marked for study instead of being copied. */
export async function saveWord(u, printed, sentence, from) {
  const a = u.a;
  if (!a) return;
  try {
    const r = await api('POST', '/api/words', { lemma: a.lemma, pos: a.pos, article: a.article, plural: a.plural, number: a.number === 'Pl' ? 'only plural' : a.number === 'Sg' ? 'no usual plural' : null, en: a.en, bn: a.bn, pron: a.pron, pronBn: a.pronBn, ex: sentence || '', from: from || '' });
    if (r.entryId) { await api('PUT', '/api/cards', { cards: [`v:${r.entryId}`], status: 'revise' }); toast(`${icon('check', 15)} Already one of your course cards. Marked “needs revision”.`); } else toast(r.existing ? `${icon('check', 15)} Already saved in My words` : `${icon('check', 15)} Saved to My words`);
    app.cards = null;
  } catch (e) { toast(esc(e.message)); }
}

/** Tap a word in running text (transcripts, solutions) to see its explanation right there. */
export function tappable(text, cls = '') {
  const toks = String(text).split(/(\s+)/); let k = -1;
  return `<span class="tap ${cls}" lang="de" data-tap="${esc(text)}">${toks.map((t) => (/\S/.test(t) ? `<button type="button" data-k="${++k}">${esc(t)}</button>` : ' ')).join('')}</span>`;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('.tap [data-k]'), old = document.querySelector('.we-pop');
  if (old && !ev.target.closest('.we-pop')) old.remove();
  if (!b) { if (old && ev.target.closest('.we-pop [data-save]')) { const u = old.unit; saveWord(u, old.printed, old.sentence, old.from); } return; }
  const host = b.closest('.tap'), text = host.dataset.tap, toks = text.split(/\s+/).filter(Boolean), k = Number(b.dataset.k);
  const u = lexicon().explain(toks).find((x) => x.at.includes(k)) || { at: [k], a: null, senses: [] }, printed = u.at.map((i) => toks[i]).join(' … ').replace(/[.,!?;:"“”„]+/g, '');
  const p = document.createElement('div'); p.className = 'we-pop'; p.innerHTML = entryHtml(u, printed, 'pop', { open: true, gram: look.gram ? wordGrammar(grammar(toks).points, u.at) : null }); if (look.say) speak(printed.replace(/ … /g, ' ')); p.unit = u; p.printed = printed; p.sentence = text; p.from = host.dataset.from || 'Listening';
  document.body.append(p);
  const r = b.getBoundingClientRect(), w = Math.min(330, innerWidth - 20); p.style.width = `${w}px`; p.style.left = `${Math.max(10, Math.min(innerWidth - w - 10, r.left - 20)) + scrollX}px`; p.style.top = `${r.bottom + 8 + scrollY}px`;
  host.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); u.at.forEach((i) => host.querySelector(`[data-k="${i}"]`)?.classList.add('on'));
});
void listen; void meaning;
