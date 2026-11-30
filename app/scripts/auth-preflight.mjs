import { pathToFileURL } from "node:url";

/** MJ-11B: Read-only, fail-closed Supabase Auth configuration check. */
export async function checkAuthSettings({
  url,
  publishableKey,
  fetcher = fetch,
  expectedProjectRef = "vliwodrxkqurwpdwccuc",
} = {}) {
  if (!url || !publishableKey) {
    return { ok: false, code: "missing_env", message: "Faltan NEXT_PUBLIC_SUPABASE_URL y/o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY." };
  }
  let origin;
  try {
    const parsed = new URL(url);
    origin = parsed.origin;
    if (parsed.protocol !== "https:" || parsed.host !== `${expectedProjectRef}.supabase.co` || (parsed.pathname !== "/" && parsed.pathname !== "")) {
      return { ok: false, code: "wrong_project", message: "La URL no coincide con el proyecto autorizado mambo-jambo-dev." };
    }
  } catch {
    return { ok: false, code: "invalid_url", message: "La URL del proyecto no es válida." };
  }

  let response;
  try {
    response = await fetcher(`${origin}/auth/v1/settings`, {
      method: "GET",
      headers: { apikey: publishableKey },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return { ok: false, code: "unreachable", message: "No se pudo consultar Supabase Auth; no se valida su seguridad." };
  }
  if (!response.ok) {
    return { ok: false, code: "auth_error", message: `Supabase Auth devolvió HTTP ${response.status}; sin validación.` };
  }

  let settings;
  try { settings = await response.json(); }
  catch { return { ok: false, code: "invalid_response", message: "Supabase Auth no devolvió JSON válido." }; }

  if (settings?.disable_signup !== true) {
    return { ok: false, code: "signup_open", message: "El registro público no está confirmado como desactivado (disable_signup debe ser true)." };
  }
  if (settings?.external?.anonymous_users !== false) {
    return { ok: false, code: "anonymous_unconfirmed", message: "El acceso anónimo no está confirmado como desactivado." };
  }
  return { ok: true, code: "closed", message: "Registro público y acceso anónimo desactivados según Supabase Auth." };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkAuthSettings({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  // Intentionally never print the URL's query parameters, response payload or any API key.
  console.log(`MJ-11B Auth preflight: ${result.code} — ${result.message}`);
  if (!result.ok) process.exitCode = 1;
}
