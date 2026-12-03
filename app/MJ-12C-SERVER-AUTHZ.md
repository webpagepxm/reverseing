# MJ-12C — Server authorization bridge (development only)

Branch: `codex/mambo-mj12c-server-access`. The public static demo remains unchanged; do not merge or deploy to production.

## Components

1. `public.mj12c_check_permission(uuid,uuid,text)`: `SECURITY INVOKER` read-only boolean RPC. It invokes the existing `mj_internal.can_access` evaluator. Only authenticated can execute; no tenant tables are exposed by the wrapper.
2. `src/lib/authorization/check-access.ts`: server-only reusable decision function. Validates business, branch and permission identifiers, verifies user via Supabase Auth `getUser()`, and uses the user-scoped Supabase client (no secret key). Failed requests/unknown grants always deny.
3. `POST /reverseing/api/access/check/`: diagnostic endpoint; requires same-origin JSON, returns only `{ "allowed": boolean }` with no-store. Possible statuses 200/401/403/400/415/503. No mutation. A permission-check response is NOT a transferable token.

## Critical rule

**Each future handler that reads or writes operational data must itself call `checkBusinessAccess(businessId, branchId, requiredPermission)` and enforce `status === "allowed"` before the operation, then rely on tenant-scoped RLS and transactional constraints.** Never trust client navigation, input role codes, or a prior diagnostic check. No operational endpoints have been enabled by MJ-12C.

## Remaining acceptance gates

- **CI verificado** en run #1 (GitHub Actions, 2026-12-03): `npm ci`, `npm run typecheck`, `npm run build` y pruebas sintéticas de Auth completadas. `npm test` (Playwright) no se ejecutó en este workflow; permanece pendiente.
- Test the endpoint using a running Next.js server and authenticated browser cookie with two legitimate test users; test no session, invalid input, revoked membership, wrong tenant and cross-branch attempts.
- Confirm `public` is exposed in Data API settings and authenticated RPC works under PostgREST; never expose `mj_internal` schema.
- Confirm full grant/RLS audit, password-leak protection and Auth security configuration before pilot.
- Demo still uses fictitious localStorage data. No real business operations, invitations or customer data yet.
