import { NextResponse, type NextRequest } from "next/server";
import { checkBusinessAccess } from "../../../../lib/authorization/check-access";
import { createServerSupabaseClient } from "../../../../lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ module: string }> };
type Input = Record<string, unknown>;
const JSON_HEADERS = { "Cache-Control": "no-store" };
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const modules = {
  clientes: { table: "mj_customers", view: "clients.view", create: "clients.manage", update: "clients.manage" },
  agenda: { table: "mj_appointments", view: "agenda.view", create: "agenda.create", update: "agenda.update" },
} as const;
function respond(status: number, code: string) {
  return NextResponse.json({ error: code }, { status, headers: JSON_HEADERS });
}
function id(v: unknown): v is string { return typeof v === "string" && UUID.test(v); }
function string(v: unknown, max: number): v is string {
  return typeof v === "string" && v.trim().length > 0 && v.length <= max;
}
function optional(v: unknown, max: number): boolean {
  return v === undefined || v === null || (typeof v === "string" && v.length <= max);
}
function isDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v)) && /(?:Z|[+-]\d\d:\d\d)$/.test(v);
}
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}
async function body(request: NextRequest): Promise<Input | null> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  const text = await request.text().catch(() => "");
  if (!text || text.length > 8000) return null;
  try {
    const object: unknown = JSON.parse(text);
    return object && typeof object === "object" && !Array.isArray(object) ? object as Input : null;
  } catch { return null; }
}
function validFields(module: "agenda" | "clientes", x: Input) {
  if (module === "clientes") {
    return string(x.full_name,160) && string(x.phone,32) && x.phone.trim().length >= 5
      && optional(x.email,254) && optional(x.notes,2000) && (x.archived === undefined || typeof x.archived === "boolean");
  }
  return id(x.customer_id) && string(x.professional_name,120) && string(x.service_name,160)
    && isDate(x.start_at) && isDate(x.end_at) && Date.parse(x.end_at)>Date.parse(x.start_at)
    && Date.parse(x.end_at)-Date.parse(x.start_at)<=12*3600*1000
    && optional(x.notes,2000)
    && (x.status===undefined || ["booked","completed","cancelled","no_show"].includes(String(x.status)));
}
function payload(module: "agenda" | "clientes", x: Input) {
  return module === "clientes"
    ? { full_name: (x.full_name as string).trim(), phone: (x.phone as string).trim(),
        email: (x.email as string | null | undefined) ?? null, notes: x.notes ?? "", archived: x.archived ?? false }
    : { customer_id: x.customer_id, professional_name: (x.professional_name as string).trim(),
        service_name: (x.service_name as string).trim(), start_at: x.start_at, end_at: x.end_at,
        notes: x.notes ?? "", status: x.status ?? "booked" };
}
async function handle(request: NextRequest, context: Ctx, action: "view" | "create" | "update") {
  const { module } = await context.params;
  if (module !== "clientes" && module !== "agenda") return respond(404,"unsupported_module");
  const spec = modules[module];
  if (action !== "view" && !sameOrigin(request)) return respond(403,"origin_denied");
  const url = new URL(request.url);
  const input = action==="view" ? null : await body(request);
  if (action!=="view" && !input) return respond(400,"invalid_json");
  const businessId = action==="view" ? url.searchParams.get("businessId") : input?.businessId;
  const branchId = action==="view" ? url.searchParams.get("branchId") : input?.branchId;
  if (!id(businessId) || !id(branchId)) return respond(400,"invalid_scope");
  const decision = await checkBusinessAccess(businessId,branchId,spec[action]);
  if (!decision.allowed) return respond(decision.status==="unauthenticated"?401:decision.status==="unavailable"?503:403,"access_denied");
  try {
    const db = await createServerSupabaseClient();
    if (action==="view") {
      // Only the requested business/branch is queried; RLS also independently constrains rows.
      const { data, error } = await db.from(spec.table).select("*")
        .eq("business_id",businessId).eq("branch_id",branchId)
        .order(module==="agenda"?"start_at":"created_at",{ascending:module==="agenda"}).limit(100);
      if (error) return respond(503,"storage_unavailable");
      return NextResponse.json({ items: data ?? [] },{headers:JSON_HEADERS});
    }
    if (!input || !validFields(module,input)) return respond(400,"invalid_fields");
    if (action==="create") {
      const { data,error } = await db.from(spec.table).insert({
        ...payload(module,input), business_id:businessId,branch_id:branchId
      }).select("id").single();
      if (error) return respond(error.code==="23P01"?409:400,"create_rejected");
      return NextResponse.json({id:data.id},{status:201,headers:JSON_HEADERS});
    }
    if (!id(input.id)) return respond(400,"invalid_record");
    const {data,error} = await db.from(spec.table).update({
      ...payload(module,input)
    }).eq("id",input.id).eq("business_id",businessId).eq("branch_id",branchId).select("id").maybeSingle();
    if (error) return respond(error.code==="23P01"?409:400,"update_rejected");
    if (!data) return respond(404,"not_found");
    return NextResponse.json({id:data.id},{headers:JSON_HEADERS});
  } catch {
    return respond(503,"storage_unavailable");
  }
}
export async function GET(request: NextRequest, context: Ctx) { return handle(request,context,"view"); }
export async function POST(request: NextRequest, context: Ctx) { return handle(request,context,"create"); }
export async function PATCH(request: NextRequest, context: Ctx) { return handle(request,context,"update"); }
