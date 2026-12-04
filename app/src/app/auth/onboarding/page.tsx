import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";
import { OnboardingPanel } from "../../../components/onboarding-panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) {
    return <main className="mj-auth-shell"><section className="mj-auth-card"><h1>Sin configuración</h1><p>Supabase no está configurado. No hay accesos disponibles.</p></section></main>;
  }
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error: identityError } = await supabase.auth.getUser();
  if (identityError || !user) redirect("/auth/login");

  // RLS filters active tenant memberships and pending invitations to this identity.
  const [memberships, businesses, branches] = await Promise.all([
    supabase.from("business_memberships").select("id,business_id,role_code,status")
      .in("status", ["pending", "active"]),
    supabase.from("businesses").select("id,name").eq("status", "active"),
    supabase.from("branches").select("id,business_id,name").eq("status", "active"),
  ]);
  if (memberships.error || businesses.error || branches.error) {
    return <main className="mj-auth-shell"><section className="mj-auth-card"><h1>No se pudieron verificar accesos</h1><p>El sistema mantiene los permisos cerrados.</p></section></main>;
  }
  return (
    <main className="mj-auth-shell" style={{ display: "block", padding: "2rem 1rem" }}>
      <section className="mj-auth-card" style={{ width: "min(100%, 960px)", maxWidth: 960, margin: "auto" }}>
        <p className="mj-auth-overline">MAMBO JAMBO · MJ-14 · DESARROLLO</p>
        <h1>Negocios e invitaciones</h1>
        <p>Invitaciones pendientes requieren aceptación del empleado. No se envían correos desde esta pantalla.</p>
        <OnboardingPanel
          memberships={memberships.data ?? []}
          businesses={businesses.data ?? []}
          branches={branches.data ?? []}
        />
        <p><a href="/reverseing/auth/session/">Regresar a mi sesión</a></p>
      </section>
    </main>
  );
}
