import { randomInt } from "node:crypto";
import { getDb } from "./db";
import { hasSupabase, getSupabase } from "./supabase";
import { ensureSupabaseSeed } from "./supabase-seed";
import { audit } from "./auth";
import {
  NEW_ORDER_ALPHABET,
  ORDER_STATUS_LABELS,
  type DeliveryType,
  type OrderStatus,
  type PaymentMethod,
  type ProductCategory,
} from "./constants";

export type CartInput = { productId: number; qty: number };

export type ProductRow = {
  id: number;
  puesto_id: number | null;
  category: ProductCategory;
  name: string;
  variant: string;
  size: string;
  description: string;
  price_cents: number;
  cost_cents: number;
  image: string;
  active: number;
  sort: number;
};

export type PricedLine = {
  productId: number;
  puestoId: number | null;
  puestoName: string;
  name: string;
  variant: string;
  size: string;
  category: ProductCategory;
  qty: number;
  unitPriceCents: number;
  unitCostCents: number;
  lineTotalCents: number;
  promoDiscountCents: number;
  image: string;
};

export type Pricing = {
  lines: PricedLine[];
  subtotalCents: number;
  promoDiscountCents: number;
  couponDiscountCents: number;
  deliveryCents: number;
  totalCents: number;
  promoCode: string;
  couponError: string;
  freeDeliveryReason: string;
};

export type PromotionRow = {
  id: number;
  code: string;
  description: string;
  kind: "percent" | "amount" | "freeship";
  value: number;
  min_cents: number;
  active: number;
  created_at: string;
};

export type PuestoRow = {
  id: number;
  slug: string;
  name: string;
  portion: string;
  pieces: number;
  serves: string;
  tagline: string;
  description: string;
  image: string;
  promo_percent: number;
  free_delivery: number;
  active: number;
  sort: number;
};

function n(v: any, fallback = 0) { const x = Number(v); return Number.isFinite(x) ? x : fallback; }

export async function getDeliveryFeeCents(): Promise<number> {
  if (hasSupabase()) {
    const { data } = await getSupabase().from("settings").select("value").eq("key", "delivery_fee_cents").maybeSingle();
    const v = data ? parseInt(String((data as any).value), 10) : 0;
    return Number.isFinite(v) && v >= 0 ? v : 0;
  }
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'delivery_fee_cents'").get() as { value: string } | undefined;
  const v = row ? parseInt(row.value, 10) : 0;
  return Number.isFinite(v) && v >= 0 ? v : 0;
}

