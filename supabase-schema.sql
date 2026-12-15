-- Jotdown private cloud database starter schema
-- Run in Supabase SQL Editor after creating your Supabase project.
-- Every row belongs to the authenticated user; RLS prevents cross-user access.

create table if not exists public.notes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  tags text[] not null default '{}',
  color text not null default 'default',
  type text not null default 'note',
  items jsonb not null default '[]'::jsonb,
  url text,
  reminder timestamptz,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists notes_user_updated_idx
  on public.notes (user_id, updated_at desc);
create index if not exists notes_user_reminder_idx
  on public.notes (user_id, reminder)
  where reminder is not null;
create index if not exists notes_tags_idx on public.notes using gin(tags);

alter table public.notes enable row level security;

drop policy if exists "Users can read their own notes" on public.notes;
create policy "Users can read their own notes"
  on public.notes for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own notes" on public.notes;
create policy "Users can insert their own notes"
  on public.notes for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own notes" on public.notes;
create policy "Users can update their own notes"
  on public.notes for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own notes" on public.notes;
create policy "Users can delete their own notes"
  on public.notes for delete to authenticated
  using (auth.uid() = user_id);

-- Storage bucket for private attachments.
insert into storage.buckets (id, name, public)
values ('jotdown-private', 'jotdown-private', false)
on conflict (id) do nothing;

drop policy if exists "Users read own Jotdown files" on storage.objects;
create policy "Users read own Jotdown files"
  on storage.objects for select to authenticated
  using (bucket_id = 'jotdown-private' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users upload own Jotdown files" on storage.objects;
create policy "Users upload own Jotdown files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'jotdown-private' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own Jotdown files" on storage.objects;
create policy "Users update own Jotdown files"
  on storage.objects for update to authenticated
  using (bucket_id = 'jotdown-private' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'jotdown-private' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own Jotdown files" on storage.objects;
create policy "Users delete own Jotdown files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'jotdown-private' and (storage.foldername(name))[1] = auth.uid()::text);
