import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function SessionPage() {
  if (!isSupabaseConfigured()) {
    return <main className="mj-auth-shell"><section className="mj-auth-card"><h1>Acceso no configurado</h1><p>Faltan variables de Supabase en el entorno de desarrollo. No hay acceso a datos reales.</p></section></main>;
  }
  const supabase = await createServerSupabaseClient();
  // getUser validates the current session with Auth, rather than trusting cookie values.
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  return (
    <main className="mj-auth-shell">
      <section className="mj-auth-card">
        <p className="mj-auth-overline">MAMBO JAMBO · CUENTA VERIFICADA</p>
        <h1>Sesión iniciada</h1>
        <p>Identidad verificada para: <strong>{user.email}</strong>.</p>
        <p className="mj-auth-notice">Acceso a negocios pendiente. No se habilitarán datos ni operaciones hasta completar membresías, permisos y políticas RLS en MJ-12.</p>
        <form method="post" action="/reverseing/auth/logout/"><button type="submit">Cerrar sesión</button></form>
      </section>
    </main>
  );
}
