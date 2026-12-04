// سلسلة الأثر — sends the notifications that are due: pledge reminders and "a new leaf grew".
// Called every five minutes by pg_cron (see docs/superpowers/plans/2026-12-04-phase3-approved.md).
// Secrets: VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT (mailto:…), CRON_SECRET.
// The payload carries only { kind, seed, leaves }; the phone writes the words itself.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC'), env('VAPID_PRIVATE'));
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('no', { status: 401 });
  const { data, error } = await db.rpc('due_pushes');
  if (error) return new Response(error.message, { status: 500 });
  let sent = 0, gone = 0;
  for (const p of data ?? []) {
    const sub = { endpoint: p.endpoint, keys: { p256dh: p.p256dh, auth: p.auth } };
    try {
      await webpush.sendNotification(sub, JSON.stringify({ kind: p.kind, seed: p.seed, leaves: p.leaves }), { TTL: 6 * 3600, urgency: 'normal' });
      sent++;
    } catch (err) {
      // The phone unsubscribed or the address expired: forget it.
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { await db.from('push_subs').delete().eq('endpoint', p.endpoint); gone++; }
    }
  }
  return Response.json({ sent, gone });
});
