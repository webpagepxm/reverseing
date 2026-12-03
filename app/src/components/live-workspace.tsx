"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Business = { id: string; name: string };
type Branch = { id: string; business_id: string; name: string; time_zone: string };
type Customer = { id: string; full_name: string; phone: string; email: string | null; notes: string; archived: boolean };
type Appointment = { id: string; customer_id: string; professional_name: string; service_name: string; start_at: string; end_at: string; status: string; notes: string };
type Item = Customer | Appointment;
type Module = "clientes" | "agenda";
const emptyCustomer = { full_name: "", phone: "", email: "", notes: "", archived: false };
const emptyAppointment = { customer_id: "", professional_name: "", service_name: "", start_at: "", end_at: "", notes: "", status: "booked" };

export function LiveWorkspace({ businesses, branches }: { businesses: Business[]; branches: Branch[] }) {
  const [businessId, setBusinessId] = useState(businesses[0]?.id ?? "");
  const availableBranches = branches.filter((b) => b.business_id === businessId);
  const [branchId, setBranchId] = useState(availableBranches[0]?.id ?? "");
  const currentBranch = availableBranches.find((b) => b.id === branchId);
  const [module, setModule] = useState<Module>("clientes");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [form, setForm] = useState<Record<string, string | boolean>>({ ...emptyCustomer });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const resetForm = useCallback((nextModule: Module) => {
    setEditingId(null);
    setForm(nextModule === "clientes" ? { ...emptyCustomer } : { ...emptyAppointment });
    setFeedback("");
  }, []);

  useEffect(() => {
    let alive = true;
    if (!businessId || !branchId || !availableBranches.some((b) => b.id === branchId)) {
      setCustomers([]); setAppointments([]); return;
    }
    setBusy(true); setFeedback("");
    async function load() {
      try {
        const scopes = new URLSearchParams({ businessId, branchId });
        const responses = await Promise.all((["clientes", "agenda"] as const).map((mod) =>
          fetch("/reverseing/api/persist/" + mod + "/?" + scopes.toString(), { credentials: "same-origin", cache: "no-store" })
        ));
        const [c, a] = await Promise.all(responses.map((r) => r.ok ? r.json() : Promise.resolve({ items: [] })));
        if (!responses.some((r) => r.ok)) throw new Error("No se pudieron consultar registros. Revisa los permisos y tu sesión.");
        if (alive) {
          setCustomers(Array.isArray(c.items) ? c.items : []);
          setAppointments(Array.isArray(a.items) ? a.items : []);
          if (responses.some((r) => !r.ok)) setFeedback("Algunos módulos están restringidos para esta cuenta.");
        }
      } catch (err) {
        if (alive) { setCustomers([]); setAppointments([]); setFeedback((err as Error).message); }
      } finally { if (alive) setBusy(false); }
    }
    void load();
    return () => { alive = false; };
  }, [businessId, branchId, refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!businessId || !branchId) return;
    setBusy(true); setFeedback("");
    try {
      const base = { ...form, businessId, branchId };
      const data = module === "agenda"
        ? { ...base, start_at: new Date(String(form.start_at)).toISOString(),
            end_at: new Date(String(form.end_at)).toISOString() }
        : base;
      const payload = editingId ? { ...data, id: editingId } : data;
      const response = await fetch("/reverseing/api/persist/" + module + "/", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(response.status === 409 ? "Ese horario ya está reservado." : "No se pudo guardar (" + response.status + "): " + (body.error ?? "acceso denegado"));
      }
      resetForm(module);
      setRefresh((v) => v + 1);
      setFeedback("Guardado en Supabase.");
    } catch (error) { setFeedback((error as Error).message); }
    finally { setBusy(false); }
  }

  function edit(item: Item) {
    setEditingId(item.id);
    if (module === "clientes") {
      const c = item as Customer;
      setForm({ full_name: c.full_name, phone: c.phone, email: c.email ?? "", notes: c.notes, archived: c.archived });
    } else {
      const a = item as Appointment;
      const local = (date: string) => {
        const d = new Date(date);
        const offset = d.getTimezoneOffset() * 60000;
        return new Date(d.getTime() - offset).toISOString().slice(0, 16);
      };
      setForm({ customer_id: a.customer_id, professional_name: a.professional_name,
        service_name: a.service_name, start_at: local(a.start_at), end_at: local(a.end_at),
        notes: a.notes, status: a.status });
    }
    setFeedback("");
  }
  const field = (key: string) => String(form[key] ?? "");
  const input = (key: string, label: string, required = true, type = "text") =>
    <label style={{ display: "grid", gap: 4, marginBlock: 8 }}>{label}
      <input name={key} type={type} value={field(key)} required={required}
        onChange={(e) => setForm((v) => ({ ...v, [key]: e.target.value }))} />
    </label>;

  const items = module === "clientes" ? customers : appointments;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <label>Negocio <select value={businessId} onChange={(e) => {
          const next = e.target.value; setBusinessId(next);
          setBranchId(branches.find((b) => b.business_id === next)?.id ?? "");
          resetForm(module);
        }}>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label>Sucursal <select value={branchId} onChange={(e) => { setBranchId(e.target.value); resetForm(module); }}>
          {availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
      </div>
      <p className="mj-auth-notice">Datos reales · {currentBranch?.name ?? "sin sucursal"} · Zona: {currentBranch?.time_zone ?? "desconocida"}. Las fechas se introducen en la zona horaria de este navegador.</p>
      <nav aria-label="Módulos reales" style={{ display: "flex", gap: 8 }}>
        {(["clientes", "agenda"] as const).map((mod) => <button key={mod} type="button"
          aria-pressed={module === mod} onClick={() => { setModule(mod); resetForm(mod); }}>
          {mod === "clientes" ? "Clientes" : "Agenda"}
        </button>)}
      </nav>
      <h2>{module === "clientes" ? "Clientes" : "Citas"}</h2>
      {busy && <p role="status">Procesando…</p>}
      {feedback && <p role="status">{feedback}</p>}
      <ul>{items.map((item) => <li key={item.id} style={{ marginBlock: 8 }}>
        {module === "clientes"
          ? (item as Customer).full_name + " · " + (item as Customer).phone
          : (item as Appointment).service_name + " · " + new Date((item as Appointment).start_at).toLocaleString("es-MX")}
        {" "}<button type="button" disabled={busy} onClick={() => edit(item)}>Editar</button>
      </li>)}</ul>
      {!busy && items.length === 0 && <p>No hay registros visibles en esta sucursal.</p>}
      <form onSubmit={(e) => void submit(e)} style={{ display: "grid", gap: 8, maxWidth: 500 }}>
        <h3>{editingId ? "Editar" : "Crear"} {module === "clientes" ? "cliente" : "cita"}</h3>
        {module === "clientes" ? <>
          {input("full_name","Nombre completo")}
          {input("phone","Teléfono")}
          {input("email","Correo (opcional)",false,"email")}
          <label>Notas <textarea value={field("notes")} maxLength={2000}
            onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))}/></label>
          <label><input type="checkbox" checked={Boolean(form.archived)}
            onChange={(e) => setForm((v) => ({ ...v, archived: e.target.checked }))}/> Archivado</label>
        </> : <>
          <label>Cliente <select required value={field("customer_id")} onChange={(e) => setForm((v) => ({ ...v, customer_id: e.target.value }))}>
            <option value="">Selecciona cliente</option>
            {customers.filter((c) => !c.archived).map((c) => <option value={c.id} key={c.id}>{c.full_name}</option>)}
          </select></label>
          {input("professional_name","Profesional")}
          {input("service_name","Servicio")}
          {input("start_at","Inicio (hora del navegador)",true,"datetime-local")}
          {input("end_at","Fin (hora del navegador)",true,"datetime-local")}
          <label>Estado <select value={field("status")} onChange={(e) => setForm((v) => ({ ...v, status: e.target.value }))}>
            {[["booked","Reservada"],["completed","Completada"],["cancelled","Cancelada"],["no_show","Inasistencia"]].map(([v, label]) =>
              <option key={v} value={v}>{label}</option>)}
          </select></label>
          <label>Notas <textarea value={field("notes")} maxLength={2000}
            onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))}/></label>
        </>}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="submit" disabled={busy || !branchId}>Guardar</button>
          {editingId && <button type="button" onClick={() => resetForm(module)}>Cancelar edición</button>}
        </div>
      </form>
    </div>
  );
}
