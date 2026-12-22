import { formatBs } from "@/lib/money";
import { formatDateBo } from "@/lib/dates";

export function RevenueBars({
  data,
}: {
  data: { date: string; revenueCents: number; ordersCount: number }[];
}) {
  if (!data.length) return <p className="muted">Sin datos en el período.</p>;
  const max = Math.max(...data.map((d) => d.revenueCents), 1);
  const compact = data.length > 12;
  const veryCompact = data.length > 20;
  return (
    <div className="bars-chart" role="img" aria-label="Ventas por día">
      {data.map((d, index) => {
        const height = Math.max(2, Math.round((d.revenueCents / max) * 100));
        const showLabel = !compact || (veryCompact ? index % 5 === 0 || index === data.length - 1 : index % 3 === 0 || index === data.length - 1);
        return (
          <div className="bar-col" key={d.date} title={`${formatDateBo(d.date)} · ${formatBs(d.revenueCents)} · ${d.ordersCount} pedidos`}>
            <div className="bar-track">
              <div
                className={`bar-fill ${d.revenueCents === 0 ? "is-zero" : ""}`}
                style={{ height: `${height}%` }}
              />
            </div>
            <span className="bar-label" style={{ visibility: showLabel ? "visible" : "hidden" }}>{formatDateBo(d.date).slice(0, 5)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function HBars({
  items,
  emptyLabel = "Sin datos para mostrar.",
}: {
  items: { label: string; valueCents: number; sub?: string }[];
  emptyLabel?: string;
}) {
  if (!items.length) return <p className="muted">{emptyLabel}</p>;
  const max = Math.max(...items.map((i) => i.valueCents), 1);
  return (
    <div className="hbar-list">
      {items.map((item) => (
        <div className="hbar-item" key={item.label}>
          <div className="hbar-head">
            <span className="hbar-label">{item.label}</span>
            <span className="hbar-value">
              {formatBs(item.valueCents)}
              {item.sub ? <em> · {item.sub}</em> : null}
            </span>
          </div>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: `${Math.max(2, (item.valueCents / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MiniStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "brand" | "green" | "amber" | "red";
}) {
  return (
    <div className={`kpi ${tone ? `kpi-${tone}` : ""}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  );
}
