-- MJ-14; source-of-truth function definitions captured from applied SQL.
-- Pending invitation RLS is included at the end; safe from default-open roles.
CREATE OR REPLACE FUNCTION mj_internal.bootstrap_business(p_owner_user_id uuid, p_business_name text, p_branch_name text, p_time_zone text DEFAULT 'America/Mexico_City'::text, p_country text DEFAULT 'MX'::text, p_currency text DEFAULT 'MXN'::text)
 RETURNS TABLE(business_id uuid, branch_id uuid)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_business_id uuid; v_branch_id uuid;
begin
  if p_owner_user_id is null or not exists (
    select 1 from auth.users where id = p_owner_user_id and deleted_at is null
  ) then raise exception 'owner_auth_user_required'; end if;
  if char_length(btrim(coalesce(p_business_name,''))) not between 2 and 160
    or char_length(btrim(coalesce(p_branch_name,''))) not between 2 and 160
    or char_length(btrim(coalesce(p_time_zone,''))) not between 1 and 100
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone)
    or p_country !~ '^[A-Z]{2}$'
    or p_currency !~ '^[A-Z]{3}$'
  then raise exception 'invalid_bootstrap_fields'; end if;
  if exists (select 1 from public.user_profiles
      where user_id = p_owner_user_id and status <> 'active')
  then raise exception 'owner_profile_disabled'; end if;

  insert into public.user_profiles (user_id,status)
    values (p_owner_user_id,'active') on conflict (user_id) do nothing;
  insert into public.businesses (name,country,default_currency,status)
    values (btrim(p_business_name),p_country,p_currency,'active')
    returning id into v_business_id;
  insert into public.branches (business_id,name,time_zone,currency,status)
    values (v_business_id,btrim(p_branch_name),p_time_zone,p_currency,'active')
    returning id into v_branch_id;
  insert into public.business_memberships
    (business_id,user_id,role_code,status,scope_all_branches)
    values (v_business_id,p_owner_user_id,'administrador','active',true);
  business_id := v_business_id;
  branch_id := v_branch_id;
  return next;
end
$function$

CREATE OR REPLACE FUNCTION mj_internal.invite_existing_user(p_business_id uuid, p_branch_id uuid, p_user_id uuid, p_role_code text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
  if (select auth.uid()) is null
    or not mj_internal.can_access(p_business_id,p_branch_id,'permissions.manage')
  then raise exception 'permission_denied' using errcode = '42501'; end if;
  if p_user_id is null or p_user_id = (select auth.uid())
    or p_role_code not in ('administrador','encargado','recepcion','cajero','profesional')
    or not exists (select 1 from auth.users where id = p_user_id and deleted_at is null)
    or not exists (select 1 from public.branches
      where id=p_branch_id and business_id=p_business_id and status='active')
  then raise exception 'invalid_invitation'; end if;
  if exists (select 1 from public.user_profiles
    where user_id=p_user_id and status='disabled')
  then raise exception 'user_disabled'; end if;

  insert into public.user_profiles (user_id,status)
    values (p_user_id,'active') on conflict(user_id) do nothing;
  -- Pending never confers tenant access. Acceptance requires invitee's Auth identity.
  insert into public.business_memberships
    (business_id,user_id,role_code,status,scope_all_branches)
    values (p_business_id,p_user_id,p_role_code,'pending',false)
    returning id into v_id;
  insert into public.membership_branches
    (membership_id,business_id,branch_id)
    values (v_id,p_business_id,p_branch_id);
  return v_id;
end $function$

CREATE OR REPLACE FUNCTION mj_internal.accept_invite(p_membership_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_membership public.business_memberships%rowtype;
begin
  if (select auth.uid()) is null then return false; end if;
  select * into v_membership
  from public.business_memberships
  where id=p_membership_id and user_id=(select auth.uid()) and status='pending'
    and revoked_at is null
  for update;
  if not found then return false; end if;
  if not exists (select 1 from public.user_profiles
      where user_id=v_membership.user_id and status='active')
    or not exists (select 1 from public.businesses
      where id=v_membership.business_id and status='active')
    or not exists (select 1 from public.membership_branches mb
      join public.branches br on br.id=mb.branch_id and br.business_id=mb.business_id
      where mb.membership_id=v_membership.id and br.status='active')
  then return false; end if;
  update public.business_memberships set status='active'
    where id=v_membership.id and status='pending';
  return found;
end $function$

CREATE OR REPLACE FUNCTION public.mj14_invite_user(p_business_id uuid, p_branch_id uuid, p_user_id uuid, p_role_code text)
 RETURNS uuid
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select mj_internal.invite_existing_user(p_business_id,p_branch_id,p_user_id,p_role_code);
$function$

CREATE OR REPLACE FUNCTION public.mj14_accept_invite(p_membership_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select mj_internal.accept_invite(p_membership_id); $function$

REVOKE ALL ON FUNCTION mj_internal.bootstrap_business(uuid,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION mj_internal.invite_existing_user(uuid,uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION mj_internal.accept_invite(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION mj_internal.invite_existing_user(uuid,uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION mj_internal.accept_invite(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.mj14_invite_user(uuid,uuid,uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.mj14_accept_invite(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mj14_invite_user(uuid,uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mj14_accept_invite(uuid) TO authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.businesses,public.branches,public.user_profiles,public.business_memberships,public.membership_branches FROM authenticated,anon;
CREATE POLICY mj14_own_pending_invitation_read ON public.business_memberships FOR SELECT TO authenticated USING (user_id=(select auth.uid()) AND status='pending' AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.user_id=(select auth.uid()) AND p.status='active'));
