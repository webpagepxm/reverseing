# MJ-12A — Diseño seguro de autorización multiempresa (NO aplicado)

Estado: propuesta para revisión. Rama aislada desde `codex/mambo-mj11b-auth`. No desplegar, fusionar ni habilitar datos reales aún.

## Evidencia observada en mambo-jambo-dev (2026-12-03)

- Siete tablas `public`: `businesses`, `branches`, `user_profiles`, `business_memberships`, `membership_branches`, `role_permissions`, `membership_permission_overrides`.
- Todas tienen RLS habilitada, sin ninguna política (consulta directa a `pg_class` / `pg_policy`).
- Las siete tablas sin datos según el inventario del proyecto.
- Prueba MJ-11B: login de cuenta de prueba, verificación de identidad y comprobación inicial de aislamiento en `businesses` y `branches`.
- La interfaz actual es demo con datos ficticios; un token Auth no equivale a membresía ni permiso de negocio.

## Reglas que MJ-12A debe garantizar

1. Denegar por defecto: `anon` no accede a datos de tenants; un usuario `authenticated` sin membresía **activa**, perfil habilitado y negocio activo tampoco.
2. Cada membresía vincula `auth.uid()` con exactamente un negocio. Ninguna entrada a otras empresas por IDs adivinados.
3. Acceso a sucursal únicamente si la membresía tiene `scope_all_branches=true` expresamente o una asignación válida en `membership_branches`.
4. La posibilidad de **leer** un recurso no habilita automáticamente **escribir**, asignar roles, cambiar estados ni elevar permisos.
5. No usar datos editables en `user_metadata` para autorización; no confiar solamente en roles presentes en el frontend.
6. Cambios de membresía, permisos, sucursales, revocación y altas administrativas solo por operaciones de servidor explícitamente autorizadas, transaccionales y auditables.
7. No incorporar funciones `SECURITY DEFINER` al esquema expuesto `public`. Si se necesitan para evitar recursión de RLS, diseñarlas en esquema privado, fijar `search_path`, retirar ejecución pública y probarlas por rol.
8. No crear políticas recursivas: `businesses` y `business_memberships` no deben depender mutuamente mediante consultas RLS que se llamen de vuelta.
9. En `UPDATE`, comprobar tanto `USING` como `WITH CHECK`, y considerar las políticas SELECT requeridas.

## Orden de implementación (pendiente)

- [ ] Inspeccionar `GRANT` actuales, constraints/índices y estado de Auth/signup; verificar la superficie de Data API.
- [ ] Preparar matriz de operaciones por tabla (SELECT/INSERT/UPDATE/DELETE) y rol.
- [ ] Diseñar mecanismo no recursivo para consultar membresía activa y alcance de sucursal.
- [ ] Introducir políticas mínimas de solo lectura y dejar escritura denegada para usuarios ordinarios.
- [ ] Probar con usuarios de DOS negocios y sucursales distintas, un usuario sin membresía, una membresía revocada y un usuario anónimo.
- [ ] Probar IDOR, escalamiento de rol, cambio de sucursal, revocación y sesión vigente; validar que filtros del cliente no sustituyan RLS.
- [ ] Ejecutar asesores de seguridad, verificar resultados SQL, guardar migración revisada y solo entonces considerar integración.
- [ ] En MJ-12B habilitar una matriz de permisos comprobada y workflows administrativos controlados.

## Advertencias existentes

Supabase Security Advisor señala `auth_leaked_password_protection`: protección contra contraseñas comprometidas desactivada. Verificar configuración antes de un piloto real.

**No ejecutar migración ni asignar permisos a usuarios hasta aprobar el modelo y sus pruebas negativas.**
