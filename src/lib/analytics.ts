import "server-only";
import { getDb } from "./db";
import { addDays, dayEndUTC, dayStartUTC, daysBetween, todayBolivia } from "./dates";
import { pct } from "./money";

export type DayPoint = {
  date: string;
  revenueCents: number;
  cogsCents: number;
  expensesCents: number;
  ordersCount: number;
};

export type ProductStat = {
  name: string;
  category: string;
  qty: number;
  revenueCents: number;
  cogsCents: number;
  profitCents: number;
  marginPct: number;
};

export type FinanceSummary = {
  from: string;
  to: string;
  revenueCents: number;
  cogsCents: number;
  grossProfitCents: number;
  grossMarginPct: number;
  expensesCents: number;
  netProfitCents: number;
  netMarginPct: number;
  ordersCount: number;
  avgTicketCents: number;
  discountCents: number;
  deliveryIncomeCents: number;
  itemsSold: number;
  byDay: DayPoint[];
  topProducts: ProductStat[];
  byCategory: { category: string; qty: number; revenueCents: number; profitCents: number }[];
  expensesByCategory: { category: string; amountCents: number }[];
  paymentBreakdown: { method: string; ordersCount: number; totalCents: number }[];
  channels: { channel: string; ordersCount: number; totalCents: number }[];
  previous: {
    from: string;
    to: string;
    revenueCents: number;
    expensesCents: number;
    cogsCents: number;
    netProfitCents: number;
    ordersCount: number;
  };
  lowStock: { name: string; unit: string; stock: number; minStock: number }[];
};

function baseTotals(from: string, to: string) {
  const db = getDb();
  const start = dayStartUTC(from);
  const end = dayEndUTC(to);
  const sales = db
    .prepare(
      `SELECT COUNT(*) AS ordersCount,
              COALESCE(SUM(total_cents),0) AS revenueCents,
              COALESCE(SUM(promo_discount_cents + coupon_discount_cents),0) AS discountCents,
              COALESCE(SUM(delivery_cents),0) AS deliveryIncomeCents
       FROM orders
       WHERE status != 'cancelado' AND created_at >= ? AND created_at < ?`
    )
    .get(start, end) as {
    ordersCount: number;
    revenueCents: number;
    discountCents: number;
    deliveryIncomeCents: number;
  };
  const cogs = db
    .prepare(
      `SELECT COALESCE(SUM(oi.unit_cost_cents * oi.qty),0) AS cogsCents,
              COALESCE(SUM(oi.qty),0) AS itemsSold
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ?`
    )
    .get(start, end) as { cogsCents: number; itemsSold: number };
  const exp = db
    .prepare(
      `SELECT COALESCE(SUM(amount_cents),0) AS expensesCents FROM expenses
       WHERE spent_at >= ? AND spent_at <= ?`
    )
    .get(from, to) as { expensesCents: number };
  return { ...sales, ...cogs, ...exp };
}

