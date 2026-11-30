import test from "node:test";
import assert from "node:assert/strict";
import { checkAuthSettings } from "./auth-preflight.mjs";

const url = "https://vliwodrxkqurwpdwccuc.supabase.co";
const publishableKey = "sb_publishable_SYNTHETIC_NOT_A_REAL_KEY";
const fetcherFor = (settings, status = 200) => async (_url, options) => {
  assert.equal(options.headers.apikey, publishableKey);
  assert.match(_url, /\/auth\/v1\/settings$/);
  return { ok: status >= 200 && status < 300, status, json: async () => settings };
};

test("rejects missing credentials before network call", async () => {
  const x = await checkAuthSettings();
  assert.equal(x.code, "missing_env");
  assert.equal(x.ok, false);
});
test("rejects using an unrelated Supabase project", async () => {
  const x = await checkAuthSettings({ url: "https://another.supabase.co", publishableKey });
  assert.equal(x.code, "wrong_project");
});
test("rejects publicly enabled signup", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: fetcherFor({ disable_signup: false, external: { anonymous_users: false } }) });
  assert.equal(x.code, "signup_open");
});
test("rejects unknown anonymous sign-in configuration", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: fetcherFor({ disable_signup: true }) });
  assert.equal(x.code, "anonymous_unconfirmed");
});
test("rejects enabled anonymous sign-in", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: fetcherFor({ disable_signup: true, external: { anonymous_users: true } }) });
  assert.equal(x.code, "anonymous_unconfirmed");
});
test("rejects unreachable Auth endpoint", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: async () => { throw new Error("network"); } });
  assert.equal(x.code, "unreachable");
});
test("rejects invalid API response", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: fetcherFor({}, 401) });
  assert.equal(x.code, "auth_error");
});
test("approves a confirmed closed Auth configuration", async () => {
  const x = await checkAuthSettings({ url, publishableKey, fetcher: fetcherFor({ disable_signup: true, external: { anonymous_users: false } }) });
  assert.equal(x.ok, true);
  assert.equal(x.code, "closed");
});
