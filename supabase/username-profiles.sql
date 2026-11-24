-- Enable Anonymous Sign-Ins in Supabase Dashboard > Authentication > Sign In / Providers.
-- Usernames identify profiles; the secret word is the credential. This migration
-- stores only a salted bcrypt hash and allows verified device sessions to access
-- the owner's existing user_app_data row through RLS.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.veltrio_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null check (char_length(display_name) between 1 and 40),
  secret_hash text
);

alter table public.veltrio_profiles add column if not exists secret_hash text;
alter table public.veltrio_profiles drop column if exists created_at;
alter table public.veltrio_profiles enable row level security;
revoke all on public.veltrio_profiles from anon, authenticated;
grant select (user_id, username, display_name)
  on public.veltrio_profiles to authenticated;

create table if not exists public.veltrio_profile_sessions (
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  session_user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.veltrio_profile_sessions drop column if exists created_at;

alter table public.veltrio_profile_sessions enable row level security;
revoke all on public.veltrio_profile_sessions from anon, authenticated;
grant select (owner_user_id, session_user_id)
  on public.veltrio_profile_sessions to authenticated;

drop policy if exists "Users can view their own Veltrio session mapping" on public.veltrio_profile_sessions;
create policy "Users can view their own Veltrio session mapping"
  on public.veltrio_profile_sessions for select to authenticated
  using (session_user_id = (select auth.uid()));

alter table public.veltrio_profiles drop constraint if exists veltrio_profiles_username_check;
alter table public.veltrio_profiles add constraint veltrio_profiles_username_check
  check (username ~ '^[a-z0-9_@#-]{8,32}$') not valid;

drop policy if exists "Users can view their own Veltrio profile" on public.veltrio_profiles;
create policy "Users can view their own Veltrio profile"
  on public.veltrio_profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = veltrio_profiles.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  );

create table if not exists public.veltrio_login_attempts (
  username text primary key,
  failed_attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz
);

alter table public.veltrio_login_attempts enable row level security;
revoke all on public.veltrio_login_attempts from anon, authenticated;

