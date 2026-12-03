-- MJ-12B: restrictive role matrix and private, read-only permission guard.
-- Saved from verified mambo-jambo-dev configuration. No tenant write grants.
INSERT INTO public.role_permissions(role_code,permission_key,allowed) VALUES
('administrador', 'agenda.create', true),
('administrador', 'agenda.update', true),
('administrador', 'agenda.view', true),
('administrador', 'cash.close', true),
('administrador', 'cash.operate', true),
('administrador', 'cash.view', true),
('administrador', 'clients.manage', true),
('administrador', 'clients.view', true),
('administrador', 'inventory.manage', true),
('administrador', 'inventory.view', true),
('administrador', 'permissions.manage', true),
('administrador', 'reports.view', true),
('administrador', 'sales.create', true),
('administrador', 'sales.view', true),
('administrador', 'sales.void', true),
('administrador', 'settings.manage', true),
('administrador', 'team.manage', true),
('administrador', 'team.view', true),
('cajero', 'agenda.view', true),
('cajero', 'cash.close', true),
('cajero', 'cash.operate', true),
('cajero', 'cash.view', true),
('cajero', 'clients.view', true),
('cajero', 'sales.create', true),
('cajero', 'sales.view', true),
('encargado', 'agenda.create', true),
('encargado', 'agenda.update', true),
('encargado', 'agenda.view', true),
('encargado', 'cash.close', true),
('encargado', 'cash.operate', true),
('encargado', 'cash.view', true),
('encargado', 'clients.manage', true),
('encargado', 'clients.view', true),
('encargado', 'inventory.manage', true),
('encargado', 'inventory.view', true),
('encargado', 'reports.view', true),
('encargado', 'sales.create', true),
('encargado', 'sales.view', true),
('encargado', 'sales.void', true),
('encargado', 'team.view', true),
('profesional', 'agenda.view', true),
('profesional', 'clients.view', true),
('recepcion', 'agenda.create', true),
('recepcion', 'agenda.update', true),
('recepcion', 'agenda.view', true),
('recepcion', 'cash.view', true),
('recepcion', 'clients.manage', true),
('recepcion', 'clients.view', true),
('recepcion', 'sales.create', true),
('recepcion', 'sales.view', true)
ON CONFLICT (role_code,permission_key) DO UPDATE SET allowed=excluded.allowed;

CREATE SCHEMA IF NOT EXISTS mj_internal;
REVOKE ALL ON SCHEMA mj_internal FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA mj_internal TO authenticated;

CREATE OR REPLACE FUNCTION mj_internal.can_access(p_business_id uuid, p_branch_id uuid, p_permission_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(
    p_business_id is not null
    and p_branch_id is not null
    and p_permission_key is not null
    and (select auth.uid()) is not null
    and exists (
      select 1
      from public.business_memberships m
      join public.user_profiles up on up.user_id=m.user_id and up.status='active'
      join public.businesses b on b.id=m.business_id and b.status='active'
      join public.branches br on br.id=p_branch_id
        and br.business_id=m.business_id and br.status='active'
      join public.role_permissions rp on rp.role_code=m.role_code
        and rp.permission_key=p_permission_key and rp.allowed=true
      where m.user_id=(select auth.uid())
        and m.business_id=p_business_id
        and m.status='active' and m.revoked_at is null
        and (
          m.scope_all_branches
          or exists (
            select 1 from public.membership_branches mb
            where mb.membership_id=m.id and mb.business_id=m.business_id
              and mb.branch_id=p_branch_id
          )
        )
        -- Overrides only DENY baseline rights. A true override cannot elevate roles.
        and not exists (
          select 1 from public.membership_permission_overrides o
          where o.membership_id=m.id
            and o.business_id=m.business_id
            and (o.branch_id is null or o.branch_id=p_branch_id)
            and o.permission_key=p_permission_key
            and o.allowed=false
        )
    ), false
  );
$function$
;
REVOKE ALL ON FUNCTION mj_internal.can_access(uuid,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION mj_internal.can_access(uuid,uuid,text) TO authenticated;
