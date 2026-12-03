-- MJ-12A: minimum read-only tenant isolation. No tenant writes.
-- The role matrices and permission overrides remain private until MJ-12B.
alter table public.user_profiles enable row level security;
alter table public.business_memberships enable row level security;
alter table public.businesses enable row level security;
alter table public.branches enable row level security;
alter table public.membership_branches enable row level security;
alter table public.role_permissions enable row level security;
alter table public.membership_permission_overrides enable row level security;

revoke all on public.user_profiles, public.business_memberships,
  public.businesses, public.branches, public.membership_branches,
  public.role_permissions, public.membership_permission_overrides
  from anon, authenticated;

grant select on public.user_profiles, public.business_memberships,
  public.businesses, public.branches, public.membership_branches
  to authenticated;

-- Authenticated users see only their own enabled profile.
create policy mj12a_own_active_profile_read on public.user_profiles
for select to authenticated
using (user_id = (select auth.uid()) and status = 'active');

-- No recursive membership -> business -> membership dependency.
create policy mj12a_own_active_membership_read on public.business_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  and status = 'active' and revoked_at is null
  and exists (
    select 1 from public.user_profiles p
    where p.user_id = (select auth.uid()) and p.status = 'active'
  )
);

create policy mj12a_active_business_read on public.businesses
for select to authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.business_memberships m
    where m.business_id = businesses.id
      and m.user_id = (select auth.uid())
      and m.status = 'active' and m.revoked_at is null
  )
);

create policy mj12a_assigned_membership_branch_read on public.membership_branches
for select to authenticated
using (
  exists (
    select 1 from public.business_memberships m
    where m.id = membership_branches.membership_id
      and m.business_id = membership_branches.business_id
      and m.user_id = (select auth.uid())
      and m.status = 'active' and m.revoked_at is null
  )
);

create policy mj12a_authorized_branch_read on public.branches
for select to authenticated
using (
  status = 'active'
  and exists (
    select 1 from public.businesses b
    where b.id = branches.business_id and b.status = 'active'
  )
  and exists (
    select 1 from public.business_memberships m
    where m.business_id = branches.business_id
      and m.user_id = (select auth.uid())
      and m.status = 'active' and m.revoked_at is null
      and (
        m.scope_all_branches = true
        or exists (
          select 1 from public.membership_branches mb
          where mb.membership_id = m.id
            and mb.business_id = branches.business_id
            and mb.branch_id = branches.id
        )
      )
  )
);
