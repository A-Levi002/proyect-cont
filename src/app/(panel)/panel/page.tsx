import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getFinanceSummary } from "@/lib/analytics";
import { listOrders } from "@/lib/orders";
import { addDays, dayEndUTC, dayStartUTC, formatDateBo, formatTimeBo, todayBolivia } from "@/lib/dates";
import { formatBs } from "@/lib/money";
import { Flash } from "@/components/panel/Flash";
import { StatusBadge } from "@/components/panel/StatusBadge";
import { RevenueBars } from "@/components/panel/Charts";
import { ROLE_LABELS } from "@/lib/constants";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ClipboardList,
  Package,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
} from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inicio" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const sp = await searchParams;
  const user = await requirePageUser();
  const today = todayBolivia();
  const start = dayStartUTC(today);
  const end = dayEndUTC(today);
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");

  let statusRows: { status: string; n: number }[] = [];
  let todayTotals = { n: 0, total: 0 };
  let activeOrders = 0;
  let pendingPayments = 0;
  let lowStock: { name: string; unit: string; stock: number; minStock: number }[] = [];

  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: todayOrders } = await sb.from("orders").select("status,total_cents,payment_status").gte("created_at", start).lt("created_at", end);
    const tos = (todayOrders || []) as any[];
    const map = new Map<string, number>();
    for (const o of tos) map.set(o.status, (map.get(o.status) || 0) + 1);
    statusRows = Array.from(map.entries()).map(([status, n]) => ({ status, n }));
    todayTotals = { n: tos.length, total: tos.filter(o=>o.status!=="cancelado").reduce((s,o)=>s+Number(o.total_cents||0),0) };
    const { count: activeCount } = await sb.from("orders").select("id", { count: "exact", head: true }).in("status", ["nuevo","preparando","listo","en_camino"]);
    activeOrders = activeCount || 0;
    const { count: pendingCount } = await sb.from("orders").select("id", { count: "exact", head: true }).neq("status","cancelado").eq("payment_status","pendiente");
    pendingPayments = pendingCount || 0;
    const { data: inv } = await sb.from("inventory_items").select("name,unit,stock,min_stock").eq("active",1);
    lowStock = ((inv||[]) as any[]).filter(i=>Number(i.stock)<=Number(i.min_stock)).map(i=>({name:i.name,unit:i.unit,stock:Number(i.stock),minStock:Number(i.min_stock)})).slice(0,5);
  } else {
    const db = getDb();
    statusRows = db.prepare("SELECT status, COUNT(*) AS n FROM orders WHERE created_at >= ? AND created_at < ? GROUP BY status").all(start, end) as { status: string; n: number }[];
    todayTotals = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status != 'cancelado' THEN total_cents ELSE 0 END), 0) AS total FROM orders WHERE created_at >= ? AND created_at < ?`).get(start, end) as { n: number; total: number };
    activeOrders = (db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('nuevo','preparando','listo','en_camino')").get() as { n: number }).n;
    pendingPayments = (db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status != 'cancelado' AND payment_status = 'pendiente'").get() as { n: number }).n;
    lowStock = (db.prepare(`SELECT name, unit, stock, min_stock AS minStock FROM inventory_items WHERE active = 1 AND stock <= min_stock ORDER BY (stock - min_stock), name LIMIT 5`).all() as { name: string; unit: string; stock: number; minStock: number }[]);
  }
  const statusCount = (s: string) => statusRows.find((r) => r.status === s)?.n ?? 0;
  const cancelledToday = statusCount("cancelado");

  const recent = await listOrders({ limit: 6 });
  const isOwner = user.role === "dueno";
  const isAdmin = user.role === "admin";
  const isEmployee = user.role === "empleado";

  const todaySummary = isOwner ? await getFinanceSummary(today, today) : null;
  const last7 = isOwner ? await getFinanceSummary(addDays(today, -6), today) : null;

  const firstName = user.name.split(" ")[0];
  const roleHint = isOwner
    ? "Control del negocio, resultados y seguimiento general."
    : isAdmin
      ? "Gestión del local y revisión de ventas/cancelaciones."
      : "Confirmación de pedidos y cobros. El cliente registra su pedido desde la web.";

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />

      <div className="page-head">
        <div>
          <p className="eyebrow" style={{ marginBottom: 6 }}>{ROLE_LABELS[user.role]}</p>
          <h1>Hola, {firstName}</h1>
          <p>{roleHint} · {formatDateBo(today)}</p>
        </div>
        <div className="page-actions">
          {(isEmployee || isAdmin) && (
            <Link href="/panel/pedidos" className="btn btn-primary btn-sm">
              <ClipboardList size={16} /> {isEmployee ? "Ver pedidos" : "Revisar pedidos"}
            </Link>
          )}
          {isOwner && (
            <Link href="/panel/reportes" className="btn btn-primary btn-sm">
              <BarChart3 size={16} /> Ver reportes
            </Link>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        {isOwner && todaySummary ? (
          <>
            <div className="kpi">
              <span className="kpi-label">Ventas de hoy</span>
              <span className="kpi-value">{formatBs(todaySummary.revenueCents)}</span>
              <span className="kpi-hint">{todaySummary.ordersCount} pedidos · ticket {formatBs(todaySummary.avgTicketCents)}</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Ganancia bruta</span>
              <span className="kpi-value">{formatBs(todaySummary.grossProfitCents)}</span>
              <span className="kpi-hint">Margen {todaySummary.grossMarginPct}%</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Pedidos activos</span>
              <span className="kpi-value">{activeOrders}</span>
              <span className="kpi-hint">{cancelledToday} cancelados hoy</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Ganancia neta</span>
              <span className="kpi-value">{formatBs(todaySummary.netProfitCents)}</span>
              <span className="kpi-hint">Margen neto {todaySummary.netMarginPct}%</span>
            </div>
          </>
        ) : (
          <>
            <div className="kpi">
              <span className="kpi-label">Pedidos de hoy</span>
              <span className="kpi-value">{todayTotals.n}</span>
              <span className="kpi-hint">Ventas del día {formatBs(todayTotals.total)}</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Por atender</span>
              <span className="kpi-value">{activeOrders}</span>
              <span className="kpi-hint">Pedidos activos en cola</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Entregados hoy</span>
              <span className="kpi-value">{statusCount("entregado")}</span>
              <span className="kpi-hint">{statusCount("listo")} listos · {statusCount("preparando")} en preparación</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Cancelados hoy</span>
              <span className="kpi-value">{cancelledToday}</span>
              <span className="kpi-hint">{pendingPayments} con pago pendiente</span>
            </div>
          </>
        )}
      </div>

      <div className="panel-grid side">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>{isEmployee ? "Pedidos para confirmar" : "Resumen de pedidos recientes"}</h2>
              <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, lineHeight: 1.6 }}>
                {isEmployee
                  ? "Confirma el estado y el cobro. No registres pedidos nuevos."
                  : isAdmin
                    ? "Revisión de ventas y cancelaciones. La operación de confirmación la realiza el empleado."
                    : "Vista general de los últimos pedidos del local."}
              </p>
            </div>
            {(isEmployee || isAdmin) && (
              <Link href="/panel/pedidos" className="link-strong" style={{ fontSize: "0.84rem" }}>
                Ver todos <ArrowRight size={13} style={{ display: "inline", verticalAlign: "-2px" }} />
              </Link>
            )}
          </div>
          {recent.length === 0 ? (
            <p className="empty-note">Todavía no hay pedidos.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Hora</th>
                    <th>Estado</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td>
                        {(isEmployee || isAdmin) ? (
                          <Link href={`/panel/pedidos/${o.id}`} className="link-strong">{o.code}</Link>
                        ) : (
                          <span className="link-strong">{o.code}</span>
                        )}
                      </td>
                      <td>{o.customer_name}</td>
                      <td>{formatTimeBo(o.created_at)}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="num">{formatBs(o.total_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>Acciones rápidas</h2>
            <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4, marginBottom: 12, lineHeight: 1.6 }}>
              {isOwner ? "Acceso directo a control y resultados." : isAdmin ? "Gestión del local y revisión operativa." : "Lo esencial para confirmar pedidos."}
            </p>
            <div className="quick-links">
              {(isEmployee || isAdmin) && (
                <Link href="/panel/pedidos" className="quick-link">
                  <ClipboardList size={18} /> {isEmployee ? "Pedidos / Confirmaciones" : "Revisar pedidos"}
                </Link>
              )}
              {isAdmin && (
                <>
                  <Link href="/panel/menu" className="quick-link"><Utensils size={18} /> Menú y precios</Link>
                  <Link href="/panel/inventario" className="quick-link"><Package size={18} /> Inventario</Link>
                  <Link href="/panel/empleados" className="quick-link"><Users size={18} /> Empleados</Link>
                </>
              )}
              {isOwner && (
                <>
                  <Link href="/panel/finanzas" className="quick-link"><TrendingUp size={18} /> Finanzas</Link>
                  <Link href="/panel/reportes" className="quick-link"><BarChart3 size={18} /> Reportes</Link>
                  <Link href="/panel/inventario" className="quick-link"><Package size={18} /> Inventario</Link>
                  <Link href="/panel/empleados" className="quick-link"><Users size={18} /> Personal</Link>
                  <Link href="/panel/ia" className="quick-link"><Sparkles size={18} /> Análisis inteligente</Link>
                </>
              )}
            </div>
            {isEmployee && (
              <p className="field-hint" style={{ marginTop: 14 }}>
                Tu rol es confirmar pedidos y cobros. El cliente registra su pedido desde la web.
              </p>
            )}
          </section>

          {(isOwner || isAdmin) && lowStock.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>Stock bajo</h2>
                <Link href="/panel/inventario" className="link-strong" style={{ fontSize: "0.84rem" }}>Reponer</Link>
              </div>
              <div className="low-stock-list">
                {lowStock.map((item) => (
                  <div key={item.name} className={`low-stock-item ${item.stock > 0 ? "warn" : ""}`}>
                    <span><AlertTriangle size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />{item.name}</span>
                    <strong>{item.stock} {item.unit} / mín. {item.minStock}</strong>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {isOwner && last7 && (
        <section className="card" style={{ marginTop: 18 }}>
          <div className="card-head">
            <div>
              <h2>Ventas de los últimos 7 días</h2>
              <p className="muted" style={{ fontSize: "0.84rem", marginTop: 4 }}>
                Total {formatBs(last7.revenueCents)} · {last7.ordersCount} pedidos
              </p>
            </div>
            <Link href="/panel/finanzas" className="btn btn-outline btn-sm">
              Ver finanzas <ArrowRight size={15} />
            </Link>
          </div>
          <RevenueBars data={last7.byDay} />
        </section>
      )}
    </>
  );
}
