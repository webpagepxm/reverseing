import { pathToFileURL } from "node:url";
import { checkAuthSettings } from "./auth-preflight.mjs";

/**
 * A guarded real Auth smoke test. It never signs up, sends invitations,
 * changes Auth settings, inserts business records, or prints credentials.
 * Requires a pre-created dedicated test account and a protected environment.
 */
export async function checkLiveAuth({
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  email = process.env.MJ_AUTH_TEST_EMAIL,
  password = process.env.MJ_AUTH_TEST_PASSWORD,
  fetcher = fetch,
  checkSettings = checkAuthSettings,
} = {}) {
  // Validate host/configuration BEFORE sending any login credentials.
  const settings = await checkSettings({ url, publishableKey, fetcher });
  if (!settings.ok) return { ok: false, stage: "preflight", code: settings.code };
  if (!email || !password) return { ok: false, stage: "setup", code: "missing_test_account" };

  const origin = new URL(url).origin;
  const headers = { apikey: publishableKey, "content-type": "application/json" };
  let token;
  try {
    const login = await fetcher(`${origin}/auth/v1/token?grant_type=password`, {
      method: "POST", headers,
      body: JSON.stringify({ email: email.trim(), password }),
      signal: AbortSignal.timeout(15000),
    });
    if (!login.ok) return { ok: false, stage: "login", code: "login_failed" };
    let result;
    try { result = await login.json(); } catch { return { ok: false, stage: "login", code: "invalid_login_response" }; }
    token = result?.access_token;
    if (typeof token !== "string" || !token.length) return { ok: false, stage: "login", code: "no_access_token" };

    const userResp = await fetcher(`${origin}/auth/v1/user`, {
      method: "GET",
      headers: { apikey: publishableKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!userResp.ok) return { ok: false, stage: "session", code: "identity_unverified" };
    let identity;
    try { identity = await userResp.json(); } catch { return { ok: false, stage: "session", code: "invalid_identity_response" }; }
    if (!identity?.id || identity?.email?.toLowerCase() !== email.trim().toLowerCase()) {
      return { ok: false, stage: "session", code: "identity_mismatch" };
    }

    // The seven app tables are still closed in MJ-11. Ensure this
    // newly signed-in identity cannot read tenant records.
    for (const table of ["businesses", "branches"]) {
      const check = await fetcher(`${origin}/rest/v1/${table}?select=id&limit=1`, {
        method: "GET",
        headers: { apikey: publishableKey, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15000),
      });
      if (check.ok) {
        let rows;
        try { rows = await check.json(); }
        catch { return { ok: false, stage: "isolation", code: "invalid_data_response" }; }
        if (!Array.isArray(rows) || rows.length !== 0) {
          return { ok: false, stage: "isolation", code: "tenant_data_exposed" };
        }
      } else if (![401, 403].includes(check.status)) {
        return { ok: false, stage: "isolation", code: "unexpected_data_status" };
      }
    }
    return { ok: true, stage: "complete", code: "login_session_isolation_validated" };
  } catch {
    return { ok: false, stage: token ? "session" : "login", code: "network_or_timeout" };
  } finally {
    if (token) {
      try {
        const logout = await fetcher(`${origin}/auth/v1/logout`, {
          method: "POST",
          headers: { apikey: publishableKey, authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(10000),
        });
        if (!logout.ok) return { ok: false, stage: "logout", code: "logout_failed" };
      } catch {
        return { ok: false, stage: "logout", code: "logout_unreachable" };
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkLiveAuth();
  console.log(`MJ-11B live Auth smoke: ${result.stage} / ${result.code}`);
  if (!result.ok) process.exitCode = 1;
}
