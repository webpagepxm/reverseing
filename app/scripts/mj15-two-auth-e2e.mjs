/**
 * MJ-15: two actual Supabase Auth sessions, tenant-isolation READ-ONLY.
 * Usage: configure MJ15_* environment variables in a private CI job.
 * Never prints credentials, session tokens, email addresses or customer data.
 * Does not create accounts, memberships, businesses or client records.
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const names = [
  "MJ15_SUPABASE_URL", "MJ15_PUBLISHABLE_KEY",
  "MJ15_USER_A_EMAIL", "MJ15_USER_A_PASSWORD",
  "MJ15_USER_B_EMAIL", "MJ15_USER_B_PASSWORD",
  "MJ15_BUSINESS_A_ID", "MJ15_BRANCH_A_ID",
  "MJ15_BUSINESS_B_ID", "MJ15_BRANCH_B_ID",
];
const missing = names.filter(name => !process.env[name]);
if (missing.length) {
  console.error("MJ15_E2E_NOT_RUN: missing configured CI variables: " + missing.join(", "));
  process.exit(2);
}
const env = process.env;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
for (const key of ["MJ15_BUSINESS_A_ID","MJ15_BRANCH_A_ID","MJ15_BUSINESS_B_ID","MJ15_BRANCH_B_ID"]) {
  assert.match(env[key], uuid, "Invalid UUID for " + key);
}
assert.notEqual(env.MJ15_BUSINESS_A_ID, env.MJ15_BUSINESS_B_ID);
assert.notEqual(env.MJ15_USER_A_EMAIL, env.MJ15_USER_B_EMAIL);

function client() {
  return createClient(env.MJ15_SUPABASE_URL, env.MJ15_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}
async function authenticate(c, email, password) {
  const { error } = await c.auth.signInWithPassword({ email, password });
  assert.equal(error, null, "Login failed for configured fixture");
  const { data, error: identityError } = await c.auth.getUser();
  assert.equal(identityError, null, "Supabase Auth getUser failed");
  assert.ok(data.user?.id, "No Auth identity");
  return data.user.id;
}
async function queryRows(c, table, field, id) {
  const { data, error } = await c.from(table).select("id").eq(field, id).limit(10);
  assert.equal(error, null, "Read error for table " + table);
  return data ?? [];
}
async function verifyTenant(c, ownBusiness, ownBranch, foreignBusiness, foreignBranch, label) {
  const owned = await queryRows(c, "businesses", "id", ownBusiness);
  assert.equal(owned.length, 1, label + " cannot read own business");
  const ownedBranch = await queryRows(c, "branches", "id", ownBranch);
  assert.equal(ownedBranch.length, 1, label + " cannot read own branch");
  assert.equal((await queryRows(c, "businesses", "id", foreignBusiness)).length, 0, label + " sees foreign business");
  assert.equal((await queryRows(c, "branches", "id", foreignBranch)).length, 0, label + " sees foreign branch");
  assert.equal((await queryRows(c, "mj_customers", "business_id", foreignBusiness)).length, 0, label + " sees foreign customers");
  assert.equal((await queryRows(c, "mj_appointments", "business_id", foreignBusiness)).length, 0, label + " sees foreign appointments");
  const { data: foreignAccess, error: rpcError } = await c.rpc("mj12c_check_permission", {
    p_business_id: foreignBusiness, p_branch_id: foreignBranch, p_permission_key: "agenda.view",
  });
  assert.equal(rpcError, null, label + " permission RPC error");
  assert.equal(foreignAccess, false, label + " gained cross-tenant rights");
  const { data: ownAccess, error: ownError } = await c.rpc("mj12c_check_permission", {
    p_business_id: ownBusiness, p_branch_id: ownBranch, p_permission_key: "agenda.view",
  });
  assert.equal(ownError, null, label + " own RPC error");
  assert.equal(ownAccess, true, label + " lacks expected agenda.view right");
  console.log(label + ": positive own access and negative cross-tenant checks PASS");
}
const a=client(), b=client(), anon=client();
try {
  const [idA, idB]=await Promise.all([
    authenticate(a,env.MJ15_USER_A_EMAIL,env.MJ15_USER_A_PASSWORD),
    authenticate(b,env.MJ15_USER_B_EMAIL,env.MJ15_USER_B_PASSWORD),
  ]);
  assert.notEqual(idA,idB,"Both configured credentials resolve to same user ID");
  const anonRead = await anon.from("businesses").select("id").eq("id",env.MJ15_BUSINESS_A_ID);
  assert.ok(anonRead.error || (anonRead.data ?? []).length===0, "Anonymous business access");
  await verifyTenant(a,env.MJ15_BUSINESS_A_ID,env.MJ15_BRANCH_A_ID,env.MJ15_BUSINESS_B_ID,env.MJ15_BRANCH_B_ID,"User A");
  await verifyTenant(b,env.MJ15_BUSINESS_B_ID,env.MJ15_BRANCH_B_ID,env.MJ15_BUSINESS_A_ID,env.MJ15_BRANCH_A_ID,"User B");
  console.log("MJ15_TWO_AUTH_SESSIONS_PASS — read-only cross-tenant checks passed");
} catch(error) {
  console.error("MJ15_TWO_AUTH_SESSIONS_FAIL: " + (error instanceof Error ? error.message : "Unknown failure"));
  process.exitCode=1;
} finally {
  await Promise.all([a.auth.signOut(),b.auth.signOut()]);
}
