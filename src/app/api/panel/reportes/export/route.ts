import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
import { dayEndUTC, dayStartUTC, todayBolivia } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (s.includes(";") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "dueno") return NextResponse.json({ error: "Solo el dueño puede exportar" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const tipo = searchParams.get("tipo") ?? "ventas";
  const today = todayBolivia();
  const from = searchParams.get("from") || today;
  const to = searchParams.get("to") || today;
  const start = dayStartUTC(from);
  const end = dayEndUTC(to);

  let rows: Record<string, unknown>[] = [];
  let headers: string[] = [];
  const filename = `reporte_${tipo}_${from}_${to}.csv`;

  if (hasSupabase()) {
    const sb = getSupabase();
    if (tipo === "ventas") {
      headers = ["Código", "Fecha", "Cliente", "Teléfono", "Entrega", "Pago", "Estado", "Cupón", "Subtotal", "Descuento", "Envío", "Total"];
      const { data } = await sb.from("orders").select("code,created_at,customer_name,customer_phone,delivery_type,payment_method,status,promo_code,subtotal_cents,promo_discount_cents,coupon_discount_cents,delivery_cents,total_cents").gte("created_at", start).lt("created_at", end).order("created_at", {ascending:false});
      rows = ((data||[]) as any[]).map(o=>({ code:o.code, created_at:o.created_at, customer_name:o.customer_name, customer_phone:o.customer_phone, delivery_type:o.delivery_type, payment_method:o.payment_method, status:o.status, promo_code:o.promo_code, subtotal_cents:o.subtotal_cents, discount_cents:(o.promo_discount_cents||0)+(o.coupon_discount_cents||0), delivery_cents:o.delivery_cents, total_cents:o.total_cents }));
    } else if (tipo === "gastos") {
      headers = ["ID", "Categoría", "Monto", "Descripción", "Fecha"];
      const { data } = await sb.from("expenses").select("id,category,amount_cents,description,spent_at").gte("spent_at", from).lte("spent_at", to).order("spent_at",{ascending:false});
      rows = (data||[]) as any[];
    } else {
      headers = ["Pedido", "Fecha", "Producto", "Categoría", "Cantidad", "Precio unitario", "Costo unitario", "Total"];
      const { data: orders } = await sb.from("orders").select("id,code,created_at,status").gte("created_at", start).lt("created_at", end).neq("status","cancelado");
      const os = (orders||[]) as any[]; const ids = os.map(o=>o.id);
      if (ids.length) {
        const { data: items } = await sb.from("order_items").select("order_id,name,category,qty,unit_price_cents,unit_cost_cents,line_total_cents").in("order_id", ids);
        const byId = new Map(os.map(o=>[o.id,o]));
        rows = ((items||[]) as any[]).map(it=>{ const o:any = byId.get(it.order_id)||{}; return { code:o.code, created_at:o.created_at, name:it.name, category:it.category, qty:it.qty, unit_price_cents:it.unit_price_cents, unit_cost_cents:it.unit_cost_cents, line_total_cents:it.line_total_cents }; });
      }
    }
  } else {
    const db = getDb();
    if (tipo === "ventas") {
      headers = ["Código", "Fecha", "Cliente", "Teléfono", "Entrega", "Pago", "Estado", "Cupón", "Subtotal", "Descuento", "Envío", "Total"];
      rows = db.prepare(`SELECT code, created_at, customer_name, customer_phone, delivery_type, payment_method, status, promo_code, subtotal_cents, (promo_discount_cents + coupon_discount_cents) AS discount_cents, delivery_cents, total_cents FROM orders WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC`).all(start, end) as Record<string, unknown>[];
    } else if (tipo === "gastos") {
      headers = ["ID", "Categoría", "Monto", "Descripción", "Fecha"];
      rows = db.prepare(`SELECT id, category, amount_cents, description, spent_at FROM expenses WHERE spent_at >= ? AND spent_at <= ? ORDER BY spent_at DESC`).all(from, to) as Record<string, unknown>[];
    } else {
      headers = ["Pedido", "Fecha", "Producto", "Categoría", "Cantidad", "Precio unitario", "Costo unitario", "Total"];
      rows = db.prepare(`SELECT o.code, o.created_at, oi.name, oi.category, oi.qty, oi.unit_price_cents, oi.unit_cost_cents, oi.line_total_cents FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.created_at >= ? AND o.created_at < ? AND o.status != 'cancelado' ORDER BY o.created_at DESC`).all(start, end) as Record<string, unknown>[];
    }
  }

  const csv = [headers.join(";"), ...rows.map((r) => { const vals = Object.values(r); return headers.map((_, i) => csvCell(vals[i] ?? "")).join(";"); })].join("\n");
  return new NextResponse("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"` } });
}
