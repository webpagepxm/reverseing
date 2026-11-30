import test from "node:test";
import assert from "node:assert/strict";
import { checkLiveAuth } from "./auth-live-smoke.mjs";

const url = "https://vliwodrxkqurwpdwccuc.supabase.co";
const publishableKey = "sb_publishable_FAKE";
const email = "mj-test@example.invalid";
const password = "unit-test-password-only";
const opts = { url, publishableKey, email, password, checkSettings: async () => ({ ok: true }) };
const json = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test("never contacts Auth when preflight fails", async () => {
  const result = await checkLiveAuth({ ...opts, checkSettings: async () => ({ ok: false, code: "signup_open" }), fetcher: async () => { throw Error("never call network"); } });
  assert.deepEqual(result, { ok: false, stage: "preflight", code: "signup_open" });
});
test("never tries login without a dedicated test account", async () => {
  const result = await checkLiveAuth({ ...opts, email: undefined, fetcher: async () => { throw Error("never call network"); } });
  assert.equal(result.code, "missing_test_account");
});
test("valid login verifies identity, checks no tenant data, then signs out", async () => {
  const calls = [];
  const fetcher = async (target, options) => {
    const path = new URL(target).pathname;
    calls.push(path);
    if (path === "/auth/v1/token") {
      assert.equal(JSON.parse(options.body).email, email);
      return json({ access_token: "unit-test-token" });
    }
    if (path === "/auth/v1/user") {
      assert.equal(options.headers.authorization, "Bearer unit-test-token");
      return json({ id: "test-id", email });
    }
    if (path === "/rest/v1/businesses" || path === "/rest/v1/branches") return json({ code: "42501" }, 403);
    if (path === "/auth/v1/logout") return json({}, 204);
    throw Error(`Unexpected path: ${path}`);
  };
  const result = await checkLiveAuth({ ...opts, fetcher });
  assert.equal(result.code, "login_session_isolation_validated");
  assert.deepEqual(calls, ["/auth/v1/token", "/auth/v1/user", "/rest/v1/businesses", "/rest/v1/branches", "/auth/v1/logout"]);
});
test("a failed login must not be marked successful", async () => {
  const result = await checkLiveAuth({ ...opts, fetcher: async () => json({ error: "invalid_grant" }, 400) });
  assert.deepEqual(result, { ok: false, stage: "login", code: "login_failed" });
});
test("a successful identity cannot read another account's data", async () => {
  let signedOut = false;
  const fetcher = async (target) => {
    const path = new URL(target).pathname;
    if (path === "/auth/v1/token") return json({ access_token: "test-token" });
    if (path === "/auth/v1/user") return json({ id: "test-id", email });
    if (path === "/rest/v1/businesses") return json([{ id: "tenant-should-not-be-visible" }]);
    if (path === "/auth/v1/logout") { signedOut = true; return json({}, 204); }
    throw Error("unexpected call");
  };
  const result = await checkLiveAuth({ ...opts, fetcher });
  assert.equal(result.code, "tenant_data_exposed");
  assert.equal(result.ok, false);
  assert.equal(signedOut, true);
});
test("identity mismatch is rejected", async () => {
  let signedOut = false;
  const fetcher = async (target) => {
    const path = new URL(target).pathname;
    if (path === "/auth/v1/token") return json({ access_token: "test-token" });
    if (path === "/auth/v1/user") return json({ id: "test-id", email: "another@example.invalid" });
    if (path === "/auth/v1/logout") { signedOut = true; return json({}, 204); }
    throw Error("unexpected call");
  };
  const result = await checkLiveAuth({ ...opts, fetcher });
  assert.equal(result.code, "identity_mismatch");
  assert.equal(signedOut, true);
});

test("logout failure is a failed smoke test, not a success", async () => {
  const fetcher = async (target) => {
    const path = new URL(target).pathname;
    if (path === "/auth/v1/token") return json({ access_token: "test-token" });
    if (path === "/auth/v1/user") return json({ id: "test-id", email });
    if (path.startsWith("/rest/v1/")) return json([], 200);
    if (path === "/auth/v1/logout") return json({ message: "error" }, 503);
    throw Error("unexpected call");
  };
  const result = await checkLiveAuth({ ...opts, fetcher });
  assert.deepEqual(result, { ok: false, stage: "logout", code: "logout_failed" });
});
