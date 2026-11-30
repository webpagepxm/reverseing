"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "../../../lib/supabase/browser";
import { isSupabaseConfigured } from "../../../lib/supabase/config";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const configured = isSupabaseConfigured();

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!configured || submitting) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      const { error } = await createBrowserSupabaseClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setErrorMessage("No fue posible iniciar sesión. Revisa tus datos o consulta con el administrador.");
        return;
      }
      router.replace("/auth/session");
      router.refresh();
    } catch {
      setErrorMessage("No se pudo conectar al servicio de autenticación.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mj-auth-shell">
      <section className="mj-auth-card" aria-labelledby="mj-login-title">
        <p className="mj-auth-overline">MAMBO JAMBO · DESARROLLO</p>
        <h1 id="mj-login-title">Iniciar sesión</h1>
        <p>Acceso para cuentas autorizadas. El registro público permanece desactivado.</p>
        {!configured && <p role="status" className="mj-auth-notice">Conexión pendiente: configurar las variables públicas de Supabase en el servidor de desarrollo.</p>}
        <form onSubmit={login} className="mj-auth-form">
          <label htmlFor="mj-email">Correo electrónico</label>
          <input id="mj-email" autoComplete="username" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="mj-password">Contraseña</label>
          <input id="mj-password" autoComplete="current-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          {errorMessage && <p role="alert" className="mj-auth-error">{errorMessage}</p>}
          <button type="submit" disabled={!configured || submitting}>{submitting ? "Verificando…" : "Entrar"}</button>
        </form>
        <Link href="/b/estudio-mambo/s/roma-norte/inicio">Volver a la demostración</Link>
      </section>
    </main>
  );
}
