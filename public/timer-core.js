// Focus timer logic without any page code. Time is measured with timestamps, not by counting ticks,
// so it stays right after a refresh, in a background tab and when the device sleeps.
export const DEFAULTS = { focus: 25, short: 5, long: 15, every: 4, auto: false, sound: true, corner: 'br', mini: true };
export const minutesOf = (cfg, phase) => Math.min(240, Math.max(1, Number(cfg[phase]) || DEFAULTS[phase]));
export const fresh = (cfg, phase = 'focus', round = 0) => ({ phase, round, status: 'idle', total: minutesOf(cfg, phase) * 60000, left: minutesOf(cfg, phase) * 60000, endsAt: null, startedAt: null, id: null });

export function remaining(t, now) { return t.status === 'running' ? Math.max(0, t.endsAt - now) : t.left; }
export function start(t, now, id) { return t.status === 'running' ? t : { ...t, status: 'running', endsAt: now + t.left, startedAt: t.startedAt || now, id: t.id || id }; }
export function pause(t, now) { return t.status !== 'running' ? t : { ...t, status: 'paused', left: Math.max(0, t.endsAt - now), endsAt: null }; }
/** Real time spent in this phase so far, without pauses. */
export const spent = (t, now) => t.total - remaining(t, now);
export const record = (t, now) => ({ id: t.id, kind: t.phase, startedAt: new Date(t.startedAt).toISOString(), seconds: Math.round(spent(t, now) / 1000) });
export function nextPhase(t, cfg) {
  if (t.phase !== 'focus') return fresh(cfg, 'focus', t.round);
  const round = t.round + 1;
  return fresh(cfg, round % Math.max(1, Number(cfg.every) || 4) === 0 ? 'long' : 'short', round);
}
/** Called on every tick, on page load and when a tab wakes up. Returns the new state and what has to be saved. */
export function advance(t, cfg, now, makeId) {
  if (t.status !== 'running' || t.endsAt > now) return { t, saved: null, finished: null };
  const saved = record({ ...t }, t.endsAt), late = now - t.endsAt;
  let n = nextPhase(t, cfg);
  // starting by itself only makes sense when the learner is still there, not after the laptop slept for an hour
  if (cfg.auto && late < 90000) n = start(n, now, makeId());
  return { t: n, saved, finished: t.phase, late };
}
/** Stop or skip early: time already spent still counts (from one minute on). */
export function cut(t, cfg, now, { skip = false } = {}) {
  const s = t.startedAt && spent(t, now) >= 60000 ? record(t, now) : null;
  return { t: skip ? nextPhase(t, cfg) : fresh(cfg, t.phase, t.round), saved: s };
}
export const clock = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
