-- Run in Supabase SQL Editor. Set the avatars bucket to private in Dashboard
-- Storage settings; Storage buckets must not be changed with SQL.
-- Account deletion is available only to the authenticated session owner.
alter table public.user_app_data drop column if exists updated_at;
alter table public.veltrio_profiles drop column if exists created_at;
alter table public.veltrio_profile_sessions drop column if exists created_at;

create or replace function public.delete_veltrio_account()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requester_id uuid := auth.uid();
  v_owner_id uuid;
  v_username text;
begin
  if v_requester_id is null then
    raise exception 'Sign in before deleting your account.';
  end if;

  select session_map.owner_user_id
    into v_owner_id
    from public.veltrio_profile_sessions as session_map
   where session_map.session_user_id = v_requester_id;

  v_owner_id := coalesce(v_owner_id, v_requester_id);

  -- Storage objects must be removed through the Storage API, never SQL.
  -- The app removes the normal avatar first; this guard prevents deleting the
  -- Auth user if any account-owned object is still present.
  if exists (
    select 1
      from storage.objects as stored_object
     where stored_object.name like v_owner_id::text || '/%'
  ) then
    raise exception 'Remove your profile photo before deleting your account, then try again.';
  end if;

  select profile.username
    into v_username
    from public.veltrio_profiles as profile
   where profile.user_id = v_owner_id;

  if v_username is not null then
    delete from public.veltrio_login_attempts
     where username = v_username;
  end if;

  -- Remove other anonymous device sessions linked to this profile first.
  delete from auth.users as linked_user
   where linked_user.id in (
     select session_map.session_user_id
       from public.veltrio_profile_sessions as session_map
      where session_map.owner_user_id = v_owner_id
        and session_map.session_user_id not in (v_owner_id, v_requester_id)
   );

  -- Existing foreign keys cascade to profile, session mapping, and habit data.
  delete from auth.users as owner_user
   where owner_user.id = v_owner_id;

  if v_requester_id <> v_owner_id then
    delete from auth.users as requesting_session
     where requesting_session.id = v_requester_id;
  end if;

  return pg_catalog.jsonb_build_object('deleted', true);
end;
$$;

revoke all on function public.delete_veltrio_account() from public, anon;
grant execute on function public.delete_veltrio_account() to authenticated;
