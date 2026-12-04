// سلسلة الأثر — recitation audio from Quran Foundation (Quran.com), under its developer terms.
//   GET ?r=sudais|shuraym&keys=2:285,2:286  →  { "2:285": "https://verses.quran.com/…mp3", … }
// A key Quran Foundation cannot serve (pre-live credentials hold only surahs 1–2 and two
// reciters) comes back null, and the page plays its fallback for that verse.
// Secret: QF_CLIENT_SECRET. Optional QF_ENV=production once production access is approved.
const LIVE = Deno.env.get('QF_ENV') === 'production';
const CLIENT_ID = LIVE ? '22b41314-c35f-4660-ae40-ba73fa25abf1' : 'a5a7eb6c-38b1-4303-ac9d-6e03de346e88';
const TOKEN_URL = LIVE ? 'https://oauth2.quran.foundation/oauth2/token' : 'https://prelive-oauth2.quran.foundation/oauth2/token';
const API = (LIVE ? 'https://apis.quran.foundation' : 'https://apis-prelive.quran.foundation') + '/content/api/v4';
const AUDIO_HOST = 'https://verses.quran.com/';
const RECITATIONS: Record<string, number> = { sudais: 3, shuraym: 10 };
const KEY = /^\d{1,3}:\d{1,3}$/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

let token = '', until = 0;
const cache = new Map<string, string | null>();

async function auth() {
  if (token && Date.now() < until) return token;
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + btoa(`${CLIENT_ID}:${Deno.env.get('QF_CLIENT_SECRET') ?? ''}`) },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'content.audio.read' }),
  });
  if (!res.ok) throw new Error('token ' + res.status);
  const t = await res.json();
  token = t.access_token; until = Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000;
  return token;
}

async function urlOf(recitation: number, key: string) {
  const id = `${recitation}/${key}`;
  if (cache.has(id)) return cache.get(id)!;
  let url: string | null = null;
  try {
    const res = await fetch(`${API}/recitations/${recitation}/by_ayah/${key}`, { headers: { 'x-auth-token': await auth(), 'x-client-id': CLIENT_ID } });
    if (res.ok) {
      const f = (await res.json()).audio_files?.[0]?.url;
      if (f) url = /^https?:/.test(f) ? f : AUDIO_HOST + f.replace(/^\/+/, '');
    }
  } catch { /* the page falls back */ }
  if (cache.size > 5000) cache.clear();
  cache.set(id, url);
  return url;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const u = new URL(req.url), r = RECITATIONS[u.searchParams.get('r') ?? ''];
  const keys = (u.searchParams.get('keys') ?? '').split(',').filter(k => KEY.test(k)).slice(0, 20);
  if (!r || !keys.length) return Response.json({ error: 'r and keys are required' }, { status: 400, headers: CORS });
  const out: Record<string, string | null> = {};
  for (const k of keys) out[k] = await urlOf(r, k);
  return Response.json(out, { headers: { ...CORS, 'cache-control': 'public, max-age=86400' } });
});
