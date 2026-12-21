import "server-only";
import { getDb } from "./db";
import { hasSupabase, getSupabase } from "./supabase";
import { addDays, dayEndUTC, dayStartUTC, daysBetween } from "./dates";
import { pct } from "./money";

export type DayPoint = { date: string; revenueCents: number; cogsCents: number; expensesCents: number; ordersCount: number; };
export type ProductStat = { name: string; category: string; qty: number; revenueCents: number; cogsCents: number; profitCents: number; marginPct: number; };
export type FinanceSummary = {
  from: string; to: string; revenueCents: number; cogsCents: number; grossProfitCents: number; grossMarginPct: number;
  expensesCents: number; netProfitCents: number; netMarginPct: number; ordersCount: number; avgTicketCents: number;
  discountCents: number; deliveryIncomeCents: number; itemsSold: number; byDay: DayPoint[]; topProducts: ProductStat[];
  byCategory: { category: string; qty: number; revenueCents: number; profitCents: number }[];
  expensesByCategory: { category: string; amountCents: number }[];
  paymentBreakdown: { method: string; ordersCount: number; totalCents: number }[];
  channels: { channel: string; ordersCount: number; totalCents: number }[];
  previous: { from: string; to: string; revenueCents: number; expensesCents: number; cogsCents: number; netProfitCents: number; ordersCount: number; };
  lowStock: { name: string; unit: string; stock: number; minStock: number }[];
};

function n(v: any) { const x = Number(v); return Number.isFinite(x) ? x : 0; }

