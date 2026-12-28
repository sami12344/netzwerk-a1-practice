// Builds the study plan: small tasks from every area, chapter by chapter, spread over the learner's study days.
// Pure functions. Ids are fixed ("kb:8-9"), so a finished task can never count twice.
import { BOOKS } from './layout.js';

export const AREAS = {
  kb: { name: 'Kursbuch', icon: 'book', color: '#8b7cf6' }, ub: { name: 'Übungsbuch', icon: 'pen', color: '#22b8cf' }, hoeren: { name: 'Hören', icon: 'ear', color: '#ff7a6b' },
  vocab: { name: 'Vocabulary', icon: 'learn', color: '#27b88a' }, fehler: { name: 'Mistakes', icon: 'loop', color: '#e0a100' }, own: { name: 'Own task', icon: 'check', color: '#7b8794' },
};
export const VOCAB_BLOCK = 15, LISTEN_SETS = 3;
export const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekday = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
export const diffDays = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

/** Every task of the course in a mixed order: within a chapter the areas advance side by side. */
export function units({ chapters, areas = ['kb', 'ub', 'hoeren', 'vocab', 'fehler'], from = 1 }) {
  const out = [];
  for (const ch of chapters) {
    if (ch.chapter < from) continue;
    const c = ch.chapter, lanes = [];
    const pages = (book) => {
      const list = [];
      for (const part of BOOKS[book].parts) {
        if (part[0] !== c && part[0] !== (c % 3 === 0 ? `P${c / 3}` : null)) continue;
        for (let p = part[1]; p <= part[2]; p += 2) list.push({ id: `${book}:${p}-${Math.min(p + 1, part[2])}`, area: book, chapter: c, from: p, to: Math.min(p + 1, part[2]), minutes: 25, title: `${BOOKS[book].name}, pages ${p}–${Math.min(p + 1, part[2])}`, href: `#/${book === 'kb' ? 'kursbuch' : 'uebungsbuch'}?p=${p}` });
      }
      return list;
    };
    if (areas.includes('kb')) lanes.push(pages('kb'));
    if (areas.includes('ub')) lanes.push(pages('ub'));
    if (areas.includes('hoeren')) lanes.push(Array.from({ length: LISTEN_SETS }, (_, i) => ({ id: `ho:${c}:${i + 1}`, area: 'hoeren', chapter: c, minutes: 10, title: `Hören, chapter ${c}, set ${i + 1}`, href: `#/hoeren?ch=${c}&set=${i + 1}` })));
    if (areas.includes('vocab')) {
      const l = [];
      for (let a = ch.first, n = 1; a <= ch.last; a += VOCAB_BLOCK, n++) { const b = Math.min(ch.last, a + VOCAB_BLOCK - 1); l.push({ id: `vo:${c}:${n}`, area: 'vocab', chapter: c, from: a, to: b, minutes: 10, title: `Words ${a}–${b}`, href: `#/learn?from=${a}&to=${b}&f=new` }); }
      lanes.push(l);
    }
    if (areas.includes('fehler')) lanes.push([{ id: `fe:${c}:1`, area: 'fehler', chapter: c, minutes: 10, title: 'Practise your open mistakes', href: '#/mistakes?practise=open' }, { id: `fe:${c}:2`, area: 'fehler', chapter: c, minutes: 10, title: 'Practise your open mistakes again', href: '#/mistakes?practise=open' }]);
    lanes.flatMap((l, k) => l.map((u, i) => ({ u, at: (i + 0.5) / l.length + k * 1e-4 }))).sort((a, b) => a.at - b.at).forEach((x) => out.push(x.u));
  }
  return out;
}

export const studyDays = (from, to, days, max = 1500) => { const out = []; for (let d = from; d <= to && out.length < max; d = addDays(d, 1)) if (days.includes(weekday(d))) out.push(d); return out; };

/**
 * settings: { start, target, minutes, days }  all: units()  state: Map id -> { status, day, doneDay }  own: extra tasks [{ id, title, minutes, area, day, status, doneDay }]
 * Finished work stays on the day it was done; everything else is spread again from today, so early or missed work adjusts by itself.
 */
export function schedule({ settings, all, state = new Map(), own = [], today }) {
  const st = (u) => state.get(u.id) || {};
  const list = [...own, ...all].filter((u) => st(u).status !== 'deleted' && u.status !== 'deleted').map((u) => ({ ...u, ...(st(u).title ? { title: st(u).title } : {}), minutes: st(u).minutes || u.minutes, status: st(u).status || u.status || 'todo', pin: st(u).day || u.day || null, doneDay: st(u).doneDay || u.doneDay || null }));
  const days = new Map(), put = (d, u) => { if (!days.has(d)) days.set(d, []); days.get(d).push(u); };
  const done = list.filter((u) => u.status === 'done'), skipped = list.filter((u) => u.status === 'skipped');
  done.forEach((u) => put(u.doneDay || today, { ...u, day: u.doneDay || today }));
  const open = list.filter((u) => u.status === 'todo');
  const overdue = open.filter((u) => u.pin && u.pin < today);
  const pinned = open.filter((u) => u.pin && u.pin >= today), free = open.filter((u) => !u.pin);
  overdue.forEach((u) => put(today, { ...u, day: today, overdue: true }));
  pinned.forEach((u) => put(u.pin, { ...u, day: u.pin, pinned: true }));
  const sum = (l) => l.reduce((n, u) => n + u.minutes, 0);
  const start = settings.start > today ? settings.start : today;
  const left = studyDays(start, settings.target, settings.days);
  const openMin = sum(open), total = sum(list) - sum(skipped);
  const need = left.length ? Math.ceil(openMin / left.length) : Infinity;
  const fits = need <= settings.minutes;
  // steady pace: finish near the target date, never more than the chosen minutes a day
  const pace = Math.min(settings.minutes, Math.max(Number.isFinite(need) ? need : settings.minutes, 10));
  let d = start, i = 0, guard = 0;
  while (i < free.length && guard++ < 4000) {
    if (settings.days.includes(weekday(d))) {
      let used = sum(days.get(d) || []);
      while (i < free.length && used + free[i].minutes / 2 <= pace) { put(d, { ...free[i], day: d }); used += free[i].minutes; i++; }
      if (!(days.get(d) || []).length && i < free.length) { put(d, { ...free[i], day: d }); i++; }
    }
    d = addDays(d, 1);
  }
  const last = [...days.entries()].filter(([, l]) => l.some((u) => u.status === 'todo')).map(([k]) => k).sort().at(-1) || today;
  // compared with a steady pace since the start
  const passed = settings.start < today ? studyDays(settings.start, addDays(today, -1), settings.days).length : 0, whole = Math.max(1, studyDays(settings.start, settings.target, settings.days).length);
  const expected = Math.min(1, passed / whole) * total, behind = Math.max(0, Math.round(expected - sum(done)));
  const byArea = {};
  for (const u of list) { if (u.status === 'skipped') continue; const a = (byArea[u.area] ||= { total: 0, done: 0, minutes: 0, doneMinutes: 0 }); a.total++; a.minutes += u.minutes; if (u.status === 'done') { a.done++; a.doneMinutes += u.minutes; } }
  return { days, today: days.get(today) || [], overdue, open: open.length, done: done.length, total: list.length - skipped.length, openMinutes: openMin, need, fits, finish: last, pace, behind, byArea, studyDaysLeft: left.length,
    next: free.filter((u) => ![...(days.get(today) || [])].some((x) => x.id === u.id)).slice(0, 3) };
}
