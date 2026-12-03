/**
 * MJ-12D: authorization contract for FUTURE server-backed operations.
 * Not used for the localStorage demo; its role selector is not a security boundary.
 * Do not add a permission key here without an approved server operation + RLS policy.
 */
export const MODULE_PERMISSIONS = Object.freeze({
  agenda: Object.freeze({ view: "agenda.view", create: "agenda.create", update: "agenda.update" }),
  clientes: Object.freeze({ view: "clients.view", manage: "clients.manage" }),
  ventas: Object.freeze({ view: "sales.view", create: "sales.create", void: "sales.void" }),
  caja: Object.freeze({ view: "cash.view", operate: "cash.operate", close: "cash.close" }),
});

/** Fail-closed: no implicit fallback to view or wildcard. */
export function permissionFor(module, operation) {
  if (typeof module !== "string" || typeof operation !== "string") return null;
  return Object.hasOwn(MODULE_PERMISSIONS, module) &&
    Object.hasOwn(MODULE_PERMISSIONS[module], operation)
    ? MODULE_PERMISSIONS[module][operation] : null;
}