export async function getBusinessSettings(): Promise<Record<string, string>> {
  if (hasSupabase()) {
    await ensureSupabaseSeed();
    const { data } = await getSupabase().from("settings").select("key,value");
    return Object.fromEntries(((data || []) as any[]).map((r) => [r.key, String(r.value)]));
  }
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getPuestos(onlyActive = true) {
  if (hasSupabase()) {
    const sb = getSupabase();
    let q = sb.from("puestos").select("*").order("sort").order("id");
    if (onlyActive) q = q.eq("active", 1);
    const { data } = await q;
    const puestos = (data || []) as any[];
    // get min price per puesto
    const { data: prods } = await sb.from("products").select("puesto_id,price_cents,active");
    const minBy: Record<number, number> = {};
    for (const p of (prods || []) as any[]) {
      if (!p.active || !p.puesto_id) continue;
      minBy[p.puesto_id] = minBy[p.puesto_id] == null ? p.price_cents : Math.min(minBy[p.puesto_id], p.price_cents);
    }
    return puestos.map((p) => ({ ...p, from_cents: minBy[p.id] ?? null })) as (PuestoRow & { from_cents: number | null })[];
  }
  const where = onlyActive ? "WHERE p.active = 1" : "";
  return getDb()
    .prepare(`SELECT p.*, (SELECT MIN(pr.price_cents) FROM products pr WHERE pr.puesto_id = p.id AND pr.active = 1) AS from_cents
       FROM puestos p ${where} ORDER BY p.sort, p.id`)
    .all() as (PuestoRow & { from_cents: number | null })[];
}

export async function getProducts(onlyActive = true): Promise<ProductRow[]> {
  if (hasSupabase()) {
    let q = getSupabase().from("products").select("*").order("sort").order("id");
    if (onlyActive) q = q.eq("active", 1);
    const { data } = await q;
    return (data || []) as ProductRow[];
  }
  const where = onlyActive ? "WHERE active = 1" : "";
  return getDb().prepare(`SELECT * FROM products ${where} ORDER BY sort, id`).all() as ProductRow[];
}

export async function getPromotions(onlyActive = true): Promise<PromotionRow[]> {
  if (hasSupabase()) {
    let q = getSupabase().from("promotions").select("*").order("id", { ascending: false });
    if (onlyActive) q = q.eq("active", 1);
    const { data } = await q;
    return (data || []) as PromotionRow[];
  }
  const where = onlyActive ? "WHERE active = 1" : "";
  return getDb().prepare(`SELECT * FROM promotions ${where} ORDER BY id DESC`).all() as PromotionRow[];
}

export function itemDisplayName(l: PricedLine): string {
  if (l.category === "pollo") return [l.puestoName || l.name, l.variant].filter(Boolean).join(" · ");
  return [l.name, l.size].filter(Boolean).join(" · ");
}

export async function priceCart(
  items: CartInput[],
  opts: { promoCode?: string; deliveryType?: DeliveryType } = {}
): Promise<Pricing> {
  const cleanItems = items
    .filter((i) => Number.isInteger(i.productId) && Number.isInteger(i.qty) && i.qty > 0)
    .map((i) => ({ productId: i.productId, qty: Math.min(i.qty, 100) }));

  const empty: Pricing = { lines: [], subtotalCents: 0, promoDiscountCents: 0, couponDiscountCents: 0, deliveryCents: 0, totalCents: 0, promoCode: "", couponError: "", freeDeliveryReason: "" };
  if (cleanItems.length === 0) return empty;

  let products: ProductRow[] = [];
  let puestos: PuestoRow[] = [];
  let promotions: PromotionRow[] = [];
  if (hasSupabase()) {
    const sb = getSupabase();
    const [pr, pu, pm] = await Promise.all([
      sb.from("products").select("*").eq("active", 1),
      sb.from("puestos").select("*"),
      sb.from("promotions").select("*").eq("active", 1),
    ]);
    products = (pr.data || []) as any;
    puestos = (pu.data || []) as any;
    promotions = (pm.data || []) as any;
  } else {
    const db = getDb();
    products = db.prepare("SELECT * FROM products WHERE active = 1").all() as ProductRow[];
    puestos = db.prepare("SELECT * FROM puestos").all() as PuestoRow[];
    promotions = db.prepare("SELECT * FROM promotions WHERE active = 1").all() as PromotionRow[];
  }
  const pById = new Map(products.map((p) => [p.id, p]));
  const puestoById = new Map(puestos.map((p) => [p.id, p]));

  const merged = new Map<number, number>();
  for (const item of cleanItems) merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.qty);

  const lines: PricedLine[] = [];
  let subtotal = 0;
  let promoDiscount = 0;
  let anyFreeDeliveryPuesto = false;

  for (const [productId, qty] of merged) {
    const p = pById.get(productId);
    if (!p) continue;
    let promoPercent = 0;
    let puestoName = "";
    if (p.category === "pollo" && p.puesto_id) {
      const puesto = puestoById.get(p.puesto_id);
      if (puesto) {
        if (!puesto.active) continue;
        promoPercent = n(puesto.promo_percent);
        puestoName = puesto.name;
        if (puesto.free_delivery) anyFreeDeliveryPuesto = true;
      }
    }
    const lineTotal = n(p.price_cents) * qty;
    const linePromo = Math.round((lineTotal * promoPercent) / 100);
    subtotal += lineTotal;
    promoDiscount += linePromo;
    lines.push({
      productId: p.id,
      puestoId: p.puesto_id,
      puestoName,
      name: p.name,
      variant: p.variant || "",
      size: p.size || "",
      category: p.category,
      qty,
      unitPriceCents: n(p.price_cents),
      unitCostCents: n(p.cost_cents),
      lineTotalCents: lineTotal,
      promoDiscountCents: linePromo,
      image: p.image || "",
    });
  }
  if (lines.length === 0) return empty;

  let couponDiscount = 0;
  let couponCode = "";
  let couponError = "";
  let couponFreeShip = false;
  const afterPromo = subtotal - promoDiscount;
  const rawCode = (opts.promoCode || "").trim().toUpperCase();
  if (rawCode) {
    const promo = promotions.find((x) => x.code.toUpperCase() === rawCode);
    if (!promo) couponError = "El cupón no existe o no está vigente.";
    else if (afterPromo < n(promo.min_cents)) couponError = `El cupón ${promo.code} requiere una compra mínima de Bs ${(n(promo.min_cents) / 100).toFixed(0)}.`;
    else {
      couponCode = promo.code;
      if (promo.kind === "percent") couponDiscount = Math.round((afterPromo * n(promo.value)) / 100);
      else if (promo.kind === "amount") couponDiscount = Math.min(n(promo.value), afterPromo);
      else if (promo.kind === "freeship") couponFreeShip = true;
    }
  }

  const isDelivery = opts.deliveryType !== "pickup";
  let deliveryCents = isDelivery ? await getDeliveryFeeCents() : 0;
  let freeDeliveryReason = "";
  if (!isDelivery) freeDeliveryReason = "Retiro en local";
  else if (anyFreeDeliveryPuesto) { deliveryCents = 0; freeDeliveryReason = "Envío gratis por tu pedido"; }
  else if (couponFreeShip) { deliveryCents = 0; freeDeliveryReason = `Envío gratis con cupón ${couponCode}`; }

  return { lines, subtotalCents: subtotal, promoDiscountCents: promoDiscount, couponDiscountCents: couponDiscount, deliveryCents, totalCents: Math.max(0, afterPromo - couponDiscount + deliveryCents), promoCode: couponCode, couponError, freeDeliveryReason };
}

