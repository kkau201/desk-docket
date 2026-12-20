// Desk Docket sync: a tiny Cloudflare Worker + KV store.
//
//   PUT /push            Desk Docket site -> store. Needs  Authorization: Bearer <WRITE_TOKEN>
//   GET /r/<READ_ID>     iPhone widget <- store. Read-only, today's tasks only.
//
// Bindings / secrets (set in the Cloudflare dashboard, never in this file):
//   DOCKET      KV namespace
//   WRITE_TOKEN secret, 32+ random characters. Lets the site write.
//   READ_ID     secret, 32+ random characters. Part of the read URL.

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
  'Access-Control-Allow-Methods': 'PUT, OPTIONS',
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
    if (!env.DOCKET || !env.WRITE_TOKEN || !env.READ_ID || env.WRITE_TOKEN.length < 32 || env.READ_ID.length < 32) {
      return reply(500, { error: 'not configured' });
    }
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return reply(204, null);

    if (url.pathname === '/push' && request.method === 'PUT') {
      const auth = request.headers.get('Authorization') || '';
      if (!auth.startsWith('Bearer ') || !(await same(auth.slice(7), env.WRITE_TOKEN))) {
        return reply(401, { error: 'unauthorized' });
      }
      const raw = await request.text();
      if (raw.length > MAX_BODY) return reply(413, { error: 'too large' });
      let tasks;
      try { tasks = clean(JSON.parse(raw)); } catch (e) { tasks = null; }
      if (!tasks) return reply(400, { error: 'bad payload' });

      // KV free tier allows ~1,000 writes a day: skip the write when nothing changed.
      const next = JSON.stringify(tasks);
      const current = await env.DOCKET.get('tasks');
      if (current !== next) {
        await env.DOCKET.put('tasks', next);
        await env.DOCKET.put('updatedAt', new Date().toISOString());
      }
      return reply(200, { ok: true, changed: current !== next });
    }

    if (request.method === 'GET' && url.pathname.startsWith('/r/')) {
      if (!(await same(url.pathname.slice(3), env.READ_ID))) return reply(404, { error: 'not found' });
      const [tasksRaw, updatedAt] = await Promise.all([env.DOCKET.get('tasks'), env.DOCKET.get('updatedAt')]);
      const tasks = tasksRaw ? JSON.parse(tasksRaw) : [];
      // The widget only ever needs today's list: nothing else leaves the store.
      const today = tasks.filter(t => t.today).map(({ id, text, tag, done, subtasks }) => ({ id, text, tag, done, subtasks }));
      return reply(200, { updatedAt: updatedAt || null, today });
    }

    return reply(404, { error: 'not found' });
  },
};
