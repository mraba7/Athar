// The Supabase project behind the site. Both values are public by design (the key is the
// "publishable" one; the database only answers through the functions in supabase/migrations).
// Left empty, the site works without a server: links carry no code and the tree stays empty.
export const SUPABASE_URL = '';
export const SUPABASE_KEY = '';
// Public VAPID key for reminders and "a new leaf grew" notifications (its private half lives
// only in the push function's secrets). Empty = no notifications; pledges are asked about on
// the next visit instead.
export const PUSH_KEY = '';
