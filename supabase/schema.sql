-- Cuaderno on Vercel: database, access rules and file storage for Supabase.
-- Run this whole file once in Supabase > SQL Editor. Then add your own email
-- as the teacher with the INSERT at the bottom.
--
-- The rules copy the claude.ai version exactly:
--   teacher            reads and writes everything
--   signed-in student  reads settings and files, and only their OWN copy of
--                      portal, work, joins, msgs, smsgs, subs, feedback
--                      writes only their OWN work, joins, smsgs, subs

-- ---------- teachers ----------
create table if not exists public.teachers (
  email text primary key
);
alter table public.teachers enable row level security;
-- nobody reads or edits this list through the app; manage it here in SQL.

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teachers t
    where lower(t.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
grant execute on function public.is_teacher() to authenticated;

-- ---------- documents (one row per app document, e.g. roster/abc123) ----------
create table if not exists public.docs (
  col text not null,          -- collection, e.g. 'roster'
  id  text not null,          -- document id, e.g. 'abc123' (a user id for per-student docs)
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
alter table public.docs enable row level security;
alter table public.docs replica identity full;

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  public.is_teacher()
  or col in ('settings', 'files')
  or (col in ('portal','work','joins','msgs','smsgs','subs','feedback') and id = auth.uid()::text)
);

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.is_teacher()
  or (col in ('work','joins','smsgs','subs') and id = auth.uid()::text)
);

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  public.is_teacher()
  or (col in ('work','joins','smsgs','subs') and id = auth.uid()::text)
) with check (
  public.is_teacher()
  or (col in ('work','joins','smsgs','subs') and id = auth.uid()::text)
);

drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  public.is_teacher()
  or (col in ('work','joins','smsgs','subs') and id = auth.uid()::text)
);

-- live updates
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- ---------- people's names (for linking student accounts) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null default ''
);
alter table public.profiles enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (public.is_teacher() or id = auth.uid());
drop policy if exists profiles_write on public.profiles;
create policy profiles_write on public.profiles for insert to authenticated
  with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------- uploaded files ----------
-- Public bucket: a file opens for anyone who has its link (same as claude.ai).
-- Links are random and only stored in private records.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assets', 'assets', true, 33554432,
        array['application/pdf','image/png','image/jpeg','image/webp','image/gif','image/heic','text/plain'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists assets_upload on storage.objects;
create policy assets_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'assets'
  and (public.is_teacher() or (storage.foldername(name))[1] = auth.uid()::text)
);
drop policy if exists assets_delete on storage.objects;
create policy assets_delete on storage.objects for delete to authenticated using (
  bucket_id = 'assets'
  and (public.is_teacher() or (storage.foldername(name))[1] = auth.uid()::text)
);

-- ---------- make yourself the teacher (change the email, then run) ----------
-- insert into public.teachers (email) values ('you@example.com');
