import { randomInt } from "node:crypto";
import { getDb } from "./db";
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

export function getDeliveryFeeCents(): number {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = 'delivery_fee_cents'").get() as
    | { value: string }
    | undefined;
  const n = row ? parseInt(row.value, 10) : 700;
  return Number.isFinite(n) && n >= 0 ? n : 700;
}

export function getBusinessSettings(): Record<string, string> {
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function getPuestos(onlyActive = true) {
  const where = onlyActive ? "WHERE p.active = 1" : "";
  return getDb()
    .prepare(
      `SELECT p.*, (SELECT MIN(pr.price_cents) FROM products pr WHERE pr.puesto_id = p.id AND pr.active = 1) AS from_cents
       FROM puestos p ${where} ORDER BY p.sort, p.id`
    )
    .all() as (PuestoRow & { from_cents: number | null })[];
}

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

export function getProducts(onlyActive = true): ProductRow[] {
  const where = onlyActive ? "WHERE active = 1" : "";
  return getDb()
    .prepare(`SELECT * FROM products ${where} ORDER BY sort, id`)
    .all() as ProductRow[];
}

export function getPromotions(onlyActive = true): PromotionRow[] {
  const where = onlyActive ? "WHERE active = 1" : "";
  return getDb()
    .prepare(`SELECT * FROM promotions ${where} ORDER BY id DESC`)
    .all() as PromotionRow[];
}

/**
 * Recalcula el carrito en el servidor con los precios vigentes.
 * Nunca se confía en precios que vengan del cliente.
 */
export function priceCart(
  items: CartInput[],
  opts: { promoCode?: string; deliveryType?: DeliveryType } = {}
): Pricing {
  const db = getDb();
  const cleanItems = items
    .filter((i) => Number.isInteger(i.productId) && Number.isInteger(i.qty) && i.qty > 0)
    .map((i) => ({ productId: i.productId, qty: Math.min(i.qty, 100) }));

  const empty: Pricing = {
    lines: [],
    subtotalCents: 0,
    promoDiscountCents: 0,
    couponDiscountCents: 0,
    deliveryCents: 0,
    totalCents: 0,
    promoCode: "",
    couponError: "",
    freeDeliveryReason: "",
  };
  if (cleanItems.length === 0) return empty;

  const getProduct = db.prepare("SELECT * FROM products WHERE id = ? AND active = 1");
  const getPuesto = db.prepare("SELECT * FROM puestos WHERE id = ?");

  const merged = new Map<number, number>();
  for (const item of cleanItems) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.qty);
  }

  const lines: PricedLine[] = [];
  let subtotal = 0;
  let promoDiscount = 0;
  let anyFreeDeliveryPuesto = false;

  for (const [productId, qty] of merged) {
    const p = getProduct.get(productId) as ProductRow | undefined;
    if (!p) continue;
    let promoPercent = 0;
    let puestoName = "";
    if (p.category === "pollo" && p.puesto_id) {
      const puesto = getPuesto.get(p.puesto_id) as PuestoRow | undefined;
      if (puesto) {
        if (!puesto.active) continue;
        promoPercent = puesto.promo_percent;
        puestoName = puesto.name;
        if (puesto.free_delivery) anyFreeDeliveryPuesto = true;
      }
    }
    const lineTotal = p.price_cents * qty;
    const linePromo = Math.round((lineTotal * promoPercent) / 100);
    subtotal += lineTotal;
    promoDiscount += linePromo;
    lines.push({
      productId: p.id,
      puestoId: p.puesto_id,
      puestoName,
      name: p.name,
      variant: p.variant,
      size: p.size,
      category: p.category,
      qty,
      unitPriceCents: p.price_cents,
      unitCostCents: p.cost_cents,
      lineTotalCents: lineTotal,
      promoDiscountCents: linePromo,
      image: p.image,
    });
  }

  if (lines.length === 0) return empty;

  // ── Cupón ────────────────────────────────────────────────
  let couponDiscount = 0;
  let couponCode = "";
  let couponError = "";
  let couponFreeShip = false;
  const afterPromo = subtotal - promoDiscount;
  const rawCode = (opts.promoCode || "").trim().toUpperCase();
  if (rawCode) {
    const promo = db
      .prepare("SELECT * FROM promotions WHERE code = ? AND active = 1")
      .get(rawCode) as PromotionRow | undefined;
    if (!promo) {
      couponError = "El cupón no existe o no está vigente.";
    } else if (afterPromo < promo.min_cents) {
      couponError = `El cupón ${promo.code} requiere una compra mínima de Bs ${(promo.min_cents / 100).toFixed(0)}.`;
    } else {
      couponCode = promo.code;
      if (promo.kind === "percent") {
        couponDiscount = Math.round((afterPromo * promo.value) / 100);
      } else if (promo.kind === "amount") {
        couponDiscount = Math.min(promo.value, afterPromo);
      } else if (promo.kind === "freeship") {
        couponFreeShip = true;
      }
    }
  }

  // ── Envío ────────────────────────────────────────────────
  const isDelivery = opts.deliveryType !== "pickup";
  let deliveryCents = isDelivery ? getDeliveryFeeCents() : 0;
  let freeDeliveryReason = "";
  if (!isDelivery) {
    freeDeliveryReason = "Retiro en local";
  } else if (anyFreeDeliveryPuesto) {
    deliveryCents = 0;
    freeDeliveryReason = "Envío gratis por tu pedido";
  } else if (couponFreeShip) {
    deliveryCents = 0;
    freeDeliveryReason = `Envío gratis con cupón ${couponCode}`;
  }

  const total = Math.max(0, afterPromo - couponDiscount + deliveryCents);

  return {
    lines,
    subtotalCents: subtotal,
    promoDiscountCents: promoDiscount,
    couponDiscountCents: couponDiscount,
    deliveryCents,
    totalCents: total,
    promoCode: couponCode,
    couponError,
    freeDeliveryReason,
  };
}

