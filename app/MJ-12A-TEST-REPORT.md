# MJ-12A.2 — Reporte de pruebas de aislamiento (2026-12-03)

Proyecto: `mambo-jambo-dev` (`vliwodrxkqurwpdwccuc`). Se ejecutaron consultas con `mcp Supabase execute_sql`, impersonación de rol PostgreSQL `authenticated` y `request.jwt.claim.sub` en transacciones `BEGIN ... ROLLBACK`. **No se crearon cuentas Auth** y los datos de prueba fueron transaccionales.

## Resultados observados

| Escenario | Esperado | Observado | Estado |
|---|---|---|---|
| Usuario con membresía activa en negocio A | Ve perfil, membresía, negocio y sucursal A | 1/1/1/1 | PASS |
| Acceso por identificador a negocio B sin membresía | 0 registros | 0 | PASS |
| Membresía activa con una sucursal asignada y otra no asignada | 1 y 0 sucursales | 1 y 0 | PASS |
| UUID autenticado sin membresía | Ningún perfil, negocio, sucursal o membresía | 0 en todas | PASS |
| Membresía revocada | 0 registros del negocio y membresía | 0 y 0 | PASS |
| Privilegios de escritura de `authenticated` | Sin INSERT/UPDATE/DELETE en las siete tablas | Todos false | PASS (verificación de privilegios, no intento DML) |
| Privilegio SELECT de `anon` | Sin SELECT en las siete tablas | Todos false | PASS (verificación de privilegios) |

## Límites

- En Auth solo había **1 cuenta**. La prueba utiliza esa cuenta como identidad autorizada y negocios transaccionales sintéticos; no equivale a dos personas distintas iniciando sesión desde navegador.
- Los claims se simularon en SQL, no mediante dos sesiones reales de Supabase REST API. Hay que probar con dos cuentas Auth autorizadas y rutas reales antes de un piloto.
- No se probaron todavía concurrencia, revocación de sesión ya emitida, ni todas las combinaciones de estados.
- La primera ejecución de la prueba positiva devolvió ceros por error en el montaje: la identidad se buscaba después de cambiar al rol con RLS. Se corrigió configurando el claim antes de `SET LOCAL ROLE authenticated`. La prueba corregida devolvió 1/1/1/1 y 0 en negocio ajeno.
- Los controles de `role_permissions` y `membership_permission_overrides` siguen cerrados sin política de lectura (MJ-12B).
- No se hizo deploy ni merge.

## Próxima aceptación

Realizar un smoke test REST autenticado con dos cuentas de prueba distintas y dos empresas, comprobar GET cruzados, revocación y prohibiciones INSERT/UPDATE/DELETE, y verificar de nuevo que no quedan fixtures antes de abrir datos reales.
