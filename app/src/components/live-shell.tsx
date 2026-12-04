"use client";

import { useState } from "react";
import { CalendarDays, UsersRound, MapPin, ShieldCheck, LogOut, Menu, X } from "lucide-react";
import { LiveWorkspace } from "./live-workspace";

type Business = { id: string; name: string };
type Branch = { id: string; business_id: string; name: string; time_zone: string };
type Module = "agenda" | "clientes";

export function LiveShell({ businesses, branches }: { businesses: Business[]; branches: Branch[] }) {
  const [module, setModule] = useState<Module>("agenda");
  const [menuOpen, setMenuOpen] = useState(false);
  const active = businesses[0]?.name ?? "Negocio";
  const change = (next: Module) => { setModule(next); setMenuOpen(false); };
  return (
    <div className={`workspace mj17-workspace ${menuOpen ? "mj17-menu-open" : ""}`}>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <aside className="rail mj17-rail">
        <a className="brand" href="/reverseing/auth/workspace/" aria-label="Mambo Jambo">
          <span className="monogram" aria-hidden="true">m<span>.</span></span>
          <span className="brand-name">Mambo<br/>Jambo</span>
        </a>
        <nav aria-label="Módulos conectados">
          <button className="rail-link" aria-current={module === "agenda" ? "page" : undefined} type="button" onClick={() => change("agenda")}><CalendarDays size={21}/><span>Agenda</span></button>
          <button className="rail-link" aria-current={module === "clientes" ? "page" : undefined} type="button" onClick={() => change("clientes")}><UsersRound size={21}/><span>Clientes</span></button>
        </nav>
        <div className="rail-footer"><ShieldCheck size={18}/><span>Entorno seguro</span></div>
      </aside>
      <header className="workspace-bar">
        <button type="button" className="icon-button mj17-menu-toggle" aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
        <div className="workspace-location"><span className="location-mark"><MapPin size={17}/></span><span><strong>{active}</strong><small>Espacio de trabajo · Supabase</small></span></div>
        <span className="mj17-live-pill"><ShieldCheck size={15}/> Datos reales</span>
        <form action="/reverseing/auth/logout/" method="post"><button type="submit" className="mj17-logout"><LogOut size={16}/> <span>Salir</span></button></form>
      </header>
      <aside className="section-nav mj17-section-nav">
        <p className="section-title">{module === "agenda" ? "Agenda" : "Clientes"}</p>
        <nav aria-label="Secciones"><button type="button" onClick={() => change(module)} aria-current="page">{module === "agenda" ? "Citas y horarios" : "Directorio"}</button></nav>
        <p className="mj17-sidebar-hint">Conectado a tu negocio. Los demás módulos seguirán en la demostración hasta que estén listos.</p>
        <a className="mj17-demo-link" href="/reverseing/b/estudio-mambo/s/roma-norte/inicio/">Ver demo original</a>
      </aside>
      <main className="content" id="contenido"><LiveWorkspace businesses={businesses} branches={branches} module={module} setModule={change}/></main>
    </div>
  );
}
