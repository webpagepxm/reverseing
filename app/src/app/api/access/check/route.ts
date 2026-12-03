import { NextResponse, type NextRequest } from "next/server";
import { checkBusinessAccess } from "../../../../lib/authorization/check-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRIVATE_HEADERS = { "Cache-Control": "no-store" };

/**
 * Diagnostic-only endpoint: no business data returned and no mutation.
 * It does NOT authorize other endpoints; every operation must call the
 * server-only checkBusinessAccess gate independently before any work.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json({ allowed: false }, { status: 403, headers: PRIVATE_HEADERS });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ allowed: false }, { status: 415, headers: PRIVATE_HEADERS });
  }
  const raw = await request.text().catch(() => "");
  if (raw.length > 1000 || raw.length === 0) {
    return NextResponse.json({ allowed: false }, { status: 400, headers: PRIVATE_HEADERS });
  }
  let payload: unknown;
  try { payload = JSON.parse(raw); }
  catch { return NextResponse.json({ allowed: false }, { status: 400, headers: PRIVATE_HEADERS }); }
  if (typeof payload !== "object" || !payload || Array.isArray(payload)) {
    return NextResponse.json({ allowed: false }, { status: 400, headers: PRIVATE_HEADERS });
  }
  const { businessId, branchId, permissionKey } =
    payload as Record<string, unknown>;
  if (typeof businessId !== "string" || typeof branchId !== "string" ||
      typeof permissionKey !== "string") {
    return NextResponse.json({ allowed: false }, { status: 400, headers: PRIVATE_HEADERS });
  }
  const decision = await checkBusinessAccess(businessId, branchId, permissionKey);
  const status = decision.status === "allowed" ? 200
    : decision.status === "unauthenticated" ? 401
    : decision.status === "unavailable" ? 503 : 403;
  return NextResponse.json({ allowed: decision.allowed }, { status, headers: PRIVATE_HEADERS });
}

export async function GET() {
  return NextResponse.json({ allowed: false }, { status: 405, headers: PRIVATE_HEADERS });
}