function baseTotalsSqlite(from: string, to: string) {
  const db = getDb();
  const start = dayStartUTC(from); const end = dayEndUTC(to);
  const sales = db.prepare(`SELECT COUNT(*) AS ordersCount, COALESCE(SUM(total_cents),0) AS revenueCents, COALESCE(SUM(promo_discount_cents + coupon_discount_cents),0) AS discountCents, COALESCE(SUM(delivery_cents),0) AS deliveryIncomeCents FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ?`).get(start, end) as any;
  const cogs = db.prepare(`SELECT COALESCE(SUM(oi.unit_cost_cents * oi.qty),0) AS cogsCents, COALESCE(SUM(oi.qty),0) AS itemsSold FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ?`).get(start, end) as any;
  const exp = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS expensesCents FROM expenses WHERE spent_at >= ? AND spent_at <= ?`).get(from, to) as any;
  return { ...sales, ...cogs, ...exp };
}

async function baseTotalsSb(from: string, to: string) {
  const sb = getSupabase();
  const start = dayStartUTC(from); const end = dayEndUTC(to);
  const { data: orders } = await sb.from("orders").select("id,total_cents,promo_discount_cents,coupon_discount_cents,delivery_cents,status,created_at").neq("status","cancelado").gte("created_at", start).lt("created_at", end);
  const os = (orders||[]) as any[];
  const ids = os.map(o=>o.id);
  let cogsCents=0, itemsSold=0;
  if (ids.length) {
    const { data: items } = await sb.from("order_items").select("qty,unit_cost_cents,order_id").in("order_id", ids);
    for (const it of (items||[]) as any[]) { cogsCents += n(it.unit_cost_cents)*n(it.qty); itemsSold += n(it.qty); }
  }
  const { data: exps } = await sb.from("expenses").select("amount_cents,spent_at,category").gte("spent_at", from).lte("spent_at", to);
  const expensesCents = ((exps||[]) as any[]).reduce((s,e)=>s+n(e.amount_cents),0);
  return {
    ordersCount: os.length,
    revenueCents: os.reduce((s,o)=>s+n(o.total_cents),0),
    discountCents: os.reduce((s,o)=>s+n(o.promo_discount_cents)+n(o.coupon_discount_cents),0),
    deliveryIncomeCents: os.reduce((s,o)=>s+n(o.delivery_cents),0),
    cogsCents, itemsSold, expensesCents,
    _orders: os, _expenses: (exps||[]) as any[],
  };
}

export async function getFinanceSummary(from: string, to: string): Promise<FinanceSummary> {
  const daysCount = daysBetween(from, to).length || 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(from, -daysCount);

  if (hasSupabase()) {
    const sb = getSupabase();
    const start = dayStartUTC(from); const end = dayEndUTC(to);
    const t = await baseTotalsSb(from, to);
    const grossProfit = t.revenueCents - t.cogsCents;
    const netProfit = grossProfit - t.expensesCents;
    // day buckets
    const dayMap = new Map<string, DayPoint>();
    for (const d of daysBetween(from, to)) dayMap.set(d, { date:d, revenueCents:0,cogsCents:0,expensesCents:0,ordersCount:0 });
    for (const o of (t as any)._orders as any[]) {
      const d = new Date(new Date(o.created_at).getTime() - 4*3600*1000).toISOString().slice(0,10);
      const p = dayMap.get(d); if (p){ p.revenueCents+=n(o.total_cents); p.ordersCount+=1; }
    }
    // cogs by day & product stats
    const ids = ((t as any)._orders as any[]).map(o=>o.id);
    let itemRows: any[] = [];
    if (ids.length) {
      const { data: items } = await sb.from("order_items").select("order_id,name,category,qty,line_total_cents,unit_cost_cents").in("order_id", ids);
      itemRows = (items||[]) as any[];
      // map order date
      const dateByOrder = new Map<number,string>();
      for (const o of (t as any)._orders as any[]) dateByOrder.set(o.id, new Date(new Date(o.created_at).getTime() - 4*3600*1000).toISOString().slice(0,10));
      for (const it of itemRows) { const d = dateByOrder.get(it.order_id); const p = d?dayMap.get(d):null; if(p) p.cogsCents += n(it.unit_cost_cents)*n(it.qty); }
    }
    for (const e of (t as any)._expenses as any[]) { const p = dayMap.get(String(e.spent_at).slice(0,10)); if(p) p.expensesCents += n(e.amount_cents); }

    const prodMap = new Map<string, any>();
    for (const r of itemRows) {
      const k = r.name+"||"+r.category; const cur = prodMap.get(k)||{name:r.name,category:r.category,qty:0,revenueCents:0,cogsCents:0};
      cur.qty+=n(r.qty); cur.revenueCents+=n(r.line_total_cents); cur.cogsCents+=n(r.unit_cost_cents)*n(r.qty); prodMap.set(k,cur);
    }
    const topProducts: ProductStat[] = Array.from(prodMap.values()).sort((a,b)=>b.revenueCents-a.revenueCents).slice(0,15).map((r:any)=>{const profit=r.revenueCents-r.cogsCents; return {...r, profitCents:profit, marginPct:pct(profit,r.revenueCents)};});
    const catMap = new Map<string, any>();
    for (const r of prodMap.values()) { const cur = catMap.get(r.category)||{category:r.category,qty:0,revenueCents:0,profitCents:0}; cur.qty+=r.qty; cur.revenueCents+=r.revenueCents; cur.profitCents+=r.revenueCents-r.cogsCents; catMap.set(r.category,cur); }
    const expCat = new Map<string, number>();
    for (const e of (t as any)._expenses as any[]) expCat.set(e.category, (expCat.get(e.category)||0)+n(e.amount_cents));
    const expensesByCategory = Array.from(expCat.entries()).map(([category,amountCents])=>({category,amountCents})).sort((a,b)=>b.amountCents-a.amountCents);

    const payMap = new Map<string, any>();
    const chMap = new Map<string, any>();
    for (const o of (t as any)._orders as any[]) {
      const pm = o.payment_method||'otro'; const p=payMap.get(pm)||{method:pm,ordersCount:0,totalCents:0}; p.ordersCount++; p.totalCents+=n(o.total_cents); payMap.set(pm,p);
      const ch=o.channel||'web'; const c=chMap.get(ch)||{channel:ch,ordersCount:0,totalCents:0}; c.ordersCount++; c.totalCents+=n(o.total_cents); chMap.set(ch,c);
    }
    const prev = await baseTotalsSb(prevFrom, prevTo);
    const prevGross = prev.revenueCents - prev.cogsCents;
    const { data: low } = await sb.from("inventory_items").select("name,unit,stock,min_stock").eq("active",1);
    const lowStock = ((low||[]) as any[]).filter(i=>n(i.stock)<=n(i.min_stock)).map(i=>({name:i.name,unit:i.unit,stock:n(i.stock),minStock:n(i.min_stock)})).slice(0,8);
    return {
      from,to, revenueCents:t.revenueCents, cogsCents:t.cogsCents, grossProfitCents:grossProfit, grossMarginPct:pct(grossProfit,t.revenueCents),
      expensesCents:t.expensesCents, netProfitCents:netProfit, netMarginPct:pct(netProfit,t.revenueCents),
      ordersCount:t.ordersCount, avgTicketCents:t.ordersCount?Math.round(t.revenueCents/t.ordersCount):0,
      discountCents:t.discountCents, deliveryIncomeCents:t.deliveryIncomeCents, itemsSold:t.itemsSold,
      byDay:Array.from(dayMap.values()), topProducts, byCategory:Array.from(catMap.values()),
      expensesByCategory, paymentBreakdown:Array.from(payMap.values()), channels:Array.from(chMap.values()),
      previous:{from:prevFrom,to:prevTo,revenueCents:prev.revenueCents,expensesCents:prev.expensesCents,cogsCents:prev.cogsCents,netProfitCents:prevGross-prev.expensesCents,ordersCount:prev.ordersCount},
      lowStock,
    };
  }

  // sqlite
  const db = getDb(); const start = dayStartUTC(from); const end = dayEndUTC(to);
  const t = baseTotalsSqlite(from, to);
  const grossProfit = t.revenueCents - t.cogsCents; const netProfit = grossProfit - t.expensesCents;
  const salesByDay = db.prepare(`SELECT date(created_at, '-4 hours') AS d, COUNT(*) AS ordersCount, COALESCE(SUM(total_cents),0) AS revenueCents FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ? GROUP BY d`).all(start, end) as any[];
  const cogsByDay = db.prepare(`SELECT date(o.created_at, '-4 hours') AS d, COALESCE(SUM(oi.unit_cost_cents * oi.qty),0) AS cogsCents FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ? GROUP BY d`).all(start, end) as any[];
  const expByDay = db.prepare(`SELECT spent_at AS d, COALESCE(SUM(amount_cents),0) AS expensesCents FROM expenses WHERE spent_at >= ? AND spent_at <= ? GROUP BY d`).all(from, to) as any[];
  const dayMap = new Map<string, DayPoint>();
  for (const d of daysBetween(from, to)) dayMap.set(d, { date:d, revenueCents:0,cogsCents:0,expensesCents:0,ordersCount:0 });
  for (const r of salesByDay){ const p=dayMap.get(r.d); if(p){p.revenueCents=r.revenueCents; p.ordersCount=r.ordersCount;} }
  for (const r of cogsByDay){ const p=dayMap.get(r.d); if(p) p.cogsCents=r.cogsCents; }
  for (const r of expByDay){ const p=dayMap.get(r.d); if(p) p.expensesCents=r.expensesCents; }
  const prodRows = db.prepare(`SELECT oi.name AS name, oi.category AS category, SUM(oi.qty) AS qty, SUM(oi.line_total_cents) AS revenueCents, SUM(oi.unit_cost_cents * oi.qty) AS cogsCents FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status != 'cancelado' AND o.created_at >= ? AND o.created_at < ? GROUP BY oi.name, oi.category ORDER BY revenueCents DESC`).all(start, end) as any[];
  const topProducts: ProductStat[] = prodRows.slice(0,15).map((r:any)=>{const profit=r.revenueCents-r.cogsCents; return {name:r.name,category:r.category,qty:r.qty,revenueCents:r.revenueCents,cogsCents:r.cogsCents,profitCents:profit,marginPct:pct(profit,r.revenueCents)};});
  const catMap = new Map<string, any>();
  for (const r of prodRows){ const cur=catMap.get(r.category)||{category:r.category,qty:0,revenueCents:0,profitCents:0}; cur.qty+=r.qty; cur.revenueCents+=r.revenueCents; cur.profitCents+=r.revenueCents-r.cogsCents; catMap.set(r.category,cur); }
  const expensesByCategory = db.prepare(`SELECT category, SUM(amount_cents) AS amountCents FROM expenses WHERE spent_at >= ? AND spent_at <= ? GROUP BY category ORDER BY amountCents DESC`).all(from, to) as any[];
  const paymentBreakdown = db.prepare(`SELECT payment_method AS method, COUNT(*) AS ordersCount, COALESCE(SUM(total_cents),0) AS totalCents FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ? GROUP BY payment_method ORDER BY totalCents DESC`).all(start, end) as any[];
  const channels = db.prepare(`SELECT channel, COUNT(*) AS ordersCount, COALESCE(SUM(total_cents),0) AS totalCents FROM orders WHERE status != 'cancelado' AND created_at >= ? AND created_at < ? GROUP BY channel ORDER BY totalCents DESC`).all(start, end) as any[];
  const prev = baseTotalsSqlite(prevFrom, prevTo); const prevGross = prev.revenueCents - prev.cogsCents;
  const lowStock = db.prepare(`SELECT name, unit, stock, min_stock AS minStock FROM inventory_items WHERE active = 1 AND stock <= min_stock ORDER BY (stock - min_stock), name LIMIT 8`).all() as any[];
  return { from,to,revenueCents:t.revenueCents,cogsCents:t.cogsCents,grossProfitCents:grossProfit,grossMarginPct:pct(grossProfit,t.revenueCents),expensesCents:t.expensesCents,netProfitCents:netProfit,netMarginPct:pct(netProfit,t.revenueCents),ordersCount:t.ordersCount,avgTicketCents:t.ordersCount?Math.round(t.revenueCents/t.ordersCount):0,discountCents:t.discountCents,deliveryIncomeCents:t.deliveryIncomeCents,itemsSold:t.itemsSold,byDay:Array.from(dayMap.values()),topProducts,byCategory:Array.from(catMap.values()),expensesByCategory,paymentBreakdown,channels,previous:{from:prevFrom,to:prevTo,revenueCents:prev.revenueCents,expensesCents:prev.expensesCents,cogsCents:prev.cogsCents,netProfitCents:prevGross-prev.expensesCents,ordersCount:prev.ordersCount},lowStock };
}
