# MJ-12B — Matriz de roles y verificación (2026-12-03)

Proyecto: `mambo-jambo-dev`. Rama: `codex/mambo-mj12b-role-permissions`.

## Entregado
- Matriz `public.role_permissions`: 50 concesiones explícitas distribuidas entre administrador (18), encargado (15), recepción (8), cajero (7), profesional (2).
- Función booleana `mj_internal.can_access(business_id,branch_id,permission_key)` en esquema privado. Obtiene `auth.uid()` del contexto Auth, valida perfil, membresía activa, negocio y sucursal activos, rol y asignación de sucursal.
- Excepciones `membership_permission_overrides` con `allowed=false` solo **restringen**. `allowed=true` nunca eleva un permiso ausente de la matriz.
- Función de lectura únicamente; no abre `role_permissions` ni `membership_permission_overrides` a clientes. `anon` sin USAGE ni EXECUTE; `authenticated` puede ejecutar la función dentro de SQL autorizado, pero no usarla como RPC REST porque el esquema es privado/no expuesto.
- Ningún GRANT de INSERT, UPDATE, DELETE para usuarios finales, ninguna membresía o negocio persistente, ningún cambio en demo pública.

## Tests SQL ejecutados con fixtures transaccionales y ROLLBACK
- Cajero `cash.operate` en negocio asignado -> **true**.
- Cajero `permissions.manage` -> **false**.
- Mismo cajero intenta operar en negocio distinto -> **false**.
- Parámetros nulos -> **false**.
- Administrador con override `permissions.manage=false` -> **false**; `agenda.view` sigue **true**.
- Membresía `revoked` de administrador -> **false**.
- Privilegios: `anon` sin USAGE/EXECUTE, `authenticated` con EXECUTE.
- Confirmado sin fixtures persistentes: negocios 0, membresías 0.

## Límites y riesgos
1. El chequeo SQL aún **NO está conectado a las rutas/operaciones reales de Next.js**. Sería falso decir que los botones o endpoints ya están protegidos por la matriz.
2. Las pruebas usan una cuenta Auth preexistente y roles/claims simulados dentro de transacciones; faltan dos sesiones de usuario distintas por la API.
3. `SECURITY DEFINER` se mantiene solo en esquema no expuesto; confirmar su superficie y permisos al ampliar el sistema y auditar cualquier nuevo caller.
4. Las reglas RLS de MJ-12A siguen siendo solo lectura; todo cambio operativo sigue bloqueado.
5. Security Advisor sigue advirtiendo que está desactivada la protección contra contraseñas filtradas. Las dos tablas internas `role_permissions` y `membership_permission_overrides` no tienen políticas RLS porque no se exponen a usuarios.
6. Antes de habilitar escritura real: rutas servidor con control de permisos comprobado, operaciones transaccionales, auditoría, pruebas negativas REST, revisión de autorizaciones por acción y cierre de vulnerabilidades.

## Próximo paso
MJ-12C: integrar comprobación de permisos en los handlers del backend con identidad verificada y contexto de negocio/sucursal, agregar pruebas de dos usuarios reales y una ruta de rechazo explícito. No fusionar en `main` ni desplegar como producción todavía.