// ── Códigos y creación de pedidos ─────────────────────────────

function generateOrderCode(): string {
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

export function itemDisplayName(l: PricedLine): string {
  if (l.category === "pollo") {
    return [l.puestoName || l.name, l.variant].filter(Boolean).join(" · ");
  }
  return [l.name, l.size].filter(Boolean).join(" · ");
}

export function createOrder(
  input: CreateOrderInput,
  opts: { markPaid?: boolean; cashSessionId?: number | null } = {}
): { id: number; code: string; totalCents: number } {
  const db = getDb();
  const now = new Date().toISOString();
  const channel = input.channel ?? "web";
  const markPaid = opts.markPaid ?? false;

  const pricing = priceCart(input.items, {
    promoCode: input.promoCode,
    deliveryType: input.deliveryType,
  });
  if (pricing.lines.length === 0) throw new Error("El pedido no tiene productos válidos.");
  if (pricing.couponError) throw new Error(pricing.couponError);

  const code = generateOrderCode();

  const insert = db.transaction(() => {
    const openSession = db
      .prepare("SELECT id FROM cash_sessions WHERE status = 'abierta' ORDER BY id DESC LIMIT 1")
      .get() as { id: number } | undefined;

    const info = db
      .prepare(
        `INSERT INTO orders (
          code, status, channel, customer_name, customer_phone, delivery_type, address, reference,
          payment_method, payment_status, promo_code, subtotal_cents, promo_discount_cents,
          coupon_discount_cents, delivery_cents, total_cents, notes, cash_session_id, created_by, created_at, updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      )
      .run(
        code,
        "nuevo",
        channel,
        input.customerName.trim(),
        input.customerPhone.trim(),
        input.deliveryType,
        input.address?.trim() ?? "",
        input.reference?.trim() ?? "",
        input.paymentMethod,
        markPaid ? "pagado" : "pendiente",
        pricing.promoCode,
        pricing.subtotalCents,
        pricing.promoDiscountCents,
        pricing.couponDiscountCents,
        pricing.deliveryCents,
        pricing.totalCents,
        input.notes?.trim() ?? "",
        opts.cashSessionId ?? (markPaid && openSession ? openSession.id : null),
        input.createdBy ?? null,
        now,
        now
      );

    const orderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, name, category, qty, unit_price_cents, unit_cost_cents, line_total_cents)
       VALUES (?,?,?,?,?,?,?,?)`
    );
    for (const l of pricing.lines) {
      insertItem.run(
        orderId,
        l.productId,
        itemDisplayName(l),
        l.category,
        l.qty,
        l.unitPriceCents,
        l.unitCostCents,
        l.lineTotalCents
      );
    }
    db.prepare(
      "INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)"
    ).run(orderId, "nuevo", "Pedido recibido", input.createdBy ?? null, now);
    audit(
      input.createdBy ?? null,
      "pedido.crear",
      "order",
      orderId,
      `Pedido ${code} · Bs ${(pricing.totalCents / 100).toFixed(2)}`
    );
    return orderId;
  });

  const orderId = insert();
  return { id: orderId, code, totalCents: pricing.totalCents };
}

// ── Consultas y cambios de estado ─────────────────────────────

export type OrderRow = {
  id: number;
  code: string;
  status: OrderStatus;
  channel: string;
  customer_name: string;
  customer_phone: string;
  delivery_type: DeliveryType;
  address: string;
  reference: string;
  payment_method: PaymentMethod;
  payment_status: "pendiente" | "pagado";
  promo_code: string;
  subtotal_cents: number;
  promo_discount_cents: number;
  coupon_discount_cents: number;
  delivery_cents: number;
  total_cents: number;
  notes: string;
  cash_session_id: number | null;
  created_by: number | null;
  created_at: string;
  updated_at: string;
};

export type OrderItemRow = {
  id: number;
  order_id: number;
  product_id: number | null;
  name: string;
  category: string;
  qty: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  line_total_cents: number;
};

export type OrderEventRow = {
  id: number;
  order_id: number;
  status: string;
  note: string;
  user_id: number | null;
  created_at: string;
};

function loadOrder(where: string, value: string | number) {
  const db = getDb();
  const order = db.prepare(`SELECT * FROM orders WHERE ${where} = ?`).get(value) as OrderRow | undefined;
  if (!order) return null;
  const items = db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id")
    .all(order.id) as OrderItemRow[];
  const events = db
    .prepare(
      `SELECT e.*, u.name AS user_name FROM order_events e
       LEFT JOIN users u ON u.id = e.user_id
       WHERE e.order_id = ? ORDER BY e.id`
    )
    .all(order.id) as (OrderEventRow & { user_name: string | null })[];
  return { order, items, events };
}

export function getOrderByCode(code: string) {
  if (!code) return null;
  return loadOrder("code", code.trim().toUpperCase());
}

export function getOrderById(id: number) {
  return loadOrder("id", id);
}

export type OrderListItem = {
  id: number;
  code: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  channel: string;
  delivery_type: DeliveryType;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: string;
  total_cents: number;
};

export function listOrders(opts: {
  status?: string;
  search?: string;
  limit?: number;
} = {}): OrderListItem[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (opts.status && opts.status !== "todos") {
    clauses.push("o.status = ?");
    params.push(opts.status);
  }
  if (opts.search) {
    clauses.push("(o.code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)");
    const q = `%${opts.search}%`;
    params.push(q, q, q);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = Math.min(Math.max(opts.limit ?? 100, 1), 300);
  return db
    .prepare(
      `SELECT o.id, o.code, o.created_at, o.customer_name, o.customer_phone, o.channel, o.delivery_type,
              o.status, o.payment_method, o.payment_status, o.total_cents
       FROM orders o ${where} ORDER BY o.id DESC LIMIT ${limit}`
    )
    .all(...params) as OrderListItem[];
}

export function updateOrderStatus(
  orderId: number,
  status: OrderStatus,
  userId: number,
  note = ""
): OrderRow {
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!order) throw new Error("Pedido no encontrado.");
  if (order.status === status) return order;
  if (order.status === "cancelado") throw new Error("Un pedido cancelado no se puede modificar.");
  if (status === "cancelado" && order.status === "entregado") {
    throw new Error("Un pedido entregado no se puede cancelar.");
  }

  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, now, orderId);
  db.prepare(
    "INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)"
  ).run(orderId, status, note || ORDER_STATUS_LABELS[status], userId, now);
  audit(userId, "pedido.estado", "order", orderId, `${order.code}: ${order.status} → ${status}`);
  return { ...order, status, updated_at: now };
}

