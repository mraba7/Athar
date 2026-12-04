// The Supabase project behind the site. Both values are public by design (the key is the
// "publishable" one; the database only answers through the functions in supabase/migrations).
// Left empty, the site works without a server: links carry no code and the tree stays empty.
export const SUPABASE_URL = 'https://kwmnrtkfqfzvdlvlkskz.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_0MRGl1Gx0ksupcbHfxAJ5g_ywOz6t9z';
// Public VAPID key for reminders and "a new leaf grew" notifications (its private half lives
// only in the push function's secrets). Empty = no notifications; pledges are asked about on
// the next visit instead.
export const PUSH_KEY = 'BFWbBALsFgxbickbwKUAowfwA65AYrBBcV82l9hW6-6S415JKSKtNU1jj_PlZZR4vazsgaLSHRDbb9XudVGPXP8';
// Cloudflare Turnstile site key (public). Set before turning on Captcha in Supabase; empty = no
// bot check. The secret half is pasted in Supabase → Authentication → Attack Protection.
export const TURNSTILE_KEY = '0x4AAAAAAGfnGOxeEPimDjOl';
