-- Run this once in Supabase SQL Editor if profile creation succeeds but the
-- app cannot load the account's habit data. It lets each authenticated device
-- session read only its own username-to-profile mapping for the RLS checks.
grant select (owner_user_id, session_user_id)
  on public.veltrio_profile_sessions to authenticated;

drop policy if exists "Users can view their own Veltrio session mapping"
  on public.veltrio_profile_sessions;
create policy "Users can view their own Veltrio session mapping"
  on public.veltrio_profile_sessions for select to authenticated
  using (session_user_id = (select auth.uid()));
