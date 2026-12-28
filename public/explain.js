// The word explanation used everywhere: books, transcripts and listening practice share one look and one behaviour.
import { app, esc, icon, api, toast, speak, listen, lang, meaning } from './app.js';
import { createLexicon, posLabel, formNote } from './lexicon.js';
import { sayEnglish, sayBengali } from './sound.js';

let lex = null, forVocab = null;
export function lexicon() { if (!lex || forVocab !== app.vocab) { lex = createLexicon(app.vocab); forVocab = app.vocab; } return lex; }

const ART = { der: 'der', die: 'die', das: 'das' };
/** Colour family of a word. Always shown together with a text label, never as the only signal. */
export const tone = (a) => (!a ? 'x' : a.pos === 'noun' ? ART[(a.article || '').split('/')[0]] || 'pl' : a.pos === 'verb' ? 'verb' : a.pos === 'adj' || a.pos === 'adv' ? 'adj' : a.pos === 'phrase' ? 'phrase' : a.pos === 'name' ? 'x' : 'small');
export const head = (a) => `${a.article && a.pos === 'noun' ? `<b class="art-${(a.article || '').split('/')[0]}">${esc(a.article)}</b> ` : ''}${esc(a.lemma.replace(/\|/g, '·'))}`;
export const pluralText = (a) => (a.pos !== 'noun' ? '' : a.number === 'Pl' || a.number === 'only plural' ? 'only plural' : a.plural ? a.plural : a.number === 'Sg' || a.number === 'only singular' ? 'no usual plural' : 'plural not in the dictionary');
/** Meaning in the learner's own language (Bengali is always shown too, as asked for the books). */
export const native = (a) => { const l = lang(); return l !== 'en' && l !== 'bn' && a.m && a.m[l] ? { code: l, text: a.m[l] } : { code: 'bn', text: a.bn }; };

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

/** One vocabulary entry. id links it to its word on the page. */
export function entryHtml(u, printed, id, { unsure = false } = {}) {
  const a = u.a;
  if (!a) {
    return `<div class="we t-x" data-entry="${id}" tabindex="0"><div class="we-h"><span class="we-p" lang="de">${esc(printed)}</span><span class="we-pos">not in the dictionary</span><span class="grow"></span><button class="listen tiny" data-say="${esc(printed)}" aria-label="Listen: ${esc(printed)}">${icon('vol')}</button></div>
      <div class="we-n">${unsure ? 'This word was not read clearly from the scan. ' : 'Probably a name, an abbreviation or part of a word. '}<button class="link" data-fix="${id}">Correct the text</button></div>
      <div class="we-s">${esc(sayEnglish(printed))} · <span lang="bn">${esc(sayBengali(printed))}</span></div></div>`;
  }
  const n = native(a), note = u.noteAI || formNote(u), [pe, pb] = posLabel(a.pos === 'adv' ? 'adj' : a.pos), same = printed.replace(/[^\p{L}]/gu, '').toLowerCase() === a.lemma.replace(/[^\p{L}]/gu, '').toLowerCase();
  return `<div class="we t-${tone(a)}" data-entry="${id}" tabindex="0">
    <div class="we-h"><span class="we-p" lang="de">${esc(printed)}</span><span class="we-pos" title="${esc(pb)}">${esc(pe)}</span><span class="grow"></span>
      <button class="listen tiny" data-say="${esc(printed.replace(/ … /g, ' '))}" aria-label="Listen: ${esc(printed)}">${icon('vol')}</button>
      ${a.pos !== 'name' && a.pos !== 'num' ? `<button class="tiny-btn" data-save="${id}" aria-label="Save ${esc(a.lemma)} to my cards" title="Save to my cards">${icon('plus', 14)}</button>` : ''}</div>
    <dl class="we-t">
      ${!same || a.pos === 'noun' ? `<div><dt>${a.pos === 'noun' ? 'Noun' : 'Base form'}</dt><dd lang="de">${head(a)}</dd></div>` : ''}
      ${a.pos === 'noun' ? `<div><dt>Plural</dt><dd lang="de">${a.plural ? `<b class="art-pl">${esc(a.plural)}</b>` : `<i>${esc(pluralText(a))}</i>`}${a.number === 'Pl' ? ' (always plural)' : ''}</dd></div>` : ''}
      <div><dt lang="${n.code}">${n.code === 'bn' ? 'বাংলা' : 'Meaning'}</dt><dd class="we-m" lang="${n.code}"${/^(ar|ur)$/.test(n.code) ? ' dir="rtl"' : ''}>${esc(n.text)}</dd></div>
      ${n.code !== 'bn' ? `<div><dt lang="bn">বাংলা</dt><dd lang="bn">${esc(a.bn)}</dd></div>` : ''}
      <div><dt>English</dt><dd>${esc(a.en)}</dd></div>
      <div><dt>Say</dt><dd>${esc(sayEnglish(printed.replace(/ … /g, ' ')))} · <span lang="bn">${esc(sayBengali(printed.replace(/ … /g, ' ')))}</span></dd></div>
      ${note && (!same || u.key === 'sep' || u.key === 'phrase') ? `<div><dt>Form</dt><dd class="we-f">${esc(note.en)}${note.bn ? ` · <span lang="bn">${esc(note.bn)}</span>` : ''}</dd></div>` : ''}
      ${u.senses && u.senses.length ? `<div><dt>Also</dt><dd class="we-f">${u.senses.map((s) => `${esc(s.a.lemma.replace(/\|/g, '·'))}: ${esc(s.a.en)} · <span lang="bn">${esc(s.a.bn)}</span>`).join('<br>')}</dd></div>` : ''}
    </dl>
    ${unsure ? `<div class="we-n">Not read clearly from the scan. <button class="link" data-fix="${id}">Correct the text</button></div>` : ''}
    ${a.source === 'worked out' || u.ai ? `<div class="we-n">${u.ai ? 'AI explanation for this sentence' : 'Worked out from its parts, not looked up'}</div>` : ''}
  </div>`;
}
/** Short text for the hover stamp. */
export function tipHtml(u, printed) {
  const a = u && u.a;
  if (!a) return `<b lang="de">${esc(printed)}</b><span>not in the dictionary</span>`;
  const n = native(a), pl = a.pos === 'noun' ? pluralText(a) : '';
  return `<b lang="de">${head(a)}</b>${pl ? `<span class="tip-pl" lang="de">Pl. ${esc(pl)}</span>` : ''}<span class="tip-m" lang="${n.code}">${esc(n.text)}</span><span>${esc(a.en)}</span>`;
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
  const p = document.createElement('div'); p.className = 'we-pop'; p.innerHTML = entryHtml(u, printed, 'pop'); p.unit = u; p.printed = printed; p.sentence = text; p.from = 'Listening';
  document.body.append(p);
  const r = b.getBoundingClientRect(), w = Math.min(330, innerWidth - 20); p.style.width = `${w}px`; p.style.left = `${Math.max(10, Math.min(innerWidth - w - 10, r.left - 20)) + scrollX}px`; p.style.top = `${r.bottom + 8 + scrollY}px`;
  host.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); u.at.forEach((i) => host.querySelector(`[data-k="${i}"]`)?.classList.add('on'));
});
void speak; void listen; void meaning;
