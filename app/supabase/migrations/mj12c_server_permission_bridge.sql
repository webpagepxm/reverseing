-- MJ-12C: expose only a boolean permission check, never tenant data or mutations.
-- This SECURITY INVOKER wrapper delegates to the existing private policy engine.
create function public.mj12c_check_permission(
  p_business_id uuid,
  p_branch_id uuid,
  p_permission_key text
)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) is not null
    and mj_internal.can_access(p_business_id, p_branch_id, p_permission_key),
    false
  );
$$;
revoke all on function public.mj12c_check_permission(uuid, uuid, text) from public, anon;
grant execute on function public.mj12c_check_permission(uuid, uuid, text) to authenticated;
