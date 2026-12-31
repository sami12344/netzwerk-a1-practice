// Which AI answers. The owner adds one or more keys on the server; the models are asked in this order, and the next one steps in when one
// is out of quota, busy or slow: Google Gemini (free plan), DeepSeek (paid, cheap), Claude (paid). No key ever reaches the browser.
import Anthropic from '@anthropic-ai/sdk';

const NAMES = { gemini: 'Google Gemini', deepseek: 'DeepSeek', claude: 'Claude' };
const URLS = { gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', deepseek: 'https://api.deepseek.com/chat/completions' };
// Google allows the free plan only for visitors outside the EEA, Switzerland and the United Kingdom.
const PAID_ONLY = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH GB UK'.split(' '));
const TOTAL = 52_000, FIRST = 36_000; // Vercel ends a request after 60 seconds
const split = (s, d) => String(s || d).split(',').map((x) => x.trim()).filter(Boolean);
export const fail = (status, message, extra = {}) => Object.assign(new Error(message), { status, expose: true, ...extra });

/** Makes the answer have exactly the shape that was asked for. Unknown fields go, missing ones become empty; for a choice the last value is the careful one. */
export function fit(s, v) {
  const t = [].concat(s.type), none = t.includes('null') ? null : undefined;
  if (s.enum) return s.enum.includes(v) ? v : none !== undefined ? null : s.enum.at(-1);
  if (v == null && none === null) return null;
  if (t.includes('object')) { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object'); return Object.fromEntries(Object.entries(s.properties).map(([k, p]) => [k, k in v || p.type !== 'object' ? fit(p, v[k]) : fit(p, {})])); }
  if (t.includes('array')) return (Array.isArray(v) ? v : []).flatMap((x) => { try { return [fit(s.items, x)]; } catch { return []; } });
  if (t.includes('integer')) return Number.isFinite(Number(v)) && v !== '' && v != null ? Math.round(Number(v)) : -1;
  if (t.includes('boolean')) return v === true || v === 'true';
  return typeof v === 'object' && v ? '' : String(v ?? '');
}
/** Reads JSON even when a model wraps it in a code block or adds a line around it. */
export function readJson(text) {
  const t = String(text || ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON');
  return JSON.parse(t.slice(a, b + 1));
}
/** Google's daily quota starts again at midnight in California. */
export function nextQuota(ms) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return ms + (24 * 60 - ((p.hour % 24) * 60 + p.minute)) * 60_000;
}

export function createModels({ env, client: injected, fetch: get = (...a) => fetch(...a), clock = Date.now }) {
  const chain = [];
  if (env.GEMINI_API_KEY) for (const m of split(env.GEMINI_MODELS, 'gemini-helium,gemini-3.5-flash-lite')) chain.push({ by: 'gemini', model: m, key: env.GEMINI_API_KEY, free: env.GEMINI_PAID !== '1' });
  if (env.DEEPSEEK_API_KEY) chain.push({ by: 'deepseek', model: env.DEEPSEEK_MODEL || 'deepseek-flash', key: env.DEEPSEEK_API_KEY });
  if (injected || env.ANTHROPIC_API_KEY) chain.push({ by: 'claude', model: env.AI_MODEL || 'claude-opus-5-6', key: env.ANTHROPIC_API_KEY });
  const rest = new Map(); // model -> { until, why }
  const usable = (country) => chain.filter((c) => !(c.free && PAID_ONLY.has(String(country || '').toUpperCase())));
  let claude = injected || null;

  async function viaHttp(c, { system, schema, parts, effort, maxTokens }, ms, plain = false) {
    const loose = plain || c.by === 'deepseek', body = { model: c.model, max_tokens: maxTokens, messages: [
      { role: 'system', content: loose ? `${system}\nAnswer with one JSON object and nothing else. It must follow this JSON schema: ${JSON.stringify(schema)}` : system },
      { role: 'user', content: parts.map((p) => (p.image ? { type: 'image_url', image_url: { url: `data:${p.image.type};base64,${p.image.data}` } } : { type: 'text', text: p.text })) }] };
    if (c.by === 'deepseek') Object.assign(body, { response_format: { type: 'json_object' }, thinking: { type: effort === 'low' ? 'disabled' : 'enabled' } });
    else if (!plain) Object.assign(body, { reasoning_effort: effort, response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema } } });
    const started = clock();
    let r;
    try { r = await get(URLS[c.by], { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }); } catch { throw { kind: 'slow' }; }
    const text = await r.text().catch(() => '');
    if (!r.ok) {
      if (r.status === 401 || r.status === 403 || (r.status === 400 && /api.?key/i.test(text))) throw { kind: 'key', log: `${r.status}` };
      if (r.status === 402) throw { kind: 'money' };
      if (r.status === 404) throw { kind: 'model', log: text.slice(0, 200) };
      if (r.status === 429) throw /per.?day|daily|quota_exceeded/i.test(text) ? { kind: 'day' } : { kind: 'busy', wait: Number(/retryDelay\W+(\d+)/.exec(text)?.[1]) || 30 };
      if (r.status === 400 && !plain && ms - (clock() - started) > 8000) return viaHttp(c, { system, schema, parts, effort, maxTokens }, ms - (clock() - started), true); // this model does not know one of the options
      throw { kind: r.status >= 500 ? 'busy' : 'bad', wait: 20, log: `${r.status} ${text.slice(0, 200)}` };
    }
    let choice; try { choice = JSON.parse(text).choices[0]; } catch { throw { kind: 'bad', log: 'unreadable reply' }; }
    if (choice.finish_reason === 'length') throw { kind: 'bad', log: 'cut off' };
    try { return { data: fit(schema, readJson(choice.message.content)), model: c.model }; } catch { throw { kind: 'bad', log: 'not the asked-for JSON' }; }
  }

  async function viaClaude(c, { system, schema, parts, effort, maxTokens }, ms) {
    claude ||= new Anthropic({ apiKey: c.key, maxRetries: 1 });
    const params = { model: c.model, max_tokens: maxTokens, system, output_config: { effort, format: { type: 'json_schema', schema } },
      messages: [{ role: 'user', content: parts.map((p) => (p.image ? { type: 'image', source: { type: 'base64', media_type: p.image.type, data: p.image.data } } : { type: 'text', text: p.text })) }] };
    // if a safety classifier declines a harmless textbook sentence, the API retries it on another model by itself
    if (/^claude-(opus-5|sonnet-5-[56]|fable-5)/.test(c.model)) Object.assign(params, { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    let r;
    try { r = await claude.beta.messages.create(params, { timeout: ms }); } catch (e) {
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw { kind: 'key' };
      if (e instanceof Anthropic.RateLimitError) throw { kind: 'busy', wait: 30 };
      if (e instanceof Anthropic.APIConnectionError) throw { kind: 'slow' };
      if (e instanceof Anthropic.APIError) throw { kind: 'bad', log: `${e.status} ${e.message}` };
      throw e;
    }
    if (r.stop_reason !== 'end_turn') throw { kind: r.stop_reason === 'refusal' ? 'no' : 'bad', log: r.stop_reason };
    try { return { data: fit(schema, readJson(r.content.filter((b) => b.type === 'text').map((b) => b.text).join(''))), model: r.model || c.model }; } catch { throw { kind: 'bad', log: 'not the asked-for JSON' }; }
  }

  return {
    /** What a visitor from this country can use. */
    status(country) {
      const u = usable(country), now = clock(), first = u.find((c) => !(rest.get(c.model)?.until > now)) || u[0];
      return { enabled: !!u.length, region: !u.length && !!chain.length, by: first ? NAMES[first.by] : null, model: first?.model || null, free: !!first?.free, order: chain.map((c) => ({ by: NAMES[c.by], model: c.model, free: !!c.free, resting: rest.get(c.model)?.until > now ? rest.get(c.model) : null })) };
    },
    async ask(job, country) {
      const u = usable(country), end = clock() + TOTAL, seen = [];
      if (!chain.length) throw fail(503, 'AI is not switched on for this site yet. The owner has to add a free key first.');
      if (!u.length) throw fail(403, 'The free AI of this site cannot be used from your country. Everything else works as usual.');
      for (const [i, c] of u.entries()) {
        const r = rest.get(c.model); if (r && r.until > clock()) { seen.push(r); continue; }
        const left = end - clock(); if (left < 6000) break;
        try { return await (c.by === 'claude' ? viaClaude : viaHttp)(c, job, i < u.length - 1 ? Math.min(FIRST, left) : left); } catch (e) {
          if (!e.kind) throw e;
          if (e.log) console.error(`AI ${c.model}: ${e.kind} ${e.log}`);
          const wait = { day: nextQuota(clock()) - clock(), busy: (e.wait || 30) * 1000, money: 3_600_000, model: 3_600_000, key: 60_000 }[e.kind]; // a slow or unreadable answer says nothing about the next question
          const s = { why: e.kind, until: clock() + (wait || 0) }; if (wait) rest.set(c.model, s); seen.push(s);
        }
      }
      const has = (k) => seen.some((s) => s.why === k), until = Math.min(...seen.map((s) => s.until));
      if (seen.length && seen.every((s) => ['day', 'money', 'model', 'key'].includes(s.why)) && has('day')) throw fail(429, 'Today’s free AI quota is used up. Everything that was already explained still opens.', { until: new Date(until).toISOString() });
      if (has('key') && seen.every((s) => s.why === 'key')) throw fail(503, 'The AI key on the server is not valid. The site owner needs to check it.');
      if (has('money') && seen.every((s) => s.why === 'money')) throw fail(503, 'The AI account of this site has no balance left. The site owner needs to top it up.');
      if (has('busy')) throw fail(429, 'The AI is busy right now. Please try again in a minute.');
      if (has('slow')) throw fail(504, 'The AI did not answer in time. Please try again.');
      if (has('no')) throw fail(502, 'The AI declined to answer this one.');
      throw fail(502, 'The AI could not answer this time. Your work is saved; please try again.');
    },
  };
}