export function setOrderPaid(orderId: number, paid: boolean, userId: number) {
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!order) throw new Error("Pedido no encontrado.");
  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?").run(
    paid ? "pagado" : "pendiente",
    now,
    orderId
  );
  db.prepare(
    "INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)"
  ).run(orderId, order.status, paid ? "Pago confirmado" : "Pago marcado como pendiente", userId, now);
  audit(userId, "pedido.pago", "order", orderId, `${order.code}: ${paid ? "pagado" : "pendiente"}`);
}

export function getActiveCashSession() {
  return getDb()
    .prepare("SELECT * FROM cash_sessions WHERE status = 'abierta' ORDER BY id DESC LIMIT 1")
    .get() as CashSessionRow | undefined;
}

export type CashSessionRow = {
  id: number;
  opening_cents: number;
  closing_cents: number | null;
  expected_cents: number | null;
  difference_cents: number | null;
  status: "abierta" | "cerrada";
  notes: string;
  opened_by: number | null;
  closed_by: number | null;
  opened_at: string;
  closed_at: string | null;
};

export function cashSessionSummary(sessionId: number) {
  const db = getDb();
  const sales = db
    .prepare(
      `SELECT COUNT(*) AS ordersCount,
              COALESCE(SUM(CASE WHEN payment_method = 'efectivo' THEN total_cents ELSE 0 END),0) AS cashSalesCents,
              COALESCE(SUM(total_cents),0) AS totalSalesCents
       FROM orders WHERE cash_session_id = ? AND status != 'cancelado'`
    )
    .get(sessionId) as { ordersCount: number; cashSalesCents: number; totalSalesCents: number };
  const movements = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount_cents ELSE 0 END),0) AS ingresosCents,
         COALESCE(SUM(CASE WHEN type = 'egreso' THEN amount_cents ELSE 0 END),0) AS egresosCents
       FROM cash_movements WHERE session_id = ?`
    )
    .get(sessionId) as { ingresosCents: number; egresosCents: number };
  return { ...sales, ...movements };
}
