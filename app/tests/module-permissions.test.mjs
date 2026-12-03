import { test } from "node:test";
import assert from "node:assert/strict";
import { permissionFor, MODULE_PERMISSIONS } from "../src/lib/authorization/module-permissions.mjs";

test("read permissions map exactly to four target modules", () => {
  assert.deepEqual(Object.keys(MODULE_PERMISSIONS).sort(), ["agenda","caja","clientes","ventas"]);
  assert.equal(permissionFor("agenda","view"), "agenda.view");
  assert.equal(permissionFor("clientes","view"), "clients.view");
  assert.equal(permissionFor("ventas","view"), "sales.view");
  assert.equal(permissionFor("caja","view"), "cash.view");
});
test("mutating operations require explicit distinct grants", () => {
  assert.equal(permissionFor("caja","close"), "cash.close");
  assert.equal(permissionFor("ventas","void"), "sales.void");
  assert.equal(permissionFor("agenda","update"), "agenda.update");
  assert.equal(permissionFor("clientes","manage"), "clients.manage");
  assert.equal(permissionFor("ventas","close"), null);
  assert.equal(permissionFor("caja","manage"), null);
});
test("unknown modules and actions deny, including prototype names", () => {
  for (const name of ["__proto__","constructor","toString","informes","",null,{}]) {
    assert.equal(permissionFor(name,"view"), null);
  }
  for (const action of ["admin","*","__proto__","constructor","",null,{}]) {
    assert.equal(permissionFor("agenda",action), null);
  }
});
