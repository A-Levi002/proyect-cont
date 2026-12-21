import type { Metadata } from "next";
import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getFinanceSummary } from "@/lib/analytics";
import { buildAiReport } from "@/lib/ai";
import { formatBs } from "@/lib/money";
import { formatDateBo, lastNDaysRange, todayBolivia } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { Sparkles, ArrowRight, CircleCheck, Info, AlertTriangle, CircleX, TrendingUp } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Análisis inteligente" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const TONE_ICON = {
  good: <CircleCheck size={17} />,
  warn: <AlertTriangle size={17} />,
  bad: <CircleX size={17} />,
  info: <Info size={17} />,
} as const;

const TONE_LABELS = {
  good: "Oportunidad",
  warn: "Atención",
  bad: "Alerta",
  info: "Dato clave",
} as const;

export default async function IaPage({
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
  const report = buildAiReport(summary);

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Análisis inteligente</h1>
          <p>
            Lectura automática de tus ventas, márgenes, stock y hábitos de pago entre {formatDateBo(from)} y{" "}
            {formatDateBo(to)}.
          </p>
        </div>
        <div className="page-actions">
          <Link href="/panel/finanzas" className="btn btn-outline btn-sm">
            Ver finanzas
          </Link>
          <Link href="/panel/reportes" className="btn btn-outline btn-sm">
            Ver reportes <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      <form className="filter-bar" action="/panel/ia" method="get">
        <label className="field">
          <span>Desde</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field">
          <span>Hasta</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        <button type="submit" className="btn btn-primary btn-sm">
          <Sparkles size={15} /> Analizar período
        </button>
        <span className="muted" style={{ fontSize: "0.82rem", marginLeft: "auto" }}>
          Período anterior: {formatDateBo(summary.previous.from)} – {formatDateBo(summary.previous.to)}
        </span>
      </form>

      <section className="ai-hero">
        <span className="eyebrow">
          <Sparkles size={15} /> Diagnóstico del período
        </span>
        <h2>{report.headline}</h2>
        <p>{report.intro}</p>
      </section>

      <div className="kpi-grid">
        <div className="kpi kpi-brand">
          <span className="kpi-label">Ingresos del período</span>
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
          <span className="kpi-hint">Operativos del período</span>
        </div>
        <div className={`kpi ${summary.netProfitCents >= 0 ? "kpi-green" : "kpi-red"}`}>
          <span className="kpi-label">Ganancia neta</span>
          <span className="kpi-value">{formatBs(summary.netProfitCents)}</span>
          <span className="kpi-hint">Margen neto {summary.netMarginPct}%</span>
        </div>
      </div>

      <div className="panel-grid side">
        <section>
          <div className="card-head" style={{ marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>
              <Sparkles size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Hallazgos del análisis
            </h2>
            <span className="muted" style={{ fontSize: "0.82rem" }}>
              {report.insights.length} hallazgo(s)
            </span>
          </div>
          <div className="insight-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {report.insights.map((insight, idx) => (
              <article className={`insight-card tone-${insight.tone}`} key={idx}>
                <div className="insight-top">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                    {TONE_ICON[insight.tone]}
                    {insight.title}
                  </strong>
                  {insight.metric && <span className="insight-metric">{insight.metric}</span>}
                </div>
                <p>{insight.body}</p>
                <span className="muted" style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {TONE_LABELS[insight.tone]}
                </span>
              </article>
            ))}
          </div>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <TrendingUp size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Recomendaciones
            </h2>
            <ul className="rec-list">
              {report.recommendations.map((rec, idx) => (
                <li key={idx}>
                  <CircleCheck size={17} />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2>Cómo se calcula</h2>
            <p className="muted" style={{ fontSize: "0.86rem" }}>
              El análisis corre localmente sobre tu base de datos: compara el período contra el anterior de igual
              duración, calcula márgenes con los costos cargados en el menú y revisa stock, promociones y medios de
              pago. No envía información a servicios externos.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
