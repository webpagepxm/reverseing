# MJ-12D — Backend operation authorization boundary (development)

Branch: `codex/mambo-mj12d-guarded-modules`. No production merge, deployment or customer data.

## Scope
- An explicit module/action permission contract maps **Agenda, Clientes, Ventas and Caja** to approved MJ-12B role keys. Unknown operations fail closed; there are no wildcard permissions.
- `GET /reverseing/api/operations/{agenda|clientes|ventas|caja}?businessId=<uuid>&branchId=<uuid>` verifies Supabase Auth and the target role permission via the existing server guard, then returns **501** (not implemented) because operational tables/API handlers do not exist.
- `POST` is also guarded, checks request origin, and returns **501** after passing Auth and authorization. **It never executes a transaction or persists any change.**
- Unauthenticated callers get 401; denied roles / tenant/sucursal access get 403; unavailable Auth/database gets 503; unknown operation gets 404.
- `module-permissions.test.mjs` validates the mapping and rejection of unsupported/prototype keys.
- CI typecheck/build and tests are required. Data remains in the disconnected localStorage DEMO, which is *not* authorized by role checks and must not be used for real operations.

## Security limitations and acceptance
- This is an access boundary and endpoint scaffold, **not** live integration of the four modules with database tables.
- Need server transactional implementations per module, table RLS, audit logs, prevention of duplicate writes and full REST tests using two legitimate distinct Auth identities. Only then consider returning data or 2xx for operational requests.
- The previous diagnostic endpoint remains diagnostic; it must never authorize a separate request.
- Do not use the demo's role selector as a security feature.
- Do not expose the internal `mj_internal` schema to Data API or introduce public service-role credentials.
- Password-leak protection remains a Supabase dashboard configuration issue.
