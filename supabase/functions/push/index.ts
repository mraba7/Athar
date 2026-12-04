// سلسلة الأثر — sends the notifications that are due: pledge reminders, daily reminders and "a new leaf grew".
// Called every five minutes by pg_cron with the cron secret. Its keys (VAPID pair, subject,
// cron secret) live in public.app_secrets, readable only with the service role.
// The payload carries only { kind, seed, leaves, lang, slot }; the phone writes the words itself.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
let keys: Record<string, string> | null = null;

async function settings() {
  if (keys) return keys;
  const { data, error } = await db.from('app_secrets').select('name, value');
  if (error) throw error;
  keys = Object.fromEntries((data ?? []).map(r => [r.name, r.value]));
  webpush.setVapidDetails(keys.vapid_subject, keys.vapid_public, keys.vapid_private);
  return keys;
}

Deno.serve(async req => {
  const k = await settings();
  if (!k.cron_secret || req.headers.get('x-cron-secret') !== k.cron_secret) return new Response('no', { status: 401 });
  const { data, error } = await db.rpc('due_pushes');
  if (error) return new Response(error.message, { status: 500 });
  let sent = 0, gone = 0;
  for (const p of data ?? []) {
    const sub = { endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } };
    try {
      await webpush.sendNotification(sub, JSON.stringify({ kind: p.kind, seed: p.seed, leaves: p.leaves, lang: p.lang, slot: p.slot }), { TTL: 6 * 3600, urgency: 'normal' });
      sent++;
    } catch (err) {
      // The phone unsubscribed or the address expired: forget it.
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await db.from('push_subs').delete().eq('endpoint', p.endpoint); gone++; }
    }
  }
  return Response.json({ sent, gone });
});
