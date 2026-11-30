"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "../../../lib/supabase/browser";

export function SetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");
    if (password.length < 12 || password !== repeatPassword) {
      setErrorMessage("Usa una contraseña de al menos 12 caracteres y verifica que ambas coincidan.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await createBrowserSupabaseClient().auth.updateUser({ password });
      if (error) {
        setErrorMessage("No se pudo actualizar la contraseña. Solicita una nueva invitación.");
        return;
      }
      setPassword("");
      setRepeatPassword("");
      router.replace("/auth/session");
      router.refresh();
    } catch {
      setErrorMessage("Servicio no disponible. Inténtalo nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return <form onSubmit={save} className="mj-auth-form">
    <label htmlFor="mj-new-password">Contraseña (mínimo 12 caracteres)</label>
    <input id="mj-new-password" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    <label htmlFor="mj-repeat-password">Repite la contraseña</label>
    <input id="mj-repeat-password" type="password" required autoComplete="new-password" value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} />
    {errorMessage && <p role="alert" className="mj-auth-error">{errorMessage}</p>}
    <button disabled={submitting} type="submit">{submitting ? "Guardando…" : "Guardar contraseña"}</button>
  </form>;
}
