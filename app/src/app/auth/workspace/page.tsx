import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";
import { LiveShell } from "../../../components/live-shell";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function LiveWorkspacePage() {
  if (!isSupabaseConfigured()) {
    return <main className="mj-auth-shell"><section className="mj-auth-card"><h1>Entorno sin configurar</h1><p>No hay conexión de Supabase. No se mostrarán datos.</p></section></main>;
  }
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/auth/login");
  // Both queries use the caller's Auth session and the existing tenant RLS.
  const [businessesResult, branchesResult] = await Promise.all([
    supabase.from("businesses").select("id,name").eq("status", "active"),
    supabase.from("branches").select("id,business_id,name,time_zone").eq("status", "active"),
  ]);
  if (businessesResult.error || branchesResult.error) {
    return <main className="mj-auth-shell"><section className="mj-auth-card"><h1>Acceso temporalmente no disponible</h1><p>No fue posible verificar los negocios autorizados. No se han cargado datos.</p></section></main>;
  }
  const businesses = businessesResult.data ?? [];
  const branches = branchesResult.data ?? [];
  if (!businesses.length || !branches.length) {
    return <main className="mj-auth-shell"><section className="mj-auth-card">
      <h1>Sin espacio asignado</h1>
      <p>Tu cuenta todavía no tiene un negocio y una sucursal activos.</p>
      <a href="/reverseing/auth/session/">Volver a mi sesión</a>
    </section></main>;
  }
  return <LiveShell businesses={businesses} branches={branches} />;
}
