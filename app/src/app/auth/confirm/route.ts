import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";

/** Only verifies an Auth-issued invite / PKCE code; never grants a business membership. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const target = (path: string) => new URL(`/reverseing/auth/${path}/`, url.origin);
  if (!isSupabaseConfigured()) return NextResponse.redirect(target("login"), 303);
  const supabase = await createServerSupabaseClient();
  const code = url.searchParams.get("code");
  const hash = url.searchParams.get("token_hash");
  let error: unknown = new Error("Falta código de invitación.");
  if (hash && url.searchParams.get("type") === "invite") {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: hash, type: "invite" }));
  } else if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  }
  return NextResponse.redirect(error ? target("login") : target("set-password"), 303);
}
