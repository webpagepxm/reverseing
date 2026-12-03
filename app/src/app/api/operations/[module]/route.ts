import { NextResponse, type NextRequest } from "next/server";
import { checkBusinessAccess } from "../../../../lib/authorization/check-access";
import { permissionFor } from "../../../../lib/authorization/module-permissions.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const HEADERS = { "Cache-Control": "no-store" };

type RouteContext = { params: Promise<{ module: string }> };
function response(status: number, reason: string) {
  return NextResponse.json({ available: false, reason }, { status, headers: HEADERS });
}

/**
 * MJ-12D guarded integration boundary.
 * Important: this does NOT serve records or perform writes.
 * Operational tables and transaction handlers have not been built.
 * Always re-check the session and permission on every future operation.
 */
async function respond(request: NextRequest, context: RouteContext, operation: "view" | "create") {
  const { module } = await context.params;
  const key = permissionFor(module, operation);
  if (!key) return response(404, "unsupported_operation");
  if (operation !== "view") {
    const origin = request.headers.get("origin");
    if (!origin || origin !== new URL(request.url).origin) return response(403, "forbidden");
  }
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") || "";
  const branchId = url.searchParams.get("branchId") || "";
  const decision = await checkBusinessAccess(businessId, branchId, key);
  if (decision.status === "unauthenticated") return response(401, "login_required");
  if (decision.status === "unavailable") return response(503, "authorization_unavailable");
  if (decision.status !== "allowed") return response(403, "forbidden");
  return response(501, "operational_backend_not_enabled");
}

export async function GET(request: NextRequest, context: RouteContext) {
  return respond(request, context, "view");
}
export async function POST(request: NextRequest, context: RouteContext) {
  return respond(request, context, "create");
}
