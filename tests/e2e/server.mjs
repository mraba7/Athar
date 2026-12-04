// A stand-in Supabase for browser tests: the real migrations in an in-memory Postgres, behind
// just enough of the auth and REST endpoints for the real client library to talk to.
//   node tests/e2e/server.mjs        → http://localhost:54321
import { createServer } from 'node:http';
import { freshDb } from '../helpers/db.js';

const t = await freshDb();
const sessions = new Map();                         // access or refresh token → user id
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let queue = Promise.resolve();
const inTurn = fn => (queue = queue.then(fn, fn));   // one statement at a time: uid is session state

async function session(uid) {
  const now = Math.floor(Date.now() / 1000);
  const access = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', aud: 'authenticated', is_anonymous: true, iat: now, exp: now + 3600 })}.test`;
  const refresh = `r-${uid}-${now}-${Math.random().toString(36).slice(2)}`;
  sessions.set(access, uid); sessions.set(refresh, uid);
  const user = { id: uid, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  return { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: refresh, user };
}

const ARGS = { my_code: [], my_tree: [], set_name: ['p_name'], open_seed: ['p_code', 'p_seed'], mark_seed: ['p_seed', 'p_stage'],
  set_place: ['p_cc', 'p_city'], log_act: ['p_seed', 'p_kind'], seed_reach: ['p_seed'], save_push: ['p_endpoint', 'p_p256dh', 'p_auth'],
  drop_push: [], remind: ['p_seed', 'p_at'], seen_leaves: ['p_n'], set_daily: ['p_items', 'p_lang'], set_lang: ['p_lang'],
  set_saved: ['p_seeds'], my_saved: [], set_adhkar: ['p_items', 'p_lang'], report: ['p_seed', 'p_body', 'p_lang'], delete_me: [] };
const plain = v => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? Number(x) : x)));

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  if (req.method === 'OPTIONS') return send(204);
  let raw = ''; for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  const url = new URL(req.url, 'http://x');
  const uid = sessions.get((req.headers.authorization || '').replace('Bearer ', '')) ?? null;
  try {
    if (url.pathname === '/auth/v1/signup') return send(200, await session(await inTurn(() => t.person())));
    if (url.pathname === '/auth/v1/token') {
      const who = sessions.get(body.refresh_token);
      return who ? send(200, await session(who)) : send(400, { error: 'invalid_grant' });
    }
    if (url.pathname === '/auth/v1/user') return uid ? send(200, (await session(uid)).user) : send(401, { message: 'no session' });
    const fn = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1];
    if (fn && ARGS[fn]) {
      const names = ARGS[fn], call = `public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`;
      const rows = await inTurn(() => t.as(uid, fn === 'my_tree' ? `select * from ${call}` : `select ${call} as v`, names.map(n => body[n])));
      return send(200, plain(fn === 'my_tree' ? rows : rows[0].v));
    }
    send(404, { message: 'not found' });
  } catch (err) { send(400, { message: String(err.message || err) }); }
}).listen(54321, () => console.log('fake supabase on http://localhost:54321'));
