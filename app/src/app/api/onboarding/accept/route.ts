import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "../../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../../lib/supabase/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const HEADERS = { "Cache-Control": "no-store" };
function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: HEADERS });
}
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fail(403, "origin_denied");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fail(415, "invalid_content_type");
  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > 512) return fail(400, "invalid_payload");
  let membershipId: unknown;
  try { membershipId = (JSON.parse(raw) as { membershipId?: unknown }).membershipId; }
  catch { return fail(400, "invalid_json"); }
  if (typeof membershipId !== "string" || !UUID.test(membershipId))
    return fail(400, "invalid_membership");
  if (!isSupabaseConfigured()) return fail(503, "unavailable");
  try {
    const db = await createServerSupabaseClient();
    const { data: { user }, error: identityError } = await db.auth.getUser();
    if (identityError || !user) return fail(401, "login_required");
    const { data, error } = await db.rpc("mj14_accept_invite", { p_membership_id: membershipId });
    if (error) return fail(403, "not_authorized");
    if (data !== true) return fail(403, "not_authorized");
    return NextResponse.json({ accepted: true }, { headers: HEADERS });
  } catch { return fail(503, "unavailable"); }
}