async function generateOrderCode(): Promise<string> {
  if (hasSupabase()) {
    const sb = getSupabase();
    for (let attempt = 0; attempt < 30; attempt++) {
      let code = "PB-";
      for (let i = 0; i < 5; i++) code += NEW_ORDER_ALPHABET[randomInt(NEW_ORDER_ALPHABET.length)];
      const { data } = await sb.from("orders").select("id").eq("code", code).maybeSingle();
      if (!data) return code;
    }
    return "PB-" + Date.now().toString(36).toUpperCase().slice(-5);
  }
  const db = getDb();
  const exists = db.prepare("SELECT 1 FROM orders WHERE code = ?");
  for (let attempt = 0; attempt < 30; attempt++) {
    let code = "PB-";
    for (let i = 0; i < 5; i++) code += NEW_ORDER_ALPHABET[randomInt(NEW_ORDER_ALPHABET.length)];
    if (!exists.get(code)) return code;
  }
  return "PB-" + Date.now().toString(36).toUpperCase().slice(-5);
}

export type CreateOrderInput = {
  items: CartInput[];
  customerName: string;
  customerPhone: string;
  deliveryType: DeliveryType;
  address?: string;
  reference?: string;
  paymentMethod: PaymentMethod | string;
  promoCode?: string;
  notes?: string;
  channel?: "web" | "mostrador" | "whatsapp";
  createdBy?: number | null;
};

