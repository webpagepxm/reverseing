# MJ-13B — Workspace real separado de la demo

Fecha: 2026-12-03. Proyecto Supabase: `mambo-jambo-dev`. Rama aislada: `codex/mambo-mj13b-live-workspace`.

## Implementado
- `/reverseing/auth/workspace/`: página server-rendered que exige `auth.getUser()`. Los negocios y sucursales se obtienen desde el Supabase client del usuario sujeto a RLS. Si no tiene membresía activa, no muestra controles de datos.
- `src/components/live-workspace.tsx`: UI separada de la demo para listar, crear y editar clientes y citas. La selección de businessId y branchId está vinculada a las sucursales que Supabase devuelve. La API vuelve a validar el alcance, independientemente de esta UI.
- Acceso desde `/reverseing/auth/session/`.
- Formularios consumen `GET/POST/PATCH /reverseing/api/persist/clientes/` y `.../agenda/`. Errores y conflictos de agenda se muestran; un rol con permisos parciales puede acceder a su módulo permitido.
- La demostración `/b/estudio-mambo/s/roma-norte/` permanece en localStorage. **No existe una migración automática de datos de demo**.
- `mj_internal.record_audit`: registro privado de metadata (usuario, operación, tabla, ID y tenant), activado en INSERT/UPDATE/DELETE de ambas tablas. No conserva el contenido del cliente. Triggers actualizan `updated_at`.
- Usuarios finales no pueden leer auditoría ni hacer DELETE directo en clientes/citas.

## Pruebas comprobadas
- Simulación SQL con la cuenta Auth existente y fixtures temporales: INSERT y UPDATE de cliente como rol authenticated autorizados generan 1 evento de auditoría cada uno.
- Transacción ROLLBACK. Confirmado: 0 negocios, 0 sucursales, 0 clientes, 0 citas, 0 eventos auditados persistentes.
- Test de aislamiento entre tenant y solape de citas MJ-13 anterior exitoso.
- Compilación GitHub CI y navegador sin sesión: verificar resultado de workflow MJ-13B en GitHub Actions (sin afirmar completitud antes del resultado).

## Bloqueos y próximas tareas
1. **No existen negocios, sucursales ni membresías operativas todavía.** Hay una sola cuenta Auth; sin membresía, la pantalla correctamente no ofrece acceso. Requiere onboarding seguro antes de probar la interfaz con dos usuarios legítimos y sesiones de navegador.
2. La UI permite operar desde el servidor en desarrollo, pero la aplicación no está desplegada para uso real.
3. Las fechas `datetime-local` se interpretan en la zona horaria del navegador, no en el timezone de la sucursal. Debe corregirse antes de multi-zona.
4. El profesional y el servicio son texto, aún sin catálogos y disponibilidad/turnos reales. Prevención de solape se basa en nombre de profesional y sucursal; falta modelo de staff UUID.
5. No hay idempotencia en POST, limitación de peticiones, paginación beyond 100, ni plan de backups/restauración probado. La auditoría permite atribución, **no** restaurar versiones previas del contenido.
6. Security Advisor reporta protección contra contraseñas filtradas desactivada y extensión btree_gist en public. No tratar como listo para producción.
7. Falta ejecutar E2E positivo y negativo con dos cuentas Auth reales, diferentes negocios/sucursales, tras aprovisionamiento seguro.
8. La demo antigua usa roles visuales no autorizados; no reutilizar esas reglas como control de seguridad.

## Política de lanzamiento
Nada de merge a `main`, ninguna copia de la demo al sistema real, ninguna entrega a usuarios finales hasta superar pruebas autenticadas y revisión de seguridad.
