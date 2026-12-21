import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { dayEndUTC, dayStartUTC, todayBolivia } from "@/lib/dates";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (s.includes(";") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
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
  const db = getDb();
  const start = dayStartUTC(from);
  const end = dayEndUTC(to);

  let rows: Record<string, unknown>[] = [];
  let headers: string[] = [];
  let filename = `reporte_${tipo}_${from}_${to}.csv`;

  if (tipo === "ventas") {
    headers = ["Código", "Fecha", "Cliente", "Teléfono", "Entrega", "Pago", "Estado", "Cupón", "Subtotal", "Descuento", "Envío", "Total"];
    rows = db
      .prepare(
        `SELECT code, created_at, customer_name, customer_phone, delivery_type, payment_method, status,
                promo_code, subtotal_cents, (promo_discount_cents + coupon_discount_cents) AS discount_cents,
                delivery_cents, total_cents
         FROM orders WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC`
      )
      .all(start, end) as Record<string, unknown>[];
  } else if (tipo === "gastos") {
    headers = ["ID", "Categoría", "Monto", "Descripción", "Fecha"];
    rows = db
      .prepare(
        `SELECT id, category, amount_cents, description, spent_at
         FROM expenses WHERE spent_at >= ? AND spent_at <= ? ORDER BY spent_at DESC`
      )
      .all(from, to) as Record<string, unknown>[];
  } else if (tipo === "productos") {
    headers = ["Pedido", "Fecha", "Producto", "Categoría", "Cantidad", "Precio unitario", "Costo unitario", "Total"];
    rows = db
      .prepare(
        `SELECT o.code, o.created_at, oi.name, oi.category, oi.qty, oi.unit_price_cents,
                oi.unit_cost_cents, oi.line_total_cents
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
         WHERE o.created_at >= ? AND o.created_at < ? AND o.status != 'cancelado'
         ORDER BY o.created_at DESC, oi.id`
      )
      .all(start, end) as Record<string, unknown>[];
  } else {
    return NextResponse.json({ error: "Tipo de reporte inválido" }, { status: 400 });
  }

  const moneyKeys = new Set([
    "subtotal_cents",
    "discount_cents",
    "delivery_cents",
    "total_cents",
    "amount_cents",
    "unit_price_cents",
    "unit_cost_cents",
    "line_total_cents",
  ]);

  const lines: string[] = [headers.join(";")];
  for (const row of rows) {
    lines.push(
      Object.entries(row)
        .map(([key, value]) =>
          moneyKeys.has(key) && typeof value === "number" ? (value / 100).toFixed(2) : csvCell(value)
        )
        .join(";")
    );
  }

  const csv = "\uFEFF" + lines.join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
