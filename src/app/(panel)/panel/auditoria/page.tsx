import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDateTimeBo, lastNDaysRange, todayBolivia } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ScrollText, Search, ShieldCheck } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Auditoría" };

type AuditRow = {
  id: number;
  user_id: number | null;
  user_name: string | null;
  user_role: Role | null;
  action: string;
  entity: string;
  entity_id: string;
  detail: string;
  created_at: string;
};

const PAGE_SIZE = 100;

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Inicio de sesión",
  "pedido.crear": "Pedido creado",
  "pedido.estado": "Cambio de estado de pedido",
  "pedido.pago": "Cambio de pago de pedido",
  "producto.crear": "Producto creado",
  "producto.actualizar": "Producto actualizado",
  "producto.toggle": "Producto activado/pausado",
  "puesto.actualizar": "Puesto actualizado",
  "promo.crear": "Cupón creado",
  "promo.actualizar": "Cupón actualizado",
  "promo.toggle": "Cupón activado/pausado",
  "promo.borrar": "Cupón eliminado",
  "caja.abrir": "Caja abierta",
  "caja.cerrar": "Caja cerrada",
  "caja.movimiento": "Movimiento de caja",
  "gasto.crear": "Gasto registrado",
  "gasto.borrar": "Gasto eliminado",
  "inventario.crear": "Insumo creado",
  "inventario.actualizar": "Insumo actualizado",
  "inventario.toggle": "Insumo activado/desactivado",
  "inventario.movimiento": "Movimiento de stock",
  "usuario.crear": "Usuario creado",
  "usuario.toggle": "Usuario activado/desactivado",
  "usuario.password": "Contraseña restablecida",
  "usuario.cambiar_password": "Cambio de contraseña propio",
  "ajustes.guardar": "Ajustes guardados",
};

