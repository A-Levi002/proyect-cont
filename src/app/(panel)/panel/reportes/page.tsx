import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getFinanceSummary } from "@/lib/analytics";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/constants";
import { formatBs, pct } from "@/lib/money";
import { formatDateBo, lastNDaysRange, todayBolivia } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { PrintButton } from "@/components/panel/PrintButton";
import { HBars, MiniStat, RevenueBars } from "@/components/panel/Charts";
import { Calendar, Download, ClipboardList, Info } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reportes" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportesPage({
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
  const exportQuery = `from=${from}&to=${to}`;

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head no-print">
        <div>
          <h1>Reportes</h1>
          <p>
            Resumen ejecutivo del negocio entre {formatDateBo(from)} y {formatDateBo(to)}. Exportá a CSV o imprimí el
            informe.
          </p>
        </div>
        <div className="page-actions">
          <PrintButton label="Imprimir reporte" />
          <a href={`/api/panel/reportes/export?tipo=ventas&${exportQuery}`} className="btn btn-outline btn-sm">
            <Download size={15} /> Ventas CSV
          </a>
          <a href={`/api/panel/reportes/export?tipo=gastos&${exportQuery}`} className="btn btn-outline btn-sm">
            <Download size={15} /> Gastos CSV
          </a>
          <a href={`/api/panel/reportes/export?tipo=productos&${exportQuery}`} className="btn btn-outline btn-sm">
            <Download size={15} /> Productos CSV
          </a>
        </div>
      </div>

      <form className="filter-bar no-print" action="/panel/reportes" method="get">
        <label className="field">
          <span>Desde</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field">
          <span>Hasta</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        <button type="submit" className="btn btn-primary btn-sm">
          <Calendar size={15} /> Generar reporte
        </button>
        <span className="muted" style={{ fontSize: "0.82rem", marginLeft: "auto" }}>
          <Info size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
          Período anterior comparable: {formatDateBo(summary.previous.from)} – {formatDateBo(summary.previous.to)}
        </span>
      </form>

      <div className="flash flash-ok no-print" style={{ marginBottom: 18 }}>
        <ClipboardList size={18} />
        <span>
          Los CSV incluyen el detalle completo del período y se descargan con codificación UTF-8 para abrir en
          Excel o Google Sheets. Solo el dueño puede exportarlos.
        </span>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <div>
            <h2>Resumen ejecutivo</h2>
            <p className="muted" style={{ fontSize: "0.82rem" }}>
              Ventas, costos y rentabilidad entre {formatDateBo(from)} y {formatDateBo(to)}
            </p>
          </div>
          <Link href="/panel/finanzas" className="link-strong no-print" style={{ fontSize: "0.84rem" }}>
            Ir a Finanzas
          </Link>
        </div>
        <div className="kpi-grid" style={{ marginBottom: 0 }}>
          <div className="kpi kpi-brand">
            <span className="kpi-label">Ingresos</span>
            <span className="kpi-value">{formatBs(summary.revenueCents)}</span>
            <span className="kpi-hint">{summary.ordersCount} pedidos</span>
          </div>
          <div className="kpi kpi-green">
            <span className="kpi-label">Ganancia bruta</span>
            <span className="kpi-value">{formatBs(summary.grossProfitCents)}</span>
            <span className="kpi-hint">Margen {summary.grossMarginPct}%</span>
          </div>
          <div className="kpi kpi-red">
            <span className="kpi-label">Gastos</span>
            <span className="kpi-value">{formatBs(summary.expensesCents)}</span>
            <span className="kpi-hint">
              {summary.revenueCents ? pct(summary.expensesCents, summary.revenueCents) : 0}% de ingresos
            </span>
          </div>
          <div className={`kpi ${summary.netProfitCents >= 0 ? "kpi-green" : "kpi-red"}`}>
            <span className="kpi-label">Ganancia neta</span>
            <span className="kpi-value">{formatBs(summary.netProfitCents)}</span>
            <span className="kpi-hint">Margen neto {summary.netMarginPct}%</span>
          </div>
        </div>
      </section>

      <div className="kpi-grid">
        <MiniStat label="Ticket promedio" value={formatBs(summary.avgTicketCents)} tone="brand" />
        <MiniStat
          label="Costo de mercadería"
          value={formatBs(summary.cogsCents)}
          hint={`${summary.revenueCents ? pct(summary.cogsCents, summary.revenueCents) : 0}% de ingresos`}
          tone="amber"
        />
        <MiniStat
          label="Descuentos y cupones"
          value={formatBs(summary.discountCents)}
          hint={`${summary.revenueCents ? pct(summary.discountCents, summary.revenueCents) : 0}% de ingresos`}
          tone="amber"
        />
        <MiniStat
          label="Unidades vendidas"
          value={String(summary.itemsSold)}
          hint={`Ingresos por envío ${formatBs(summary.deliveryIncomeCents)}`}
          tone="green"
        />
      </div>

      <div className="panel-grid side">
        <section className="card">
          <h2>Evolución diaria de ingresos</h2>
          <RevenueBars data={summary.byDay} />
        </section>

        <section className="card">
          <h2>Ventas por categoría</h2>
          <HBars
            items={summary.byCategory.map((c) => ({
              label: CATEGORY_LABELS[c.category as ProductCategory] ?? c.category,
              valueCents: c.revenueCents,
              sub: `${c.qty} u. · ganancia ${formatBs(c.profitCents)}`,
            }))}
            emptyLabel="Sin ventas en el período."
          />
        </section>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Detalle por producto</h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {summary.topProducts.length} producto(s) con ventas
          </span>
        </div>
        {summary.topProducts.length === 0 ? (
          <p className="empty-note">No hay productos vendidos en el período seleccionado.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Categoría</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Ingresos</th>
                  <th className="num">Costo</th>
                  <th className="num">Ganancia</th>
                  <th className="num">Margen</th>
                  <th className="num">% del total</th>
                </tr>
              </thead>
              <tbody>
                {summary.topProducts.map((p) => (
                  <tr key={p.name}>
                    <td>
                      <strong style={{ fontFamily: "var(--font-display)" }}>{p.name}</strong>
                    </td>
                    <td>{CATEGORY_LABELS[p.category as ProductCategory] ?? p.category}</td>
                    <td className="num">{p.qty}</td>
                    <td className="num">{formatBs(p.revenueCents)}</td>
                    <td className="num">{formatBs(p.cogsCents)}</td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      {formatBs(p.profitCents)}
                    </td>
                    <td className="num">{p.marginPct}%</td>
                    <td className="num">
                      {summary.revenueCents ? pct(p.revenueCents, summary.revenueCents) : 0}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="panel-grid three">
        <section className="card">
          <h2>Gastos por categoría</h2>
          <HBars
            items={summary.expensesByCategory.map((e) => ({
              label: e.category,
              valueCents: e.amountCents,
              sub: `${summary.expensesCents ? pct(e.amountCents, summary.expensesCents) : 0}%`,
            }))}
            emptyLabel="Sin gastos en el período."
          />
        </section>

        <section className="card">
          <h2>Formas de pago</h2>
          <HBars
            items={summary.paymentBreakdown.map((p) => ({
              label: p.method,
              valueCents: p.totalCents,
              sub: `${p.ordersCount} pedidos`,
            }))}
            emptyLabel="Sin pagos en el período."
          />
        </section>

        <section className="card">
          <h2>Canales de venta</h2>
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
    </>
  );
}
