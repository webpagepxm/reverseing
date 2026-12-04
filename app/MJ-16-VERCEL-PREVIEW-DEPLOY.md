# MJ-16 — Entorno de pruebas Next.js (Vercel)

Rama de despliegue **separada**: `codex/mambo-mj16-preview-deployment`.
Origen: repositorio `webpagepxm/reverseing`, aplicación Next.js en **`app/`**. No fusionar `main` ni cambiar GitHub Pages.

## 1. Conectar hosting (requiere conexión de la cuenta Vercel)
1. Crear un **proyecto Vercel nuevo** e importar `webpagepxm/reverseing`.
2. Elegir **Root Directory: `app`** (no raíz del repositorio). Framework: **Next.js**; instalar y compilar con `npm ci` / `npm run build`, Node **22**.
3. Mantener **Production Branch** en `main` si ya existe una política establecida; **NO** promover/desplegar el `main` de GitHub Pages como un reemplazo. Para este piloto, generar una **Preview Deployment desde la rama `codex/mambo-mj16-preview-deployment`** y usar exclusivamente su URL de vista previa. Desactivar despliegues automáticos de otras ramas si fuese necesario.
4. Activar **Deployment Protection** para Preview o acceso restringido a testers autorizados. No habilitar uso público ni conectar datos de clientes reales.

## 2. Variables de entorno (Preview, nunca commit)
- `NEXT_PUBLIC_SUPABASE_URL`: URL del proyecto **mambo-jambo-dev** (`https://vliwodrxkqurwpdwccuc.supabase.co`).
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable key de **ese** proyecto, tomada de Project Settings / API Keys en Supabase.
- No utilizar `service_role`, `sb_secret` ni `SUPABASE_SERVICE_ROLE_KEY` para esta aplicación. Solo claves publicables y sesión Auth.

Vercel debe **recompilar** el preview tras configurar las variables `NEXT_PUBLIC_*`, porque se insertan en el bundle del navegador.

## 3. Páginas esperadas
Dada la URL de vista previa `https://HOST-DE-PREVIEW.vercel.app` (solo ejemplo):
- `https://HOST-DE-PREVIEW.vercel.app/reverseing/auth/login/`
- `https://HOST-DE-PREVIEW.vercel.app/reverseing/auth/session/`
- `https://HOST-DE-PREVIEW.vercel.app/reverseing/auth/workspace/`
- `https://HOST-DE-PREVIEW.vercel.app/reverseing/auth/onboarding/`

La demo publicada en `https://webpagepxm.github.io/reverseing/` sigue siendo estática y **no es el login real**.

## 4. Supabase Auth
Para autenticación **email/contraseña** el flujo existente usa `signInWithPassword` y no necesita callback OAuth para ese login. Para futuros email links/OAuth configurar `Site URL` y `Redirect URLs` con **URLs reales conocidas**; no inventar el hostname antes de que Vercel lo asigne. Para SSR el proxy refresca las cookies y los server handlers ejecutan `auth.getUser()`.

## 5. Validación manual obligatoria después del deploy
1. Abrir la URL Preview en navegador incógnito: `/auth/workspace/` debe redirigir a login.
2. Abrir sesión **A**: solo `MJ15 QA Estudio A`, su propia sucursal.
3. Abrir sesión **B** en otro perfil/ventana aislada: solo `MJ15 QA Estudio B`, su propia sucursal.
4. Intentos GET/POST con ID de negocio contrario: 403 / no datos, sin escribir.
5. Crear cliente ficticio en negocio A y comprobar que no aparece en B. Repetir viceversa, verificar bitácora y limpiar las fichas sintéticas con mecanismo administrativo auditado.
6. No promocionar a producción hasta pasar pruebas reales, configuración de seguridad y plan de backups.

## 6. Bloqueos conocidos
- Este chat **no puede pulsar Deploy ni provisionar Vercel** sin conexión autorizada con la cuenta Vercel. El proyecto y la URL Preview no existen hasta que Vercel confirme la operación.
- La protección contra contraseñas filtradas está desactivada en Supabase Auth; hay advertencia por `btree_gist` en `public`.
- Falta revisión de permisos de escritura, rate limits, recuperación/backup y auditoría antes de usuarios finales.
- No registrar contraseñas de los dos usuarios de prueba en texto plano ni en archivos Git; conservarlas en un gestor de secretos. Para el `mj15-two-auth-e2e.mjs`, sus secretos se configuran en GitHub Actions si se ejecuta allí.

## Accesos
- [Proyecto Supabase Auth](https://supabase.com/dashboard/project/vliwodrxkqurwpdwccuc/auth/users)
- [Repo GitHub](https://github.com/webpagepxm/reverseing/tree/codex/mambo-mj16-preview-deployment)
