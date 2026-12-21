import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getFinanceSummary } from "@/lib/analytics";
import { getDeliveryFeeCents } from "@/lib/orders";
import { addExpenseAction, deleteExpenseAction } from "@/app/actions/panel-cash";
import { EXPENSE_CATEGORIES, type PaymentMethod } from "@/lib/constants";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatBs, pct } from "@/lib/money";
import { addDays, formatDateBo, lastNDaysRange, todayBolivia } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { HBars, MiniStat, RevenueBars } from "@/components/panel/Charts";
import {
  ArrowRight,
  Banknote,
  Calendar,
  Download,
  Plus,
  Receipt,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
} from "@/components/icons";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Finanzas" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function comparison(current: number, previous: number) {
  if (!previous) return null;
  const delta = ((current - previous) / Math.abs(previous)) * 100;
  return { delta, up: delta >= 0 };
}

function Delta({ current, previous }: { current: number; previous: number }) {
  const c = comparison(current, previous);
  if (!c) return null;
  return (
    <span className={`comparison ${c.up ? "up" : "down"}`}>
      {c.up ? "+" : ""}
      {c.delta.toFixed(1)}% vs. período anterior
    </span>
  );
}

export default async function FinanzasPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string; from?: string; to?: string }>;
}) {
  await requirePageUser(["dueno"]);
  const sp = await searchParams;
  const defaults = lastNDaysRange(30);
  let from = sp.from && DATE_RE.test(sp.from) ? sp.from : defaults.from;
  let to = sp.to && DATE_RE.test(sp.to) ? sp.to : todayBolivia();
  if (from > to) [from, to] = [to, from];

  const summary = await getFinanceSummary(from, to);
  const deliveryFee = await getDeliveryFeeCents();
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");

  let expenses: { id: number; category: string; amount_cents: number; description: string; spent_at: string; user_name: string | null; }[] = [];
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data } = await sb.from("expenses").select("*, users(name)").gte("spent_at", from).lte("spent_at", to).order("spent_at",{ascending:false}).order("id",{ascending:false});
    expenses = ((data||[]) as any[]).map((e:any)=>({ ...e, user_name: e.users?.name ?? null }));
  } else {
    const db = getDb();
    expenses = db.prepare(`SELECT e.*, u.name AS user_name FROM expenses e
       LEFT JOIN users u ON u.id = e.user_id
       WHERE e.spent_at >= ? AND e.spent_at <= ? ORDER BY e.spent_at DESC, e.id DESC`).all(from, to) as any;
  }

  const quickRanges = [
    { label: "Hoy", from: todayBolivia(), to: todayBolivia() },
    { label: "Últimos 7 días", ...lastNDaysRange(7) },
    { label: "Últimos 30 días", ...lastNDaysRange(30) },
    {
      label: "Mes actual",
      from: `${todayBolivia().slice(0, 7)}-01`,
      to: todayBolivia(),
    },
  ];

  const topProducts = summary.topProducts.slice(0, 8);
  const cogsRatio = summary.revenueCents ? pct(summary.cogsCents, summary.revenueCents) : 0;
  const expensesRatio = summary.revenueCents ? pct(summary.expensesCents, summary.revenueCents) : 0;

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Finanzas</h1>
          <p>
            Ingresos, costos, gastos y rentabilidad entre {formatDateBo(from)} y {formatDateBo(to)}. Solo visible
            para el dueño.
          </p>
        </div>
        <div className="page-actions">
          <a
            href={`/api/panel/reportes/export?tipo=ventas&from=${from}&to=${to}`}
            className="btn btn-outline btn-sm"
          >
            <Download size={15} /> Ventas CSV
          </a>
          <a
            href={`/api/panel/reportes/export?tipo=gastos&from=${from}&to=${to}`}
            className="btn btn-outline btn-sm"
          >
            <Download size={15} /> Gastos CSV
          </a>
        </div>
      </div>

      <form className="filter-bar" action="/panel/finanzas" method="get">
        <label className="field">
          <span>Desde</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field">
          <span>Hasta</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        <button type="submit" className="btn btn-primary btn-sm">
          <Calendar size={15} /> Aplicar
        </button>
        <div className="actions-row" style={{ marginLeft: "auto" }}>
          {quickRanges.map((r) => (
            <Link
              key={r.label}
              href={`/panel/finanzas?from=${r.from}&to=${r.to}`}
              className={`filter-tab ${from === r.from && to === r.to ? "is-active" : ""}`}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </form>

      <div className="kpi-grid">
        <div className="kpi kpi-brand">
          <span className="kpi-label">Ingresos</span>
          <span className="kpi-value">{formatBs(summary.revenueCents)}</span>
          <span className="kpi-hint">
            {summary.ordersCount} pedidos · ticket {formatBs(summary.avgTicketCents)}
          </span>
          <Delta current={summary.revenueCents} previous={summary.previous.revenueCents} />
        </div>
        <div className="kpi kpi-green">
          <span className="kpi-label">Ganancia bruta</span>
          <span className="kpi-value">{formatBs(summary.grossProfitCents)}</span>
          <span className="kpi-hint">
            Margen {summary.grossMarginPct}% · costo {formatBs(summary.cogsCents)} ({cogsRatio}%)
          </span>
        </div>
        <div className="kpi kpi-red">
          <span className="kpi-label">Gastos operativos</span>
          <span className="kpi-value">{formatBs(summary.expensesCents)}</span>
          <span className="kpi-hint">{expensesRatio}% de los ingresos</span>
          <Delta current={summary.expensesCents} previous={summary.previous.expensesCents} />
        </div>
        <div className={`kpi ${summary.netProfitCents >= 0 ? "kpi-green" : "kpi-red"}`}>
          <span className="kpi-label">Ganancia neta</span>
          <span className="kpi-value">{formatBs(summary.netProfitCents)}</span>
          <span className="kpi-hint">Margen neto {summary.netMarginPct}%</span>
          <Delta current={summary.netProfitCents} previous={summary.previous.netProfitCents} />
        </div>
      </div>

      <div className="kpi-grid">
        <MiniStat
          label="Descuentos aplicados"
          value={formatBs(summary.discountCents)}
          hint={`${summary.revenueCents ? pct(summary.discountCents, summary.revenueCents) : 0}% de los ingresos`}
          tone="amber"
        />
        <MiniStat
          label="Ingresos por envío"
          value={formatBs(summary.deliveryIncomeCents)}
          hint={`Envío estándar ${formatBs(deliveryFee)}`}
          tone="brand"
        />
        <MiniStat
          label="Unidades vendidas"
          value={String(summary.itemsSold)}
          hint={`${summary.topProducts.length} productos distintos`}
          tone="green"
        />
        <MiniStat
          label="Gastos registrados"
          value={String(expenses.length)}
          hint="En el período seleccionado"
          tone="amber"
        />
      </div>

      <div className="panel-grid side">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Ingresos por día</h2>
              <p className="muted" style={{ fontSize: "0.82rem" }}>
                Pedidos no cancelados · {summary.byDay.length} día(s)
              </p>
            </div>
            <Link href="/panel/reportes" className="link-strong" style={{ fontSize: "0.84rem" }}>
              Ver reportes <ArrowRight size={13} style={{ display: "inline", verticalAlign: "-2px" }} />
            </Link>
          </div>
          <RevenueBars data={summary.byDay} />
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Gastos por categoría</h2>
          </div>
          <HBars
            items={summary.expensesByCategory.map((e) => ({
              label: e.category,
              valueCents: e.amountCents,
              sub: `${summary.expensesCents ? pct(e.amountCents, summary.expensesCents) : 0}%`,
            }))}
            emptyLabel="No hay gastos registrados en el período."
          />
        </section>
      </div>

      <div className="panel-grid side">
        <section className="card">
          <div className="card-head">
            <h2>
              <TrendingUp size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Productos más rentables
            </h2>
          </div>
          {topProducts.length === 0 ? (
            <p className="empty-note">No hay ventas en el período.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className="num">Cant.</th>
                    <th className="num">Ingresos</th>
                    <th className="num">Costo</th>
                    <th className="num">Ganancia</th>
                    <th className="num">Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((p) => (
                    <tr key={p.name}>
                      <td>
                        <div className="cell-main">
                          <strong>{p.name}</strong>
                          <span>{p.category}</span>
                        </div>
                      </td>
                      <td className="num">{p.qty}</td>
                      <td className="num">{formatBs(p.revenueCents)}</td>
                      <td className="num">{formatBs(p.cogsCents)}</td>
                      <td className="num" style={{ fontWeight: 700 }}>
                        {formatBs(p.profitCents)}
                      </td>
                      <td className="num">{p.marginPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <Banknote size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Formas de pago
            </h2>
            <HBars
              items={summary.paymentBreakdown.map((p) => ({
                label: PAYMENT_METHOD_LABELS[p.method as PaymentMethod] ?? p.method,
                valueCents: p.totalCents,
                sub: `${p.ordersCount} pedidos`,
              }))}
              emptyLabel="Sin pagos en el período."
            />
          </section>

          <section className="card">
            <h2>
              <Truck size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Canales de venta
            </h2>
            <HBars
              items={summary.channels.map((c) => ({
                label: c.channel === "web" ? "Sitio web" : c.channel === "whatsapp" ? "WhatsApp" : "Mostrador",
                valueCents: c.totalCents,
                sub: `${c.ordersCount} pedidos`,
              }))}
              emptyLabel="Sin ventas en el período."
            />
          </section>
        </div>
      </div>

      <div className="panel-grid side">
        <section className="card">
          <div className="card-head">
            <h2>
              <Receipt size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Gastos del período
            </h2>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              {expenses.length} registro(s) · {formatBs(summary.expensesCents)}
            </span>
          </div>
          {expenses.length === 0 ? (
            <p className="empty-note">No hay gastos registrados entre {formatDateBo(from)} y {formatDateBo(to)}.</p>
          ) : (
            <div className="expense-list">
              {expenses.map((e) => (
                <div className="expense-item" key={e.id}>
                  <div className="expense-item-info">
                    <strong>
                      {e.category} · {e.description}
                    </strong>
                    <span>
                      {formatDateBo(e.spent_at)}
                      {e.user_name ? ` · registró ${e.user_name}` : ""}
                    </span>
                  </div>
                  <div className="actions-row">
                    <span className="expense-amount">−{formatBs(e.amount_cents)}</span>
                    <form action={deleteExpenseAction} className="inline-form">
                      <input type="hidden" name="id" value={e.id} />
                      <input type="hidden" name="redirectTo" value={`/panel/finanzas?from=${from}&to=${to}`} />
                      <ConfirmButton
                        message={`¿Eliminar el gasto «${e.description}» de ${formatBs(e.amount_cents)}?`}
                        className="icon-button icon-button-sm"
                        title="Eliminar gasto"
                      >
                        <Trash2 size={15} />
                      </ConfirmButton>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2>
            <Plus size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
            Registrar gasto
          </h2>
          <form action={addExpenseAction} className="form-grid">
            <input type="hidden" name="redirectTo" value={`/panel/finanzas?from=${from}&to=${to}`} />
            <div className="form-grid two">
              <label className="field">
                <span>Categoría</span>
                <select name="category" defaultValue="Insumos">
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Monto (Bs) *</span>
                <input name="amount" type="number" step="0.01" min="0.01" required placeholder="0.00" />
              </label>
            </div>
            <label className="field">
              <span>Descripción *</span>
              <input name="description" required placeholder="Ej. Compra de papa y aceite" />
            </label>
            <label className="field">
              <span>Fecha</span>
              <input name="spent_at" type="date" defaultValue={to || todayBolivia()} max={todayBolivia()} required />
            </label>
            <button type="submit" className="btn btn-primary">
              Guardar gasto
            </button>
          </form>
          <p className="field-hint" style={{ marginTop: 12 }}>
            <Tag size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
            Los gastos se descuentan de la ganancia bruta para calcular la ganancia neta. Solo el dueño puede
            eliminarlos.
          </p>
        </section>
      </div>
    </>
  );
}
