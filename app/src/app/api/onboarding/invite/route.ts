import { NextResponse, type NextRequest } from "next/server";
import { checkBusinessAccess } from "../../../../lib/authorization/check-access";
import { createServerSupabaseClient } from "../../../../lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ROLES = new Set(["administrador","encargado","recepcion","cajero","profesional"]);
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
  if (!raw || raw.length > 800) return fail(400, "invalid_payload");
  let payload: Record<string, unknown>;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return fail(400, "invalid_json");
    payload = data as Record<string, unknown>;
  } catch { return fail(400, "invalid_json"); }
  const { businessId, branchId, userId, roleCode } = payload;
  if (typeof businessId !== "string" || !UUID.test(businessId)
    || typeof branchId !== "string" || !UUID.test(branchId)
    || typeof userId !== "string" || !UUID.test(userId)
    || typeof roleCode !== "string" || !ROLES.has(roleCode))
    return fail(400, "invalid_fields");
  const decision = await checkBusinessAccess(businessId,branchId,"permissions.manage");
  if (!decision.allowed)
    return fail(decision.status==="unauthenticated"?401:decision.status==="unavailable"?503:403, "access_denied");
  try {
    const db = await createServerSupabaseClient();
    const { data, error } = await db.rpc("mj14_invite_user", {
      p_business_id: businessId,
      p_branch_id: branchId,
      p_user_id: userId,
      p_role_code: roleCode,
    });
    if (error || typeof data !== "string") return fail(400, "invitation_rejected");
    return NextResponse.json({ invitationId: data }, { status: 201, headers: HEADERS });
  } catch { return fail(503, "unavailable"); }
}
