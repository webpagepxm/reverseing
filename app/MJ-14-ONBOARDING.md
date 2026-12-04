# MJ-14 — Alta segura de negocios e invitaciones (desarrollo)

Fecha: 2026-12-03. Supabase: `mambo-jambo-dev`. Rama: `codex/mambo-mj14-secure-onboarding`.

## Flujo implementado

1. **Primera alta por operador autorizado**. `mj_internal.bootstrap_business` crea de forma transaccional negocio activo, primera sucursal, perfil del propietario (usuario Auth existente) y membresía administrador activa. La función es `SECURITY INVOKER` y se revoca a roles `anon` y `authenticated`. **No** existe alta pública ni botón de autobootstrap.
2. **Invitación de un usuario Auth existente**. Administrador autenticado puede invitar únicamente dentro de un negocio/sucursal en los que tenga el permiso `permissions.manage`. `public.mj14_invite_user` delega en función privada que vuelve a verificar autorización, valida que la cuenta existe, crea membresía `pending` y asigna sucursal. No envía correo y no activa permisos inmediatamente.
3. **Aceptación por el invitado**. `public.mj14_accept_invite` comprueba `auth.uid()` frente al dueño de la invitación y las condiciones activas de perfil, negocio y sucursal. Solo entonces cambia `pending` a `active`.
4. **Interfaz separada** `/reverseing/auth/onboarding/`, tras `auth.getUser()`: muestra invitaciones pendientes del usuario y formulario limitado a administradores para registrar invitaciones con UUID Auth existente. Las rutas REST requieren JSON, mismo Origin, cookie Auth y revalidación en DB. La demo localStorage y `main` no se modifican.

## Bootstrap — solo SQL Editor del operador privilegiado

Usar exclusivamente un **UUID de Auth previamente verificado** y nombres elegidos para el negocio. Ejemplo ilustrativo (no ejecutar con identificadores ficticios):

```sql
select * from mj_internal.bootstrap_business(
  p_owner_user_id := '<UUID_DEL_PROPIETARIO>'::uuid,
  p_business_name := 'Negocio de prueba autorizado',
  p_branch_name := 'Sucursal principal',
  p_time_zone := 'America/Mexico_City',
  p_country := 'MX',
  p_currency := 'MXN'
);
```

No se ha realizado bootstrap permanente, creado cuentas Auth reales ni enviado invitaciones: falta decisión explícita sobre las identidades del piloto. La alta de operadores está deliberadamente fuera del cliente.

## Pruebas SQL ejecutadas y revertidas

- Bootstrap crea 1 negocio y 1 administrador activos dentro de `BEGIN/ROLLBACK`.
- Con una cuenta Auth existente como administrador y otra identidad Auth **sintética, solo transaccional**: invitación pendiente no otorga `agenda.view`.
- Tras simular aceptación por la identidad invitada, `agenda.view` pasa a true; `permissions.manage` sigue false; consulta de empresa B ajena false.
- El administrador no puede aceptar la invitación a nombre del invitado.
- La identidad invitada puede ver su propia invitación pendiente, pero no ver aún datos de negocio.
- Ninguna identidad sintética ni negocio de prueba se conserva después de rollback.
- **No equivale a dos usuarios autenticados con cookies y sesiones reales.** E2E positivo aún pendiente hasta disponer de dos cuentas Auth legítimas.

## Pendientes de seguridad y producto

- Alta real y consensuada del primer negocio por operador; nunca asignar administrador a una cuenta no verificada.
- Invitaciones vía email: aún no implementadas, requieren servicio seguro y autorización; el formulario actual utiliza UUID Auth.
- Rate limits, auditoría de invitaciones, revocación de membresías, protección frente a doble invitación, UX de estado, recuperación, anti-CSRF robusto y onboarding de varias sucursales.
- La advertencia de protección de contraseñas filtradas desactivada sigue pendiente en Supabase.
- Antes de piloto, completar pruebas REST con dos cuentas verificadas separadas y sesiones, revisar cambios, y definir recuperación/restauración.
- No fusionar con `main` ni desplegar hasta cumplir las pruebas de aceptación.