export async function createOrder(
  input: CreateOrderInput,
  opts: { markPaid?: boolean; cashSessionId?: number | null } = {}
): Promise<{ id: number; code: string; totalCents: number }> {
  const now = new Date().toISOString();
  const channel = input.channel ?? "web";
  const markPaid = opts.markPaid ?? false;
  const pricing = await priceCart(input.items, { promoCode: input.promoCode, deliveryType: input.deliveryType });
  if (pricing.lines.length === 0) throw new Error("El pedido no tiene productos válidos.");
  if (pricing.couponError) throw new Error(pricing.couponError);
  const code = await generateOrderCode();

  if (hasSupabase()) {
    const sb = getSupabase();
    let cashSessionId = opts.cashSessionId ?? null;
    if (markPaid && !cashSessionId) {
      const { data: sess } = await sb.from("cash_sessions").select("id").eq("status", "abierta").order("id", { ascending: false }).limit(1).maybeSingle();
      cashSessionId = (sess as any)?.id ?? null;
    }
    const { data: order, error } = await sb.from("orders").insert({
      code, status: "nuevo", channel, customer_name: input.customerName.trim(), customer_phone: input.customerPhone.trim(),
      delivery_type: input.deliveryType, address: input.address?.trim() ?? "", reference: input.reference?.trim() ?? "",
      payment_method: input.paymentMethod, payment_status: markPaid ? "pagado" : "pendiente", promo_code: pricing.promoCode,
      subtotal_cents: pricing.subtotalCents, promo_discount_cents: pricing.promoDiscountCents, coupon_discount_cents: pricing.couponDiscountCents,
      delivery_cents: pricing.deliveryCents, total_cents: pricing.totalCents, notes: input.notes?.trim() ?? "",
      cash_session_id: cashSessionId, created_by: input.createdBy ?? null, created_at: now, updated_at: now,
    }).select("id").single();
    if (error || !order) throw new Error(error?.message || "No se pudo crear el pedido.");
    const orderId = (order as any).id as number;
    const itemsPayload = pricing.lines.map((l) => ({
      order_id: orderId, product_id: l.productId, name: itemDisplayName(l), category: l.category, qty: l.qty,
      unit_price_cents: l.unitPriceCents, unit_cost_cents: l.unitCostCents, line_total_cents: l.lineTotalCents,
    }));
    const { error: itemsErr } = await sb.from("order_items").insert(itemsPayload);
    if (itemsErr) throw new Error(itemsErr.message);
    await sb.from("order_events").insert({ order_id: orderId, status: "nuevo", note: channel === "web" ? "Pedido recibido desde la web" : "Pedido registrado en mostrador", user_id: input.createdBy ?? null, created_at: now });
    if (markPaid) {
      await sb.from("order_events").insert({ order_id: orderId, status: "pagado", note: "Pago confirmado al registrar", user_id: input.createdBy ?? null, created_at: now });
    }
    return { id: orderId, code, totalCents: pricing.totalCents };
  }

  const db = getDb();
  const tx = db.transaction(() => {
    const openSession = db.prepare("SELECT id FROM cash_sessions WHERE status = 'abierta' ORDER BY id DESC LIMIT 1").get() as { id: number } | undefined;
    const info = db.prepare(`INSERT INTO orders (
          code, status, channel, customer_name, customer_phone, delivery_type, address, reference,
          payment_method, payment_status, promo_code, subtotal_cents, promo_discount_cents,
          coupon_discount_cents, delivery_cents, total_cents, notes, cash_session_id, created_by, created_at, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      code, "nuevo", channel, input.customerName.trim(), input.customerPhone.trim(), input.deliveryType,
      input.address?.trim() ?? "", input.reference?.trim() ?? "", input.paymentMethod, markPaid ? "pagado" : "pendiente",
      pricing.promoCode, pricing.subtotalCents, pricing.promoDiscountCents, pricing.couponDiscountCents, pricing.deliveryCents, pricing.totalCents,
      input.notes?.trim() ?? "", opts.cashSessionId ?? (markPaid && openSession ? openSession.id : null), input.createdBy ?? null, now, now
    );
    const orderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(`INSERT INTO order_items (order_id, product_id, name, category, qty, unit_price_cents, unit_cost_cents, line_total_cents) VALUES (?,?,?,?,?,?,?,?)`);
    for (const l of pricing.lines) insertItem.run(orderId, l.productId, itemDisplayName(l), l.category, l.qty, l.unitPriceCents, l.unitCostCents, l.lineTotalCents);
    db.prepare("INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)").run(orderId, "nuevo", channel === "web" ? "Pedido recibido desde la web" : "Pedido registrado en mostrador", input.createdBy ?? null, now);
    if (markPaid) db.prepare("INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)").run(orderId, "pagado", "Pago confirmado al registrar", input.createdBy ?? null, now);
    return orderId;
  });
  const orderId = tx();
  return { id: orderId, code, totalCents: pricing.totalCents };
}

export type OrderRow = any;
export type OrderItemRow = any;
export type OrderEventRow = any;

export async function getOrderByCode(code: string) {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: order } = await sb.from("orders").select("*").eq("code", normalized).maybeSingle();
    if (!order) return null;
    const [{ data: items }, { data: events }] = await Promise.all([
      sb.from("order_items").select("*").eq("order_id", (order as any).id).order("id"),
      sb.from("order_events").select("*").eq("order_id", (order as any).id).order("created_at").order("id"),
    ]);
    return { order, items: items || [], events: events || [] };
  }
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE code = ?").get(normalized);
  if (!order) return null;
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").all((order as any).id);
  const events = db.prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at, id").all((order as any).id);
  return { order, items, events };
}

export async function getOrderById(id: number) {
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: order } = await sb.from("orders").select("*").eq("id", id).maybeSingle();
    if (!order) return null;
    const [{ data: items }, { data: events }] = await Promise.all([
      sb.from("order_items").select("*").eq("order_id", id).order("id"),
      sb.from("order_events").select("*").eq("order_id", id).order("created_at").order("id"),
    ]);
    return { order, items: items || [], events: events || [] };
  }
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
  if (!order) return null;
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").all(id);
  const events = db.prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at, id").all(id);
  return { order, items, events };
}

export async function listOrders(opts: { status?: string; search?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  if (hasSupabase()) {
    let q = getSupabase().from("orders").select("*").order("created_at", { ascending: false }).limit(limit);
    if (opts.status) q = q.eq("status", opts.status);
    if (opts.search) {
      const s = opts.search.trim();
      // simple filter: code or name or phone
      q = q.or(`code.ilike.%${s}%,customer_name.ilike.%${s}%,customer_phone.ilike.%${s}%`);
    }
    const { data } = await q;
    return (data || []) as any[];
  }
  const db = getDb();
  const where: string[] = [];
  const params: any[] = [];
  if (opts.status) { where.push("status = ?"); params.push(opts.status); }
  if (opts.search) { where.push("(code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ?)"); const s = `%${opts.search.trim()}%`; params.push(s,s,s); }
  const sql = `SELECT * FROM orders ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY datetime(created_at) DESC LIMIT ?`;
  params.push(limit);
  return db.prepare(sql).all(...params) as any[];
}

export async function updateOrderStatus(orderId: number, status: OrderStatus, userId: number | null, note = "") {
  const now = new Date().toISOString();
  if (!(status in ORDER_STATUS_LABELS)) throw new Error("Estado inválido.");
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: order } = await sb.from("orders").select("id,status").eq("id", orderId).maybeSingle();
    if (!order) throw new Error("Pedido no encontrado.");
    if ((order as any).status === status) return;
    await sb.from("orders").update({ status, updated_at: now }).eq("id", orderId);
    await sb.from("order_events").insert({ order_id: orderId, status, note: note || `Estado: ${ORDER_STATUS_LABELS[status]}`, user_id: userId, created_at: now });
    await audit(userId, "pedido.estado", "order", orderId, `${(order as any).status} -> ${status}`);
    return;
  }
  const db = getDb();
  const order = db.prepare("SELECT status FROM orders WHERE id = ?").get(orderId) as { status: string } | undefined;
  if (!order) throw new Error("Pedido no encontrado.");
  if (order.status === status) return;
  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, now, orderId);
    db.prepare("INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)").run(orderId, status, note || `Estado: ${ORDER_STATUS_LABELS[status]}`, userId, now);
  });
  tx();
  await audit(userId, "pedido.estado", "order", orderId, `${order.status} -> ${status}`);
}

export async function setOrderPaid(orderId: number, paid: boolean, userId: number | null) {
  const now = new Date().toISOString();
  const status = paid ? "pagado" : "pendiente";
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: order } = await sb.from("orders").select("id,payment_status,cash_session_id,total_cents").eq("id", orderId).maybeSingle();
    if (!order) throw new Error("Pedido no encontrado.");
    let cashSessionId = (order as any).cash_session_id;
    if (paid && !cashSessionId) {
      const { data: sess } = await sb.from("cash_sessions").select("id").eq("status", "abierta").order("id", { ascending: false }).limit(1).maybeSingle();
      cashSessionId = (sess as any)?.id ?? null;
    }
    await sb.from("orders").update({ payment_status: status, cash_session_id: cashSessionId, updated_at: now }).eq("id", orderId);
    await sb.from("order_events").insert({ order_id: orderId, status: paid ? "pagado" : "pendiente_pago", note: paid ? "Pago confirmado" : "Pago marcado como pendiente", user_id: userId, created_at: now });
    await audit(userId, "pedido.pago", "order", orderId, status);
    return;
  }
  const db = getDb();
  const order = db.prepare("SELECT payment_status, cash_session_id, total_cents FROM orders WHERE id = ?").get(orderId) as any;
  if (!order) throw new Error("Pedido no encontrado.");
  let cashSessionId = order.cash_session_id;
  if (paid && !cashSessionId) {
    const sess = db.prepare("SELECT id FROM cash_sessions WHERE status = 'abierta' ORDER BY id DESC LIMIT 1").get() as { id: number } | undefined;
    cashSessionId = sess?.id ?? null;
  }
  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET payment_status = ?, cash_session_id = ?, updated_at = ? WHERE id = ?").run(status, cashSessionId, now, orderId);
    db.prepare("INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)").run(orderId, paid ? "pagado" : "pendiente_pago", paid ? "Pago confirmado" : "Pago marcado como pendiente", userId, now);
  });
  tx();
  await audit(userId, "pedido.pago", "order", orderId, status);
}

export async function getActiveCashSession() {
  if (hasSupabase()) {
    const { data } = await getSupabase().from("cash_sessions").select("*").eq("status", "abierta").order("id", { ascending: false }).limit(1).maybeSingle();
    return data as any;
  }
  return getDb().prepare("SELECT * FROM cash_sessions WHERE status = 'abierta' ORDER BY id DESC LIMIT 1").get() as any;
}

export async function cashSessionSummary(sessionId: number) {
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data: session } = await sb.from("cash_sessions").select("*").eq("id", sessionId).maybeSingle();
    if (!session) return null;
    const { data: orders } = await sb.from("orders").select("id,total_cents,payment_method").eq("cash_session_id", sessionId).eq("payment_status", "pagado").neq("status", "cancelado");
    const { data: movs } = await sb.from("cash_movements").select("type,amount_cents").eq("session_id", sessionId);
    const paidOrders = (orders || []) as any[];
    const cashSalesCents = paidOrders.filter((o) => o.payment_method === "efectivo").reduce((s, o) => s + n(o.total_cents), 0);
    const qrSalesCents = paidOrders.filter((o) => o.payment_method === "qr").reduce((s, o) => s + n(o.total_cents), 0);
    const ingresosCents = (movs || []).filter((m: any) => m.type === "ingreso").reduce((s: number, m: any) => s + n(m.amount_cents), 0);
    const egresosCents = (movs || []).filter((m: any) => m.type === "egreso").reduce((s: number, m: any) => s + n(m.amount_cents), 0);
    const expectedCents = n((session as any).opening_cents) + cashSalesCents + ingresosCents - egresosCents;
    return { session, cashSalesCents, qrSalesCents, ingresosCents, egresosCents, expectedCents, paidOrdersCount: paidOrders.length };
  }
  const db = getDb();
  const session = db.prepare("SELECT * FROM cash_sessions WHERE id = ?").get(sessionId) as any;
  if (!session) return null;
  const sales = db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN payment_method='efectivo' THEN total_cents ELSE 0 END),0) AS cashSalesCents,
      COALESCE(SUM(CASE WHEN payment_method='qr' THEN total_cents ELSE 0 END),0) AS qrSalesCents,
      COUNT(*) AS paidOrdersCount
    FROM orders WHERE cash_session_id = ? AND payment_status = 'pagado' AND status != 'cancelado'`).get(sessionId) as any;
  const movs = db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN type='ingreso' THEN amount_cents ELSE 0 END),0) AS ingresosCents,
      COALESCE(SUM(CASE WHEN type='egreso' THEN amount_cents ELSE 0 END),0) AS egresosCents
    FROM cash_movements WHERE session_id = ?`).get(sessionId) as any;
  const expectedCents = session.opening_cents + sales.cashSalesCents + movs.ingresosCents - movs.egresosCents;
  return { session, ...sales, ...movs, expectedCents };
}
