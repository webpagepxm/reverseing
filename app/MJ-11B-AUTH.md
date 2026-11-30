# MJ-11B — Integración de identidad (rama no desplegable)

## Qué existe
- `/reverseing/auth/login/`: email/contraseña mediante Supabase Auth; no hay registro público.
- `/reverseing/auth/session/`: verifica sesión en servidor con `auth.getUser()`; no abre datos de negocios.
- `/reverseing/auth/logout/`: cierre mediante POST con validación de origen.
- `/reverseing/auth/confirm/`: verificación de token de invitación o código PKCE emitido por Supabase.
- `/reverseing/auth/set-password/`: cambio de contraseña con sesión validada.
- `src/proxy.ts`: refresco de cookies y validación JWT en Next.js 16.

## Límites
Esta rama no se publica ni se mezcla en `codex/mambo-pages-preview`. El demo de Codex mantiene los datos ficticios en localStorage. No se envían invitaciones, no se crean usuarios ni membresías y no se habilita acceso real a negocios, Caja o Clientes. Las siete tablas de Supabase siguen cerradas por defecto. La aceptación de un token de Auth NO crea una membresía de negocio. MJ-12 deberá construir permisos y RLS por empresa/sucursal.

## Configuración pendiente
1. Antes de publicar nada, comprobar y restringir el registro de nuevas cuentas en Supabase Auth (la ausencia de formulario no equivale a bloquear la API de signup).\n2. Usar Node >=22 y hosting de servidor Next.js (GitHub Pages no sirve para SSR Auth).
3. Copiar `.env.example` a `.env.local`, rellenar únicamente la URL pública y clave publicable de **mambo-jambo-dev** desde Supabase Dashboard; no guardar claves secretas en Git.
4. Registrar la ruta `/reverseing/auth/confirm/` para el host local/de desarrollo en la configuración de redirecciones de Supabase Auth.
5. Ejecutar `npm ci`, `npm run typecheck`, `npm run build`, `npm test`.
6. Antes del piloto, crear envío de invitaciones autorizado por permisos, invitación transaccional por negocio, miembros activos, RLS, auditoría, pruebas de revocación, rate limiting y controles CSRF adicionales. Sin esto, NO usar datos reales.
