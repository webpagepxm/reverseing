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
1. Antes de publicar nada, comprobar y restringir el registro de nuevas cuentas en Supabase Auth (la ausencia de formulario no equivale a bloquear la API de signup).
2. Usar Node >=22 y hosting de servidor Next.js (GitHub Pages no sirve para SSR Auth).
3. Copiar `.env.example` a `.env.local`, rellenar únicamente la URL pública y clave publicable de **mambo-jambo-dev** desde Supabase Dashboard; no guardar claves secretas en Git.
4. Registrar la ruta `/reverseing/auth/confirm/` para el host local/de desarrollo en la configuración de redirecciones de Supabase Auth.
5. Ejecutar `npm ci`, `npm run typecheck`, `npm run build`, `npm test`.
6. Antes del piloto, crear envío de invitaciones autorizado por permisos, invitación transaccional por negocio, miembros activos, RLS, auditoría, pruebas de revocación, rate limiting y controles CSRF adicionales. Sin esto, NO usar datos reales.

## MJ-11B preflight de Auth (sin crear usuarios)
El proyecto Supabase **mambo-jambo-dev** tiene URL pública y clave publicable disponibles; no están comprometidas en el repositorio. Hasta configurar el entorno de ejecución no hay login remoto probado.
En Supabase Dashboard → Authentication → Sign In / Providers, desactivar **Allow new users to sign up** y **Allow anonymous sign-ins**. Después configurar únicamente en un servidor de desarrollo seguro (Next.js, no GitHub Pages) las dos variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, con el host de `mambo-jambo-dev`, usando `.env.local` excluido por Git.

`node scripts/auth-preflight.mjs` consulta **solo GET /auth/v1/settings** con la clave publicable y falla si `disable_signup` no es `true` o `external.anonymous_users` no es `false`, si faltan variables o si se usa otro proyecto. No crea ni modifica usuarios y no imprime claves. Sus 8 pruebas `node --test scripts/auth-preflight.test.mjs` usan respuestas sintéticas sin acceso a Supabase.

Todavía NO se han comprobado las opciones reales de registro ni las redirecciones, porque la integración actual de Supabase no permite cambiar o leer la configuración del servicio Auth y no existe servidor de desarrollo desplegado. No enviar invitaciones ni abrir la app real hasta superar esta verificación y las pruebas de MJ-12.