export function getFinanceSummary(from: string, to: string): FinanceSummary {
  const db = getDb();
  const start = dayStartUTC(from);
  const end = dayEndUTC(to);
  const t = baseTotals(from, to);
  const grossProfit = t.revenueCents - t.cogsCents;
  const netProfit = grossProfit - t.expensesCents;

  const salesByDay = db
    .prepare(
      `SELECT date(created_at, '-4 hours') AS d, COUNT(*) AS ordersCount,
              COALESCE(SUM(total_cents),0) AS revenueCents
       FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ?
       GROUP BY d`
    )
    .all(start, end) as { d: string; ordersCount: number; revenueCents: number }[];
  const cogsByDay = db
    .prepare(
      `SELECT date(o.created_at, '-4 hours') AS d,
              COALESCE(SUM(oi.unit_cost_cents * oi.qty),0) AS cogsCents
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ?
       GROUP BY d`
    )
    .all(start, end) as { d: string; cogsCents: number }[];
  const expByDay = db
    .prepare(
      `SELECT spent_at AS d, COALESCE(SUM(amount_cents),0) AS expensesCents
       FROM expenses WHERE spent_at >= ? AND spent_at <= ? GROUP BY d`
    )
    .all(from, to) as { d: string; expensesCents: number }[];

  const dayMap = new Map<string, DayPoint>();
  for (const d of daysBetween(from, to)) {
    dayMap.set(d, { date: d, revenueCents: 0, cogsCents: 0, expensesCents: 0, ordersCount: 0 });
  }
  for (const r of salesByDay) {
    const p = dayMap.get(r.d);
    if (p) {
      p.revenueCents = r.revenueCents;
      p.ordersCount = r.ordersCount;
    }
  }
  for (const r of cogsByDay) {
    const p = dayMap.get(r.d);
    if (p) p.cogsCents = r.cogsCents;
  }
  for (const r of expByDay) {
    const p = dayMap.get(r.d);
    if (p) p.expensesCents = r.expensesCents;
  }

  const prodRows = db
    .prepare(
      `SELECT oi.name AS name, oi.category AS category, SUM(oi.qty) AS qty,
              SUM(oi.line_total_cents) AS revenueCents,
              SUM(oi.unit_cost_cents * oi.qty) AS cogsCents
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ?
       GROUP BY oi.name, oi.category
       ORDER BY revenueCents DESC`
    )
    .all(start, end) as {
    name: string;
    category: string;
    qty: number;
    revenueCents: number;
    cogsCents: number;
  }[];

  const topProducts: ProductStat[] = prodRows.slice(0, 15).map((r) => {
    const profit = r.revenueCents - r.cogsCents;
    return {
      name: r.name,
      category: r.category,
      qty: r.qty,
      revenueCents: r.revenueCents,
      cogsCents: r.cogsCents,
      profitCents: profit,
      marginPct: pct(profit, r.revenueCents),
    };
  });

  const catMap = new Map<
    string,
    { category: string; qty: number; revenueCents: number; profitCents: number }
  >();
  for (const r of prodRows) {
    const cur = catMap.get(r.category) ?? {
      category: r.category,
      qty: 0,
      revenueCents: 0,
      profitCents: 0,
    };
    cur.qty += r.qty;
    cur.revenueCents += r.revenueCents;
    cur.profitCents += r.revenueCents - r.cogsCents;
    catMap.set(r.category, cur);
  }

  const expensesByCategory = db
    .prepare(
      `SELECT category, SUM(amount_cents) AS amountCents FROM expenses
       WHERE spent_at >= ? AND spent_at <= ? GROUP BY category ORDER BY amountCents DESC`
    )
    .all(from, to) as { category: string; amountCents: number }[];

  const paymentBreakdown = db
    .prepare(
      `SELECT payment_method AS method, COUNT(*) AS ordersCount,
              COALESCE(SUM(total_cents),0) AS totalCents
       FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ?
       GROUP BY payment_method ORDER BY totalCents DESC`
    )
    .all(start, end) as { method: string; ordersCount: number; totalCents: number }[];

  const channels = db
    .prepare(
      `SELECT channel, COUNT(*) AS ordersCount, COALESCE(SUM(total_cents),0) AS totalCents
       FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ?
       GROUP BY channel ORDER BY totalCents DESC`
    )
    .all(start, end) as { channel: string; ordersCount: number; totalCents: number }[];

  const daysCount = daysBetween(from, to).length || 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(from, -daysCount);
  const prev = baseTotals(prevFrom, prevTo);

  const lowStock = db
    .prepare(
      `SELECT name, unit, stock, min_stock AS minStock FROM inventory_items
       WHERE active = 1 AND stock <= min_stock ORDER BY (stock - min_stock), name`
    )
    .all() as { name: string; unit: string; stock: number; minStock: number }[];

  return {
    from,
    to,
    revenueCents: t.revenueCents,
    cogsCents: t.cogsCents,
    grossProfitCents: grossProfit,
    grossMarginPct: pct(grossProfit, t.revenueCents),
    expensesCents: t.expensesCents,
    netProfitCents: netProfit,
    netMarginPct: pct(netProfit, t.revenueCents),
    ordersCount: t.ordersCount,
    avgTicketCents: t.ordersCount ? Math.round(t.revenueCents / t.ordersCount) : 0,
    discountCents: t.discountCents,
    deliveryIncomeCents: t.deliveryIncomeCents,
    itemsSold: t.itemsSold,
    byDay: [...dayMap.values()],
    topProducts,
    byCategory: [...catMap.values()].sort((a, b) => b.revenueCents - a.revenueCents),
    expensesByCategory,
    paymentBreakdown,
    channels,
    previous: {
      from: prevFrom,
      to: prevTo,
      revenueCents: prev.revenueCents,
      expensesCents: prev.expensesCents,
      cogsCents: prev.cogsCents,
      netProfitCents: prev.revenueCents - prev.cogsCents - prev.expensesCents,
      ordersCount: prev.ordersCount,
    },
    lowStock,
  };
}

export function getDashboard(from: string, to: string) {
  const s = getFinanceSummary(from, to);
  return {
    revenueCents: s.revenueCents,
    grossProfitCents: s.grossProfitCents,
    expensesCents: s.expensesCents,
    netProfitCents: s.netProfitCents,
    netMarginPct: s.netMarginPct,
    ordersCount: s.ordersCount,
    avgTicketCents: s.avgTicketCents,
  };
}

export function getTodayRange(): { from: string; to: string } {
  const today = todayBolivia();
  return { from: today, to: today };
}

export function getMonthRange(): { from: string; to: string } {
  const today = todayBolivia();
  const [y, m] = today.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from, to: `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}` };
}