function actionTone(action: string): string {
  if (action.includes("borrar")) return "status-cancelado";
  if (action.includes("crear")) return "status-entregado";
  if (action.startsWith("caja")) return "status-listo";
  if (action.startsWith("usuario")) return "status-pendiente";
  return "status-en_camino";
}

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string; q?: string; action?: string; page?: string; from?: string; to?: string }>;
}) {
  await requirePageUser(["dueno"]);
  const sp = await searchParams;
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");

  const q = (sp.q || "").trim();
  const actionFilter = (sp.action || "").trim();
  const defaults = lastNDaysRange(30);
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const from = sp.from && DATE_RE.test(sp.from) ? sp.from : defaults.from;
  const to = sp.to && DATE_RE.test(sp.to) ? sp.to : todayBolivia();
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);

  let rows: AuditRow[] = [];
  let total = 0;
  let actionOptions: { action: string }[] = [];

  if (hasSupabase()) {
    const sb = getSupabase();
    const fromIso = `${from}T04:00:00.000Z`;
    const toIso = `${to}T04:00:00.000Z`;
    let qy = sb.from("audit_log").select("*, users(name,role)").gte("created_at", fromIso).lt("created_at", toIso).order("id", {ascending:false}).limit(500);
    if (actionFilter) qy = qy.eq("action", actionFilter);
    const { data } = await qy;
    let all = ((data||[]) as any[]).map((a:any)=>({ ...a, user_name: a.users?.name ?? null, user_role: a.users?.role ?? null }));
    if (q) {
      const qq = q.toLowerCase();
      all = all.filter((a:any)=>[a.detail,a.entity,a.entity_id,a.user_name,a.action].some(v=>String(v||"").toLowerCase().includes(qq)));
    }
    actionOptions = Array.from(new Set(all.map((a:any)=>a.action))).sort().map(action=>({action}));
    total = all.length;
    const totalPagesCalc = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const currentPageCalc = Math.min(page, totalPagesCalc);
    const offsetCalc = (currentPageCalc - 1) * PAGE_SIZE;
    rows = all.slice(offsetCalc, offsetCalc + PAGE_SIZE) as any;
    // expose for below
    (globalThis as any).__auditTotalPages = totalPagesCalc;
    (globalThis as any).__auditCurrentPage = currentPageCalc;
  } else {
    const db = getDb();
    const clauses: string[] = ["a.created_at >= ?", "a.created_at < ?"];
    const params: (string | number)[] = [`${from}T04:00:00.000Z`, `${to}T04:00:00.000Z`];
    if (actionFilter) { clauses.push("a.action = ?"); params.push(actionFilter); }
    if (q) { clauses.push("(a.detail LIKE ? OR a.entity LIKE ? OR a.entity_id LIKE ? OR u.name LIKE ? OR a.action LIKE ?)"); const like = `%${q}%`; params.push(like, like, like, like, like); }
    const where = `WHERE ${clauses.join(" AND ")}`;
    total = (db.prepare(`SELECT COUNT(*) AS n FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ${where}`).get(...params) as { n: number }).n;
    const totalPagesCalc = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const currentPageCalc = Math.min(page, totalPagesCalc);
    const offsetCalc = (currentPageCalc - 1) * PAGE_SIZE;
    rows = db.prepare(`SELECT a.*, u.name AS user_name, u.role AS user_role FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ${where} ORDER BY a.id DESC LIMIT ${PAGE_SIZE} OFFSET ${offsetCalc}`).all(...params) as AuditRow[];
    actionOptions = db.prepare("SELECT DISTINCT action FROM audit_log ORDER BY action").all() as { action: string }[];
    (globalThis as any).__auditTotalPages = totalPagesCalc;
    (globalThis as any).__auditCurrentPage = currentPageCalc;
  }
  const totalPages = (globalThis as any).__auditTotalPages || Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = (globalThis as any).__auditCurrentPage || 1;

  const queryBase = new URLSearchParams();
  if (q) queryBase.set("q", q);
  if (actionFilter) queryBase.set("action", actionFilter);
  if (from !== defaults.from) queryBase.set("from", from);
  if (to !== defaults.to) queryBase.set("to", to);

  function pageHref(p: number) {
    const qs = new URLSearchParams(queryBase);
    qs.set("page", String(p));
    return `/panel/auditoria?${qs.toString()}`;
  }

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Auditoría</h1>
          <p>
            Registro de todas las acciones del panel: quién hizo qué y cuándo. Visible solo para el dueño.
          </p>
        </div>
      </div>

      <div className="flash flash-ok" style={{ marginBottom: 18 }}>
        <ShieldCheck size={18} />
        <span>
          Se registran inicios de sesión, pedidos, cambios de precios y menú, cupones, caja, gastos, inventario,
          usuarios y ajustes. Los registros no se pueden editar desde el panel.
        </span>
      </div>

      <form className="filter-bar" action="/panel/auditoria" method="get">
        <label className="field" style={{ flex: 1, minWidth: 200 }}>
          <span>Buscar</span>
          <input name="q" defaultValue={q} placeholder="Usuario, detalle, entidad…" />
        </label>
        <label className="field">
          <span>Acción</span>
          <select name="action" defaultValue={actionFilter}>
            <option value="">Todas las acciones</option>
            {actionOptions.map((a) => (
              <option key={a.action} value={a.action}>
                {ACTION_LABELS[a.action] ?? a.action}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Desde</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field">
          <span>Hasta</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        <button type="submit" className="btn btn-primary btn-sm">
          <Search size={15} /> Filtrar
        </button>
        {(q || actionFilter) && (
          <Link href="/panel/auditoria" className="btn btn-ghost btn-sm">
            Limpiar
          </Link>
        )}
      </form>

      <section className="card">
        <div className="card-head">
          <h2>
            <ScrollText size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
            Movimientos registrados
          </h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {total} registro(s) · página {currentPage} de {totalPages}
          </span>
        </div>

        {rows.length === 0 ? (
          <p className="empty-note">No hay registros de auditoría para los filtros seleccionados.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Usuario</th>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatDateTimeBo(a.created_at)}</td>
                    <td>
                      {a.user_name ? (
                        <div className="cell-main">
                          <strong>{a.user_name}</strong>
                          {a.user_role && <span>{ROLE_LABELS[a.user_role]}</span>}
                        </div>
                      ) : (
                        <span className="muted">Sistema / público</span>
                      )}
                    </td>
                    <td>
                      <span className={`status-badge ${actionTone(a.action)}`}>
                        {ACTION_LABELS[a.action] ?? a.action}
                      </span>
                    </td>
                    <td>
                      {a.entity ? (
                        <code style={{ fontSize: "0.78rem" }}>
                          {a.entity}
                          {a.entity_id ? `#${a.entity_id}` : ""}
                        </code>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>{a.detail || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="actions-row" style={{ marginTop: 16, justifyContent: "center" }}>
            {currentPage > 1 && (
              <Link href={pageHref(currentPage - 1)} className="btn btn-outline btn-sm">
                ← Anterior
              </Link>
            )}
            <span className="muted" style={{ fontSize: "0.84rem" }}>
              Página {currentPage} de {totalPages}
            </span>
            {currentPage < totalPages && (
              <Link href={pageHref(currentPage + 1)} className="btn btn-outline btn-sm">
                Siguiente →
              </Link>
            )}
          </div>
        )}
      </section>
    </>
  );
}
