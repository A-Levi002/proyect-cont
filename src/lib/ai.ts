import type { FinanceSummary } from "./analytics";
import { formatBs } from "./money";
import { formatDateBo } from "./dates";

export type InsightTone = "good" | "warn" | "bad" | "info";

export type Insight = {
  tone: InsightTone;
  title: string;
  body: string;
  metric?: string;
};

export type AiReport = {
  headline: string;
  intro: string;
  insights: Insight[];
  recommendations: string[];
};

/**
 * Análisis local basado en reglas sobre los datos reales del negocio.
 * No requiere servicios externos ni envía información a terceros.
 */
export function buildAiReport(s: FinanceSummary): AiReport {
  const insights: Insight[] = [];
  const recommendations: string[] = [];
  const prev = s.previous;
  const revenueDelta = prev.revenueCents ? ((s.revenueCents - prev.revenueCents) / prev.revenueCents) * 100 : 0;
  const profitDelta = prev.netProfitCents
    ? ((s.netProfitCents - prev.netProfitCents) / Math.abs(prev.netProfitCents)) * 100
    : 0;

  const headline =
    s.revenueCents === 0
      ? "Todavía no hay ventas en el período"
      : s.netProfitCents > 0
        ? `El período cierra con ${formatBs(s.netProfitCents)} de ganancia neta`
        : `El período cierra con pérdida de ${formatBs(Math.abs(s.netProfitCents))}`;

  const intro =
    s.revenueCents === 0
      ? "Cargá ventas o ampliá el rango de fechas para que el análisis tenga datos."
      : `Entre ${formatDateBo(s.from)} y ${formatDateBo(s.to)} se registraron ${s.ordersCount} pedidos por ${formatBs(
          s.revenueCents
        )}, con un ticket promedio de ${formatBs(s.avgTicketCents)}.`;

  // Tendencia de ventas
  if (prev.revenueCents > 0) {
    const better = s.revenueCents >= prev.revenueCents;
    insights.push({
      tone: better ? "good" : "warn",
      title: better ? "Las ventas crecieron" : "Las ventas bajaron",
      body: `Facturaste ${formatBs(s.revenueCents)} frente a ${formatBs(prev.revenueCents)} del período anterior (${
        revenueDelta >= 0 ? "+" : ""
      }${revenueDelta.toFixed(1)}%).`,
      metric: `${revenueDelta >= 0 ? "+" : ""}${revenueDelta.toFixed(1)}%`,
    });
  } else {
    insights.push({
      tone: "info",
      title: "Primer período con datos",
      body: "No hay un período anterior comparable. A partir de la próxima semana podrás ver la tendencia.",
    });
  }

  // Márgenes
  if (s.revenueCents > 0) {
    const expenseRatio = (s.expensesCents / s.revenueCents) * 100;
    if (s.grossMarginPct >= 45) {
      insights.push({
        tone: "good",
        title: "Buen margen bruto",
        body: `El margen bruto es ${s.grossMarginPct}%. El costo de insumos representa ${formatBs(
          s.cogsCents
        )} de la facturación.`,
        metric: `${s.grossMarginPct}%`,
      });
    } else {
      insights.push({
        tone: "warn",
        title: "Margen bruto ajustado",
        body: `El margen bruto es ${s.grossMarginPct}%. Revisá costos de insumos o el precio de las porciones con menor margen.`,
        metric: `${s.grossMarginPct}%`,
      });
      recommendations.push("Revisá el costo de las porciones con menor margen y ajustá precios de a poco.");
    }
    if (expenseRatio > 25) {
      insights.push({
        tone: "warn",
        title: "Gastos altos frente a las ventas",
        body: `Los gastos operativos son ${formatBs(s.expensesCents)}, el ${expenseRatio.toFixed(
          1
        )}% de la facturación.`,
        metric: `${expenseRatio.toFixed(1)}%`,
      });
      recommendations.push("Priorizá los gastos fijos y negociá precios con proveedores de insumos.");
    }
    if (s.discountCents > 0) {
      const discountRatio = (s.discountCents / s.revenueCents) * 100;
      insights.push({
        tone: discountRatio > 8 ? "warn" : "info",
        title: "Impacto de promociones",
        body: `Los descuentos aplicados suman ${formatBs(s.discountCents)} (${discountRatio.toFixed(
          1
        )}% de la facturación).`,
        metric: formatBs(s.discountCents),
      });
    }
  }

  // Producto estrella
  const top = s.topProducts[0];
  if (top) {
    insights.push({
      tone: "good",
      title: `El más pedido: ${top.name}`,
      body: `Se vendieron ${top.qty} unidades por ${formatBs(top.revenueCents)}, con ${top.marginPct}% de margen.`,
      metric: `${top.qty} u.`,
    });
    recommendations.push(`Mantené siempre disponible ${top.name}: es el producto que más factura.`);
  }

  // Mejor día
  const bestDay = [...s.byDay].sort((a, b) => b.revenueCents - a.revenueCents)[0];
  if (bestDay && bestDay.revenueCents > 0) {
    insights.push({
      tone: "info",
      title: "Mejor día del período",
      body: `El ${formatDateBo(bestDay.date)} se facturaron ${formatBs(bestDay.revenueCents)} en ${
        bestDay.ordersCount
      } pedidos.`,
      metric: formatDateBo(bestDay.date),
    });
    recommendations.push(
      `Reforzá stock y personal los días como el ${formatDateBo(bestDay.date)} para no perder ventas.`
    );
  }

  // Mix de pagos
  const topPayment = s.paymentBreakdown[0];
  if (topPayment) {
    const share = s.revenueCents ? (topPayment.totalCents / s.revenueCents) * 100 : 0;
    insights.push({
      tone: "info",
      title: "Forma de pago preferida",
      body: `El ${topPayment.method} concentra ${share.toFixed(1)}% de la facturación (${formatBs(
        topPayment.totalCents
      )}).`,
    });
    if (topPayment.method === "efectivo" && share > 60) {
      recommendations.push("Tené cambio suficiente en caja: la mayoría de los clientes paga en efectivo.");
    }
  }

  // Delivery
  const deliveryOrders = s.channels.reduce((sum, c) => sum + c.ordersCount, 0);
  if (deliveryOrders > 0) {
    const deliveryShare = s.revenueCents ? (s.deliveryIncomeCents / s.revenueCents) * 100 : 0;
    if (deliveryShare > 0) {
      insights.push({
        tone: "info",
        title: "Ingresos por envío",
        body: `Los envíos aportaron ${formatBs(s.deliveryIncomeCents)} (${deliveryShare.toFixed(
          1
        )}% de la facturación).`,
      });
    }
  }

  // Stock bajo
  if (s.lowStock.length > 0) {
    insights.push({
      tone: "bad",
      title: `${s.lowStock.length} insumo(s) con stock bajo`,
      body: `Reponer: ${s.lowStock
        .slice(0, 5)
        .map((i) => `${i.name} (${i.stock} ${i.unit})`)
        .join(", ")}.`,
      metric: `${s.lowStock.length}`,
    });
    recommendations.push("Generá una lista de compras con los insumos que están por debajo del mínimo.");
  } else {
    insights.push({
      tone: "good",
      title: "Inventario en orden",
      body: "No hay insumos por debajo del stock mínimo. Buen momento para planificar la semana.",
    });
  }

  // Comparación de ganancia
  if (prev.netProfitCents !== 0) {
    insights.push({
      tone: profitDelta >= 0 ? "good" : "warn",
      title: profitDelta >= 0 ? "La ganancia mejoró" : "La ganancia empeoró",
      body: `La ganancia neta pasó de ${formatBs(prev.netProfitCents)} a ${formatBs(
        s.netProfitCents
      )} (${profitDelta >= 0 ? "+" : ""}${profitDelta.toFixed(1)}%).`,
      metric: `${profitDelta >= 0 ? "+" : ""}${profitDelta.toFixed(1)}%`,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push("Seguí registrando ventas y gastos todos los días para mejorar el análisis.");
    recommendations.push("Probá una promo de martes o miércoles para mover los días más flojos.");
  }

  return { headline, intro, insights, recommendations };
}
