# MJ-13 — Persistencia real de Clientes y Agenda (desarrollo)

Rama: `codex/mambo-mj13-agenda-clientes`. Proyecto: `mambo-jambo-dev`.

## Entregado
- Tablas `public.mj_customers` y `public.mj_appointments` con business_id y branch_id, FK compuesta que impide asociar una cita con un cliente de otro tenant o sucursal.
- RLS para lectura y escrituras según `mj_internal.can_access` (matriz MJ-12B).
- No se concede DELETE; las citas se pueden cancelar con estado.
- Restricción de exclusión GiST sobre intervalo de tiempo, profesional y sucursal para citas con estado `booked`.
- Ruta Next.js `/reverseing/api/persist/clientes` y `/reverseing/api/persist/agenda`: GET limitado a 100, POST creación y PATCH actualización completa. Autenticación y autorización se verifican en servidor para cada operación; además las tablas aplican RLS.
- Se requiere `businessId` y `branchId` UUID legítimos; POST/PATCH exigen Origin mismo host y JSON. No se usan claves de servidor privilegiadas.
- La DEMO `localStorage` se conserva separada; todavía NO está conectada a estas rutas.

## Pruebas SQL (fixtures con BEGIN / ROLLBACK)
- Perfil administrador activo en negocio A ve 1 cliente y 1 cita de su negocio, y 0 clientes del negocio B.
- Restricción de exclusión rechaza segunda cita con el mismo profesional, sucursal y horario empalmado.
- Rol authenticated no posee DELETE sobre Clientes.
- No se guardaron fixtures.

## Límites antes del piloto
- La rama todavía no está integrada con formularios ni vistas de la demo.
- No se han ejecutado pruebas REST con dos usuarios Auth reales, errores y sesiones de navegador; la prueba SQL simula sesión con claims transaccionales.
- El modelo inicial guarda nombre del profesional y servicio como texto, sin relación aún con catálogos reales de equipo/servicios.
- Hay que incorporar auditoría, idempotencia en POST, validación telefónica robusta, control de horario de negocio y de zonas horarias, paginación, límites/rate limiting y manejo operacional de reintentos.
- En PATCH se exigen campos completos (actualización de registro íntegro), no cambios parciales.
- MJ-12B usa roles de negocio en servidor/SQL, no los roles de demostración. No copiar datos ficticios en Supabase automáticamente.
- Habilitar protección contra contraseñas filtradas y completar pruebas E2E antes de producción.
