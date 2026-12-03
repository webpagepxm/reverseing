import { createServerSupabaseClient } from "../supabase/server";
import { isSupabaseConfigured } from "../supabase/config";

export type AccessDecision =
  | { status: "allowed"; allowed: true }
  | { status: "denied"; allowed: false }
  | { status: "unauthenticated"; allowed: false }
  | { status: "unavailable"; allowed: false };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERMISSION_RE = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

/**
 * A server-only authorization gate. Always verify Auth and recheck rights
 * per request. Never accept user IDs or role codes from client input.
 */
export async function checkBusinessAccess(
  businessId: string,
  branchId: string,
  permissionKey: string
): Promise<AccessDecision> {
  if (!UUID_RE.test(businessId) || !UUID_RE.test(branchId) ||
      permissionKey.length > 80 || !PERMISSION_RE.test(permissionKey)) {
    return { status: "denied", allowed: false };
  }
  if (!isSupabaseConfigured()) {
    return { status: "unavailable", allowed: false };
  }
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: identityError } = await supabase.auth.getUser();
    if (identityError || !user) {
      return { status: "unauthenticated", allowed: false };
    }
    // No service-role key: this RPC executes with the verified user's session.
    const { data, error } = await supabase.rpc("mj12c_check_permission", {
      p_business_id: businessId,
      p_branch_id: branchId,
      p_permission_key: permissionKey,
    });
    if (error || typeof data !== "boolean") {
      return { status: "unavailable", allowed: false };
    }
    return data === true
      ? { status: "allowed", allowed: true }
      : { status: "denied", allowed: false };
  } catch {
    return { status: "unavailable", allowed: false };
  }
}
