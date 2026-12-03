import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";
import { LiveWorkspace } from "../../../components/live-workspace";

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
  return (
    <main className="mj-auth-shell" style={{ display: "block", padding: "2rem 1rem" }}>
      <section className="mj-auth-card" style={{ width: "min(100%, 1000px)", maxWidth: "1000px", margin: "auto" }}>
        <p className="mj-auth-overline">MAMBO JAMBO · DESARROLLO MJ-13B</p>
        <h1>Agenda y Clientes — datos reales</h1>
        <p>Área independiente de la demostración. Los cambios autorizados se guardan en Supabase y no modifican la demo.</p>
        {businesses.length && branches.length
          ? <LiveWorkspace businesses={businesses} branches={branches} />
          : <p role="status" className="mj-auth-notice">La cuenta todavía no tiene un negocio y una sucursal activos asignados. No hay acceso operativo.</p>}
        <p><a href="/reverseing/auth/session/">Volver a mi sesión</a></p>
      </section>
    </main>
  );
}
