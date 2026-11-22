-- Run this once in Supabase SQL Editor to update an existing deployment's
-- profile creation function from a 12-character minimum to 6 characters.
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