create or replace function public.create_veltrio_profile(
  p_username text,
  p_display_name text,
  p_secret_word text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(trim(p_username));
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'A session is required'; end if;
  if v_username !~ '^[a-z0-9_@#-]{8,32}$' then raise exception 'Invalid username'; end if;
  if char_length(trim(p_display_name)) not between 1 and 40 then raise exception 'Invalid display name'; end if;
  if p_secret_word is null or char_length(p_secret_word) not between 6 and 72 or octet_length(p_secret_word) > 72 then
    raise exception 'Secret word must be 6 to 72 characters';
  end if;

  insert into public.veltrio_profiles (user_id, username, display_name, secret_hash)
  values (
    v_user_id,
    v_username,
    trim(p_display_name),
    extensions.crypt(p_secret_word, extensions.gen_salt('bf', 12))
  );

  insert into public.veltrio_profile_sessions (owner_user_id, session_user_id)
  values (v_user_id, v_user_id)
  on conflict (session_user_id) do update set owner_user_id = excluded.owner_user_id;

  return jsonb_build_object('user_id', v_user_id, 'username', v_username, 'display_name', trim(p_display_name));
end;
$$;

revoke all on function public.create_veltrio_profile(text, text, text) from public;
grant execute on function public.create_veltrio_profile(text, text, text) to anon, authenticated;

create or replace function public.verify_veltrio_secret(
  p_username text,
  p_secret_word text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(trim(p_username));
  v_session_user_id uuid := auth.uid();
  v_profile public.veltrio_profiles%rowtype;
  v_attempt public.veltrio_login_attempts%rowtype;
  v_window timestamptz;
  v_failures integer;
begin
  if v_session_user_id is null then return null; end if;
  if v_username !~ '^[a-z0-9_@#-]{8,32}$' then return null; end if;

  insert into public.veltrio_login_attempts (username)
  values (v_username)
  on conflict (username) do nothing;
  select * into v_attempt
  from public.veltrio_login_attempts
  where username = v_username
  for update;

  if v_attempt.locked_until is not null and v_attempt.locked_until > now() then
    return null;
  end if;

  select * into v_profile
  from public.veltrio_profiles
  where username = v_username;

  if not found or v_profile.secret_hash is null or p_secret_word is null
    or extensions.crypt(p_secret_word, v_profile.secret_hash) <> v_profile.secret_hash then
    v_window := case
      when v_attempt.window_started_at < now() - interval '15 minutes' then now()
      else v_attempt.window_started_at
    end;
    v_failures := case
      when v_attempt.window_started_at < now() - interval '15 minutes' then 1
      else v_attempt.failed_attempts + 1
    end;
    update public.veltrio_login_attempts
    set failed_attempts = v_failures,
        window_started_at = v_window,
        locked_until = case when v_failures >= 5 then now() + interval '15 minutes' else null end
    where username = v_username;
    return null;
  end if;

  delete from public.veltrio_login_attempts where username = v_username;
  insert into public.veltrio_profile_sessions (owner_user_id, session_user_id)
  values (v_profile.user_id, v_session_user_id)
  on conflict (session_user_id) do update set owner_user_id = excluded.owner_user_id;

  return jsonb_build_object(
    'user_id', v_profile.user_id,
    'username', v_profile.username,
    'display_name', v_profile.display_name
  );
end;
$$;

revoke all on function public.verify_veltrio_secret(text, text) from public;
grant execute on function public.verify_veltrio_secret(text, text) to anon, authenticated;

create or replace function public.get_veltrio_profile_for_session()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', profile.user_id,
    'username', profile.username,
    'display_name', profile.display_name
  )
  from public.veltrio_profiles as profile
  where profile.user_id = (select auth.uid())
     or exists (
       select 1 from public.veltrio_profile_sessions as session_map
       where session_map.owner_user_id = profile.user_id
         and session_map.session_user_id = (select auth.uid())
     )
  limit 1;
$$;

revoke all on function public.get_veltrio_profile_for_session() from public;
grant execute on function public.get_veltrio_profile_for_session() to authenticated;

drop policy if exists "Users can read their own Veltrio data" on public.user_app_data;
create policy "Users can read their own Veltrio data"
  on public.user_app_data for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = user_app_data.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can create their own Veltrio data" on public.user_app_data;
create policy "Users can create their own Veltrio data"
  on public.user_app_data for insert to authenticated
  with check (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = user_app_data.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update their own Veltrio data" on public.user_app_data;
create policy "Users can update their own Veltrio data"
  on public.user_app_data for update to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = user_app_data.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = user_app_data.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete their own Veltrio data" on public.user_app_data;
create policy "Users can delete their own Veltrio data"
  on public.user_app_data for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = user_app_data.user_id
        and session_map.session_user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can upload their own Veltrio avatar" on storage.objects;
create policy "Users can upload their own Veltrio avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.veltrio_profile_sessions as session_map
        where session_map.owner_user_id::text = (storage.foldername(name))[1]
          and session_map.session_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can update their own Veltrio avatar" on storage.objects;
create policy "Users can update their own Veltrio avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.veltrio_profile_sessions as session_map
        where session_map.owner_user_id::text = (storage.foldername(name))[1]
          and session_map.session_user_id = (select auth.uid())
      )
    )
  )
  with check (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.veltrio_profile_sessions as session_map
        where session_map.owner_user_id::text = (storage.foldername(name))[1]
          and session_map.session_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can read their own Veltrio avatar" on storage.objects;
create policy "Users can read their own Veltrio avatar"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.veltrio_profile_sessions as session_map
        where session_map.owner_user_id::text = (storage.foldername(name))[1]
          and session_map.session_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Users can delete their own Veltrio avatar" on storage.objects;
create policy "Users can delete their own Veltrio avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.veltrio_profile_sessions as session_map
        where session_map.owner_user_id::text = (storage.foldername(name))[1]
          and session_map.session_user_id = (select auth.uid())
      )
    )
  );
