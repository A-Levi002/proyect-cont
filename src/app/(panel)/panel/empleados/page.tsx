import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  createUserAction,
  toggleUserAction,
  resetPasswordAction,
} from "@/app/actions/panel-users";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDateBo, formatDateTimeBo } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { Info, Lock, Plus, ShieldCheck, User, Users } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Empleados" };

type UserListRow = {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: number;
  created_at: string;
  last_login: string | null;
  is_online: number;
};

export default async function EmpleadosPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const actor = await requirePageUser(["admin", "dueno"]);
  const sp = await searchParams;
  const isOwner = actor.role === "dueno";
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");
  let users: UserListRow[] = [];
  if (hasSupabase()) {
    const sb = getSupabase();
    const nowIso = new Date().toISOString();
    const [{ data: us }, { data: sess }, { data: logs }] = await Promise.all([
      sb.from("users").select("id,name,email,role,active,created_at"),
      sb.from("sessions").select("user_id,expires_at").gt("expires_at", nowIso),
      sb.from("audit_log").select("user_id,created_at,action").eq("action","auth.login"),
    ]);
    const online = new Set(((sess||[]) as any[]).map(s=>s.user_id));
    const lastLogin = new Map<number,string>();
    for (const l of (logs||[]) as any[]) { const prev = lastLogin.get(l.user_id); if (!prev || l.created_at > prev) lastLogin.set(l.user_id, l.created_at); }
    users = ((us||[]) as any[]).map(u=>({ ...u, last_login: lastLogin.get(u.id) ?? null, is_online: online.has(u.id) ? 1 : 0 }));
    const order: any = {dueno:0, admin:1, empleado:2};
    users.sort((a,b)=>(order[a.role]??9)-(order[b.role]??9) || a.name.localeCompare(b.name));
  } else {
    const db = getDb();
    users = db.prepare(`SELECT u.id, u.name, u.email, u.role, u.active, u.created_at,
              (SELECT MAX(a.created_at) FROM audit_log a WHERE a.user_id = u.id AND a.action = 'auth.login') AS last_login,
              (SELECT CASE WHEN COUNT(*) > 0 THEN 1 ELSE 0 END FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS is_online
       FROM users u
       ORDER BY CASE u.role WHEN 'dueno' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.name`).all(new Date().toISOString()) as UserListRow[];
  }

  const activeCount = users.filter((u) => (u.active === 1 || u.active === true)).length;
  const adminCount = users.filter((u) => u.role === "admin").length;
  const employeeCount = users.filter((u) => u.role === "empleado").length;

  const roleOptions: Role[] = isOwner ? ["empleado", "admin", "dueno"] : ["empleado"];

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Empleados y accesos</h1>
          <p>Gestioná quién puede entrar al panel y con qué rol. Cada cambio queda en auditoría.</p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi kpi-brand">
          <span className="kpi-label">Usuarios activos</span>
          <span className="kpi-value">{activeCount}</span>
          <span className="kpi-hint">{users.length} en total</span>
        </div>
        <div className="kpi kpi-green">
          <span className="kpi-label">Empleados</span>
          <span className="kpi-value">{employeeCount}</span>
          <span className="kpi-hint">Pedidos, caja y mostrador</span>
        </div>
        <div className="kpi kpi-amber">
          <span className="kpi-label">Administradores</span>
          <span className="kpi-value">{adminCount}</span>
          <span className="kpi-hint">Menú, promos e inventario</span>
        </div>
        <div className="kpi kpi-brand">
          <span className="kpi-label">Dueños</span>
          <span className="kpi-value">{users.filter((u) => u.role === "dueno").length}</span>
          <span className="kpi-hint">Acceso total + finanzas</span>
        </div>
      </div>

      <div className="flash flash-ok" style={{ marginBottom: 18 }}>
        <ShieldCheck size={18} />
        <span>
          {isOwner
            ? "Como dueño podés crear y administrar cualquier rol, incluidos administradores y otros dueños."
            : "Como administrador podés crear y gestionar empleados. Los administradores y el dueño solo los gestiona el dueño."}
        </span>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Usuarios del panel</h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {users.length} cuenta(s)
          </span>
        </div>

        <div className="admin-list">
          {users.map((u) => {
            const isSelf = u.id === actor.id;
            const canManage =
              isOwner || (actor.role === "admin" && u.role === "empleado" && !isSelf) || false;
            const canToggle = !isSelf && canManage && !(u.role === "dueno" && !isOwner);
            return (
              <div className={`admin-row ${u.active ? "" : "inactive"}`} key={u.id}>
                <div className="admin-row-main">
                  <span
                    className="demo-avatar"
                    style={{
                      width: 42,
                      height: 42,
                      background:
                        u.role === "dueno"
                          ? "var(--primary-soft)"
                          : u.role === "admin"
                            ? "var(--blue-soft)"
                            : "var(--green-soft)",
                      color:
                        u.role === "dueno"
                          ? "var(--primary-dark)"
                          : u.role === "admin"
                            ? "var(--blue)"
                            : "var(--green)",
                    }}
                  >
                    <User size={18} />
                  </span>
                  <div className="admin-row-title">
                    <strong>
                      {u.name} {isSelf && <span className="muted">(vos)</span>}
                    </strong>
                    <span>
                      {u.email} · desde {formatDateBo(u.created_at)}
                      {u.last_login ? ` · último ingreso ${formatDateTimeBo(u.last_login)}` : ""}
                    </span>
                  </div>
                  <div className="admin-row-actions">
                    <span className={`badge-role role-${u.role}`}>{ROLE_LABELS[u.role]}</span>
                    <span
                      className={`status-badge ${
                        !(u.active === 1 || u.active === true) ? "status-cancelado" : u.is_online ? "status-entregado" : "status-listo"
                      }`}
                    >
                      {!(u.active === 1 || u.active === true) ? "Desactivado" : u.is_online ? "Con sesión" : "Activo"}
                    </span>
                    {canToggle && (
                      <form action={toggleUserAction} className="inline-form">
                        <input type="hidden" name="id" value={u.id} />
                        <ConfirmButton
                          message={
                            u.active
                              ? `¿Desactivar a ${u.name}? Se cerrarán sus sesiones abiertas.`
                              : `¿Reactivar a ${u.name}?`
                          }
                          className="btn btn-outline btn-sm"
                        >
                          {u.active ? "Desactivar" : "Reactivar"}
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                </div>

                {canManage && (
                  <form
                    action={resetPasswordAction}
                    className="admin-row-fields"
                    style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}
                  >
                    <input type="hidden" name="id" value={u.id} />
                    <label className="field field-wide">
                      <span>Restablecer contraseña (mín. 6 caracteres)</span>
                      <input
                        name="password"
                        type="password"
                        minLength={6}
                        required
                        placeholder="Nueva contraseña"
                        autoComplete="new-password"
                      />
                    </label>
                    <div style={{ display: "flex", alignItems: "flex-end" }}>
                      <ConfirmButton
                        message={`¿Cambiar la contraseña de ${u.name}? Se cerrarán sus sesiones abiertas.`}
                        className="btn btn-outline btn-sm"
                      >
                        <Lock size={14} /> Cambiar contraseña
                      </ConfirmButton>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>
          <Plus size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
          Crear usuario
        </h2>
        <form
          action={createUserAction}
          className="form-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", alignItems: "end" }}
        >
          <label className="field">
            <span>Nombre completo *</span>
            <input name="name" required placeholder="Ej. Ana Pérez" autoComplete="off" />
          </label>
          <label className="field">
            <span>Correo electrónico *</span>
            <input name="email" type="email" required placeholder="ana@polleria.bo" autoComplete="off" />
          </label>
          <label className="field">
            <span>Contraseña inicial *</span>
            <input
              name="password"
              type="password"
              minLength={6}
              required
              placeholder="Mín. 6 caracteres"
              autoComplete="new-password"
            />
          </label>
          <label className="field">
            <span>Rol *</span>
            <select name="role" defaultValue="empleado">
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <div style={{ marginBottom: 4 }}>
            <button type="submit" className="btn btn-primary">
              <Users size={16} /> Crear usuario
            </button>
          </div>
        </form>
        <p className="field-hint" style={{ marginTop: 12 }}>
          <Info size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
          Empleado: pedidos y caja. Admin: además menú, promociones, inventario y empleados. Dueño: acceso total,
          finanzas, reportes, análisis IA, auditoría y ajustes.
        </p>
      </section>
    </>
  );
}
