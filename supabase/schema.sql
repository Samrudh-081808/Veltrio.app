create table if not exists public.user_app_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and data->>'version' = '1'),
  updated_at timestamptz not null default now()
);

alter table public.user_app_data enable row level security;

revoke all on public.user_app_data from anon;
grant select, insert, update, delete on public.user_app_data to authenticated;

drop policy if exists "Users can read their own Veltrio data" on public.user_app_data;
create policy "Users can read their own Veltrio data"
  on public.user_app_data for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own Veltrio data" on public.user_app_data;
create policy "Users can create their own Veltrio data"
  on public.user_app_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own Veltrio data" on public.user_app_data;
create policy "Users can update their own Veltrio data"
  on public.user_app_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own Veltrio data" on public.user_app_data;
create policy "Users can delete their own Veltrio data"
  on public.user_app_data for delete to authenticated
  using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload their own Veltrio avatar" on storage.objects;
create policy "Users can upload their own Veltrio avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can update their own Veltrio avatar" on storage.objects;
create policy "Users can update their own Veltrio avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can read their own Veltrio avatar" on storage.objects;
create policy "Users can read their own Veltrio avatar"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can delete their own Veltrio avatar" on storage.objects;
create policy "Users can delete their own Veltrio avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
