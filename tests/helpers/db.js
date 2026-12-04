// A real Postgres in memory (PGlite) loaded with our migrations, with just enough of
// Supabase stubbed around it: the two roles, auth.users, and auth.uid().
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../../supabase/migrations/', import.meta.url);

export async function freshDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'));
  let n = 0;
  /** A new signed-in person (an auth.users row); returns their id. */
  const person = async () => {
    const id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
    await db.query('insert into auth.users (id) values ($1)', [id]);
    return id;
  };
  /** Run one statement as `uid` (null = signed out); returns the rows. */
  const as = async (uid, sql, params = []) => {
    await db.query("select set_config('test.uid', $1, false)", [uid ?? '']);
    return (await db.query(sql, params)).rows;
  };
  return { db, person, as };
}
