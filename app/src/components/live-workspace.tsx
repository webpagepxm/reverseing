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

export function LiveWorkspace({ businesses, branches, module }: { businesses: Business[]; branches: Branch[]; module: Module }) {
  const [businessId, setBusinessId] = useState(businesses[0]?.id ?? "");
  const availableBranches = branches.filter((b) => b.business_id === businessId);
  const [branchId, setBranchId] = useState(availableBranches[0]?.id ?? "");
  const currentBranch = availableBranches.find((b) => b.id === branchId);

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
      if (module === "agenda") {
        const start = Date.parse(String(form.start_at));
        const end = Date.parse(String(form.end_at));
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 12 * 60 * 60 * 1000) {
          throw new Error("La cita debe terminar después de iniciar y no puede durar más de 12 horas.");
        }
      }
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
  const [search, setSearch] = useState("");
  useEffect(() => { resetForm(module); setSearch(""); }, [module, resetForm]);
  const filteredItems = items.filter((item) => module === "clientes" ? (item as Customer).full_name.toLowerCase().includes(search.toLowerCase()) || (item as Customer).phone.includes(search) : (item as Appointment).service_name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="mj17-area">
      <div className="mj17-scope surface">
        <label>Negocio
          <select value={businessId} onChange={(e) => {
            const next = e.target.value; setBusinessId(next);
            setBranchId(branches.find((b) => b.business_id === next)?.id ?? "");
            resetForm(module); setSearch("");
          }}>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        </label>
        <label>Sucursal
          <select value={branchId} onChange={(e) => { setBranchId(e.target.value); resetForm(module); setSearch(""); }}>
            {availableBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <span className="mj17-scope-note">Datos reales · {currentBranch?.time_zone ?? "sin zona horaria"} · Fechas del navegador</span>
      </div>
      <div className="page-heading">
        <div><p className="mj17-eyebrow">MAMBO JAMBO / {module === "clientes" ? "Directorio" : "Operación"}</p>
          <h1>{module === "clientes" ? "Clientes" : "Agenda"}</h1></div>
        <span className="count"><span/>{items.length} {module === "clientes" ? "clientes" : "citas"}</span>
      </div>
      {busy && <p role="status" className="mj17-alert">Procesando…</p>}
      {feedback && <p role="status" className="mj17-alert">{feedback}</p>}
      <div className="mj17-grid">
        <section className="surface mj17-records" aria-label={module === "clientes" ? "Listado de clientes" : "Citas registradas"}>
          <header className="mj17-record-head">
            <div><h2>{module === "clientes" ? "Directorio de clientes" : "Citas registradas"}</h2>
              <p>Información de la sucursal seleccionada</p></div>
            <input type="search" aria-label="Buscar registros" placeholder={module === "clientes" ? "Buscar nombre o teléfono…" : "Buscar servicio…"} value={search} onChange={(e) => setSearch(e.target.value)}/>
          </header>
          <div className="mj17-table-scroll">
            <table className="mj17-table"><thead><tr>{module === "clientes"
              ? <><th>Cliente</th><th>Teléfono</th><th>Estado</th></>
              : <><th>Fecha y hora</th><th>Servicio</th><th>Profesional</th></>}
              <th>Acción</th></tr></thead><tbody>
            {filteredItems.map((item) => module === "clientes" ? (() => {
              const c = item as Customer;
              return <tr key={c.id}><td><strong>{c.full_name}</strong><small>{c.email || "Sin correo"}</small></td><td>{c.phone}</td><td><span className="status-chip">{c.archived ? "Archivado" : "Activo"}</span></td><td><button className="button" type="button" disabled={busy} onClick={() => edit(c)}>Editar</button></td></tr>;
            })() : (() => {
              const a = item as Appointment;
              return <tr key={a.id}><td><strong>{new Date(a.start_at).toLocaleDateString("es-MX")}</strong><small>{new Date(a.start_at).toLocaleTimeString("es-MX", {hour: "2-digit", minute: "2-digit"})}</small></td><td>{a.service_name}<small>{customers.find((c) => c.id === a.customer_id)?.full_name ?? "Cliente no disponible"}</small></td><td>{a.professional_name}</td><td><button className="button" type="button" disabled={busy} onClick={() => edit(a)}>Editar</button></td></tr>;
            })())}
            </tbody></table>
          </div>
          {!busy && filteredItems.length === 0 && <p className="mj17-empty">{search ? "No hay coincidencias." : "Todavía no hay registros en esta sucursal."}</p>}
        </section>
        <section className="surface mj17-form-card" aria-label="Formulario de registro">
          <p className="mj17-eyebrow">{editingId ? "MODIFICAR REGISTRO" : "NUEVO REGISTRO"}</p>
          <h2>{editingId ? "Editar" : "Crear"} {module === "clientes" ? "cliente" : "cita"}</h2>
          <form onSubmit={(e) => void submit(e)} className="mj17-form">
            {module === "clientes" ? <>
              {input("full_name","Nombre completo")}
              {input("phone","Teléfono")}
              {input("email","Correo (opcional)",false,"email")}
              <label>Notas <textarea value={field("notes")} maxLength={2000}
                onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))}/></label>
              <label className="mj17-checkbox"><input type="checkbox" checked={Boolean(form.archived)}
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
                {[["booked","Reservada"],["completed","Completada"],["cancelled","Cancelada"],["no_show","Inasistencia"]].map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select></label>
              <label>Notas <textarea value={field("notes")} maxLength={2000}
                onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))}/></label>
            </>}
            <div className="mj17-actions"><button className="button primary" type="submit" disabled={busy || !branchId}>{editingId ? "Guardar cambios" : "Guardar en Supabase"}</button>
              {editingId && <button className="button" type="button" onClick={() => resetForm(module)}>Cancelar</button>}</div>
          </form>
        </section>
      </div>
    </div>
  );
}
