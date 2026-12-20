// Desk Docket sync: a tiny Cloudflare Worker + KV store.
//
//   PUT /push            Desk Docket site -> store. Needs  Authorization: Bearer <WRITE_TOKEN>
//   GET /today           iPhone widget <- store. Public: today's task names and ticks, plus a signed tick code per task.
//   POST /tick           iPhone widget -> store. Needs a tick code from /today (valid for that one task, 24 h). Can only tick or untick that task.
//   GET /ticks           Desk Docket site <- store. Needs  Authorization: Bearer <WRITE_TOKEN>. Ticks and unticks made on the widget: { id: true|false }.
//
// Bindings / secrets (set in the Cloudflare dashboard, never in this file):
//   DOCKET      KV namespace
//   WRITE_TOKEN secret, 32+ random characters. Lets the site write.

const MAX_BODY = 64 * 1024;
const MAX_TASKS = 200;
const enc = new TextEncoder();

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const CORS = {
  'Access-Control-Allow-Origin': '*', // writes are protected by the bearer token, not by origin
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

const reply = (status, body, extra = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...CORS, ...extra } });

// Constant-time comparison (hash both sides so lengths never leak).
async function same(a, b) {
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(String(a))),
    crypto.subtle.digest('SHA-256', enc.encode(String(b))),
  ]).then(r => r.map(buf => new Uint8Array(buf)));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const TICK_TTL = 24 * 60 * 60 * 1000;
const MAX_TICKS = 200;

// Tick code: HMAC-SHA256 over the task id and an expiry time, keyed by WRITE_TOKEN. The key never leaves the Worker.
async function tickCode(env, id, exp) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.WRITE_TOKEN), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('tick|' + id + '|' + exp)));
  return Array.from(sig.slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
}
const readTicks = async env => { try { return JSON.parse((await env.DOCKET.get('ticks')) || '{}') || {}; } catch (e) { return {}; } };
const authed = async (request, env) => {
  const auth = request.headers.get('Authorization') || '';
  return auth.startsWith('Bearer ') && (await same(auth.slice(7), env.WRITE_TOKEN));
};

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function clean(body) {
  if (!body || body.v !== 1 || !Array.isArray(body.tasks) || body.tasks.length > MAX_TASKS) return null;
  const tasks = body.tasks.map(t => ({
    id: str(t && t.id, 64),
    text: str(t && t.text, 200),
    tag: str(t && t.tag, 24),
    today: !!(t && t.today),
    pinned: !!(t && t.pinned),
    done: !!(t && t.done),
    subtasks: (Array.isArray(t && t.subtasks) ? t.subtasks : []).slice(0, 30).map(s => ({
      text: str(s && s.text, 200),
      done: !!(s && s.done),
    })),
  })).filter(t => t.id && t.text);
  return tasks;
}

export default {
  async fetch(request, env) {
    if (!env.DOCKET || !env.WRITE_TOKEN || env.WRITE_TOKEN.length < 32) {
      return reply(500, { error: 'not configured' });
    }
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return reply(204, null);

    if (url.pathname === '/push' && request.method === 'PUT') {
      if (!(await authed(request, env))) return reply(401, { error: 'unauthorized' });
      const raw = await request.text();
      if (raw.length > MAX_BODY) return reply(413, { error: 'too large' });
      // ackv: { id: true|false } = the widget ticks the site has applied. A tick that changed since (a newer tap) stays.
      // ack: [ids] is the older form of the same thing; it is used only when ackv is missing.
      let tasks, ack = {}, ackAll = [];
      try {
        const body = JSON.parse(raw); tasks = clean(body);
        const a = body.ackv && typeof body.ackv === 'object' && !Array.isArray(body.ackv) ? body.ackv : null;
        if (a) for (const id of Object.keys(a).slice(0, MAX_TICKS)) ack[str(id, 64)] = !!a[id];
        else if (Array.isArray(body.ack)) ackAll = body.ack.slice(0, MAX_TICKS).map(x => str(x, 64));
      } catch (e) { tasks = null; }
      if (!tasks) return reply(400, { error: 'bad payload' });

      // The site has seen these widget ticks: forget them, so it can untick later. Also forget ticks of deleted tasks.
      const ticks = await readTicks(env), ids = new Set(tasks.map(t => t.id));
      let ticksChanged = false;
      for (const id of Object.keys(ticks)) if ((id in ack && ack[id] === !!ticks[id]) || ackAll.includes(id) || !ids.has(id)) { delete ticks[id]; ticksChanged = true; }
      if (ticksChanged) await env.DOCKET.put('ticks', JSON.stringify(ticks));

      // KV free tier allows ~1,000 writes a day: skip the write when nothing changed.
      const next = JSON.stringify(tasks);
      const current = await env.DOCKET.get('tasks');
      if (current !== next) {
        await env.DOCKET.put('tasks', next);
        await env.DOCKET.put('updatedAt', new Date().toISOString());
      }
      return reply(200, { ok: true, changed: current !== next });
    }

    if (request.method === 'GET' && url.pathname === '/version') return reply(200, { version: 3 });

    if (request.method === 'GET' && url.pathname === '/today') {
      const [tasksRaw, updatedAt] = await Promise.all([env.DOCKET.get('tasks'), env.DOCKET.get('updatedAt')]);
      const tasks = tasksRaw ? JSON.parse(tasksRaw) : [];
      // Public on purpose, so the widget needs no secret. It exposes as little as possible:
      // today's task names, tags, ticks and an id. No subtasks, pinned flags or other tasks.
      const ticks = await readTicks(env), exp = Date.now() + TICK_TTL;
      const today = await Promise.all(tasks.filter(t => t.today).map(async ({ id, text, tag, done }) =>
        ({ id, text, tag, done: id in ticks ? !!ticks[id] : !!done, exp, k: await tickCode(env, id, exp) })));
      return reply(200, { updatedAt: updatedAt || null, today });
    }

    if (request.method === 'POST' && url.pathname === '/tick') {
      const raw = await request.text();
      if (raw.length > 1024) return reply(413, { error: 'too large' });
      let b;
      try { b = JSON.parse(raw); } catch (e) { b = null; }
      const id = str(b && b.id, 64), k = str(b && b.k, 64), exp = Number(b && b.exp), now = Date.now();
      if (!id || !k || !(exp > now) || exp > now + TICK_TTL + 60000) return reply(400, { error: 'bad or expired code' });
      if (!(await same(k, await tickCode(env, id, exp)))) return reply(401, { error: 'bad code' });
      const tasks = JSON.parse((await env.DOCKET.get('tasks')) || '[]');
      const task = tasks.find(t => t.id === id && t.today);
      if (!task) return reply(404, { error: 'not a task for today' });
      const want = !(b && b.done === false), ticks = await readTicks(env), before = JSON.stringify(ticks);
      if (want === !!task.done) delete ticks[id]; // the site already says so: nothing for it to learn
      else if (id in ticks || Object.keys(ticks).length < MAX_TICKS) ticks[id] = want;
      if (JSON.stringify(ticks) !== before) await env.DOCKET.put('ticks', JSON.stringify(ticks));
      return reply(200, { ok: true });
    }

    if (request.method === 'GET' && url.pathname === '/ticks') {
      if (!(await authed(request, env))) return reply(401, { error: 'unauthorized' });
      return reply(200, { ticks: await readTicks(env) });
    }

    return reply(404, { error: 'not found' });
  },
};
