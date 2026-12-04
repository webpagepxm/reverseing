"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Membership = { id: string; business_id: string; role_code: string; status: string };
type Business = { id: string; name: string };
type Branch = { id: string; business_id: string; name: string };
const ROLES = [
  ["encargado", "Encargado"],
  ["recepcion", "Recepción"],
  ["cajero", "Cajero"],
  ["profesional", "Profesional"],
  ["administrador", "Administrador"],
] as const;

async function postJson(url: string, body: object) {
  const response = await fetch(url, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data: { error?: string; accepted?: boolean; invitationId?: string } =
    await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "La operación fue rechazada.");
  return data;
}
export function OnboardingPanel({
  memberships, businesses, branches,
}: { memberships: Membership[]; businesses: Business[]; branches: Branch[] }) {
  const router = useRouter();
  const pending = memberships.filter(m => m.status === "pending");
  const managed = memberships.filter(m => m.status === "active" && m.role_code === "administrador");
  const [businessId, setBusinessId] = useState(managed[0]?.business_id || "");
  const currentBranches = branches.filter(b => b.business_id === businessId);
  const [branchId, setBranchId] = useState(currentBranches[0]?.id || "");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("recepcion");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function accept(id: string) {
    setBusy(true); setStatus("");
    try {
      const result = await postJson("/reverseing/api/onboarding/accept/", { membershipId: id });
      setStatus(result.accepted ? "Invitación aceptada. Ya puedes abrir tu área de trabajo." : "La invitación no se pudo aceptar.");
      router.refresh();
    } catch (e) { setStatus((e as Error).message); }
    finally { setBusy(false); }
  }
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setStatus("");
    try {
      await postJson("/reverseing/api/onboarding/invite/", {
        businessId, branchId, userId, roleCode: role,
      });
      setStatus("Invitación pendiente registrada. El usuario debe entrar a su cuenta y aceptarla.");
      setUserId("");
      router.refresh();
    } catch (e) { setStatus((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <section>
        <h2>Mis invitaciones pendientes</h2>
        {pending.length === 0 && <p>No tienes invitaciones pendientes.</p>}
        <ul>{pending.map(m => <li key={m.id}>
          Negocio: {businesses.find(b => b.id === m.business_id)?.name || "Pendiente de aceptar"} · Rol: {m.role_code}{" "}
          <button type="button" disabled={busy} onClick={() => void accept(m.id)}>Aceptar invitación</button>
        </li>)}</ul>
      </section>
      <section>
        <h2>Invitar a una cuenta existente</h2>
        <p>Solo administradores. Debes conocer el ID de Auth del empleado; no crea una cuenta ni envía correo.</p>
        {managed.length === 0
          ? <p>No administras ningún negocio activo todavía. El primer negocio debe ser habilitado por un operador autorizado.</p>
          : <form onSubmit={(e) => void invite(e)} style={{ display: "grid", gap: 8, maxWidth: 470 }}>
              <label>Negocio <select value={businessId} onChange={e => {
                const selected = e.target.value;
                setBusinessId(selected);
                setBranchId(branches.find(b => b.business_id === selected)?.id ?? "");
              }}>
                {managed.map(m => <option key={m.id} value={m.business_id}>
                  {businesses.find(b => b.id === m.business_id)?.name ?? m.business_id}
                </option>)}
              </select></label>
              <label>Sucursal <select value={branchId} onChange={e => setBranchId(e.target.value)}>
                {currentBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select></label>
              <label>ID de cuenta Auth <input required value={userId} onChange={e => setUserId(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" /></label>
              <label>Rol <select value={role} onChange={e => setRole(e.target.value)}>
                {ROLES.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
              </select></label>
              <button type="submit" disabled={busy || !branchId}>Registrar invitación pendiente</button>
            </form>}
      </section>
      {status && <p role="status">{status}</p>}
    </div>
  );
}
