# MJ-15 — Pruebas de aislamiento de dos negocios y dos identidades

Proyecto: Supabase `mambo-jambo-dev` — `vliwodrxkqurwpdwccuc`. Rama: `codex/mambo-mj15-two-tenant-e2e`.

## Lo que se ejecutó y sí está verificado
- Inspección del entorno: **1 usuario Auth**, **0 negocios**, **0 perfiles**, **0 membresías** permanentes.
- Simulación PostgreSQL con una cuenta Auth existente y una segunda identidad Auth **sintética en transacción**, dos empresas sintéticas, dos sucursales y dos clientes creados bajo `SET LOCAL ROLE authenticated` y `request.jwt.claim.sub`.
- Cuenta A: 1 cliente propio visible; 0 negocios de B visibles.
- Cuenta B: 1 cliente propio visible; 0 clientes de A visibles.
- Cuenta A: INSERT directo de cliente en empresa B rechazado por RLS.
- Registro de auditoría: 2 INSERT en la transacción.
- `ROLLBACK` garantiza que no quedaron cuentas sintéticas, empresas, clientes ni eventos de auditoría.
- Las pruebas SQL anteriores del flujo de invitación comprobaron invitación pendiente sin acceso, aceptación por la identidad correspondiente, y rechazo de administradores falsos.
- Esto **NO** es el flujo completo E2E de dos usuarios en navegador, puesto que no hay dos usuarios Auth permanentes ni dos negocios de QA aprovisionados.

## Ejecutable E2E auténtico preparado
- `app/scripts/mj15-two-auth-e2e.mjs`: inicia sesión con **dos credenciales reales distintas** mediante Supabase Auth, verifica `getUser()` y que no sean la misma identidad.
- Para cada usuario verifica acceso positivo a su negocio y sucursal, denegación del negocio y sucursal ajenos, filas de clientes y citas de otro negocio invisibles y `mj12c_check_permission` false en negocio ajeno. También comprueba que `agenda.view` sea true en propio negocio. No escribe datos.
- Si falta una variable, falla con `MJ15_E2E_NOT_RUN` y código 2: **no puede reportar falsos positivos**.
- GitHub Actions `mambo-mj15-two-session.yml`: en cada push compila, comprueba TypeScript y valida sintaxis de script. El job de **dos sesiones reales** solo se ejecuta en `workflow_dispatch` cuando se preparan los fixtures. Si faltan secretos, falla y explica nombres requeridos; no obtiene passwords por web ni los guarda en GitHub.
- Para ejecutar en GitHub Actions, el operador debe aprovisionar dos identidades Auth verificadas y dos negocios QA autorizados con respectivas sucursales y perfiles administradores (usando `mj_internal.bootstrap_business` en SQL Editor con cada UUID real). Configurar secretos:
`MJ15_SUPABASE_URL`, `MJ15_PUBLISHABLE_KEY`, `MJ15_USER_A_EMAIL`, `MJ15_USER_A_PASSWORD`, `MJ15_USER_B_EMAIL`, `MJ15_USER_B_PASSWORD`, `MJ15_BUSINESS_A_ID`, `MJ15_BRANCH_A_ID`, `MJ15_BUSINESS_B_ID`, `MJ15_BRANCH_B_ID`.
- No usar un proyecto ajeno ni una cuenta real de un cliente como fixture sin su consentimiento. No crear las cuentas mediante INSERT directo en `auth.users` para un test de login: eso no genera cuentas funcionales ni contraseñas válidas.

## Revisiones de seguridad pendientes para el piloto
- Habilitar protección contra contraseñas filtradas en Auth.
- Security Advisor: `btree_gist` está instalado en schema `public`, requiere revisión de su relocalización.
- Configurar recuperación/backup verificado, duración de sesión, invitaciones por email legítimas, revocación y rate limiting, protección CSRF y retención de datos.
- Ejecutar pruebas REST reales con dos usuarios + roles y sucursales; el script disponible prueba Supabase Auth/PostgREST, no el navegador Next.js.
- No desplegar ni fusionar `main` todavía.

## Separación de estados
**Código E2E preparado** no significa **E2E real ejecutado**. Solo los checks SQL transaccionales están verificados hasta contar con dos cuentas y dos empresas QA persistentes.
