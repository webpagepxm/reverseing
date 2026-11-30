import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../../lib/supabase/server";
import { isSupabaseConfigured } from "../../../lib/supabase/config";
import { SetPasswordForm } from "./set-password-form";

export const dynamic = "force-dynamic";

export default async function SetPasswordPage() {
  if (!isSupabaseConfigured()) redirect("/auth/login");
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth/login");
  return <main className="mj-auth-shell"><section className="mj-auth-card"><p className="mj-auth-overline">MAMBO JAMBO · INVITACIÓN</p><h1>Define tu contraseña</h1><p>Tu identidad ya fue verificada. El acceso a un negocio requiere una membresía autorizada.</p><SetPasswordForm /></section></main>;
}
