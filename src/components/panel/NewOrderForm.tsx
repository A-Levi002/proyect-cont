"use client";

import { useMemo, useState } from "react";
import type { ProductRow } from "@/lib/orders";
import { CATEGORY_LABELS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type ProductCategory } from "@/lib/constants";
import { formatBs } from "@/lib/money";
import { createCounterOrderAction } from "@/app/actions/panel-orders";
import { Minus, Plus, Search, Trash2 } from "@/components/icons";

const CATEGORIES: ProductCategory[] = ["pollo", "gaseosa", "extra"];

export function NewOrderForm({
  products,
  deliveryFeeCents,
  freeDeliveryProductIds,
}: {
  products: ProductRow[];
  deliveryFeeCents: number;
  freeDeliveryProductIds: number[];
}) {
  const [category, setCategory] = useState<ProductCategory>("pollo");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [deliveryType, setDeliveryType] = useState<"pickup" | "delivery">("pickup");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (p.category !== category) return false;
      if (!q) return true;
      return `${p.name} ${p.variant} ${p.size}`.toLowerCase().includes(q);
    });
  }, [products, category, query]);

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => ({ product: products.find((p) => p.id === Number(id)), qty }))
        .filter((l): l is { product: ProductRow; qty: number } => Boolean(l.product && l.qty > 0)),
    [cart, products]
  );

  const subtotal = lines.reduce((s, l) => s + l.product.price_cents * l.qty, 0);
  const freeDelivery = lines.some((l) => freeDeliveryProductIds.includes(l.product.id));
  const delivery = deliveryType === "delivery" && !freeDelivery ? deliveryFeeCents : 0;
  const total = subtotal + delivery;
  const itemsPayload = JSON.stringify(lines.map((l) => ({ productId: l.product.id, qty: l.qty })));

  const setQty = (id: number, qty: number) =>
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = Math.min(100, qty);
      return next;
    });

  return (
    <form action={createCounterOrderAction} className="counter-grid">
      <input type="hidden" name="items" value={itemsPayload} />
      <input type="hidden" name="deliveryType" value={deliveryType} />

      <section className="card">
        <div className="card-head">
          <h2>Productos</h2>
          <div className="menu-tabs menu-tabs-sm">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`menu-tab ${category === c ? "is-active" : ""}`}
                onClick={() => setCategory(c)}
              >
                <span>{CATEGORY_LABELS[c]}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="search-input">
          <Search size={17} />
          <input
            type="search"
            placeholder="Buscar producto…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="counter-products">
          {filtered.map((p) => {
            const qty = cart[p.id] ?? 0;
            const label = [p.variant, p.size].filter(Boolean).join(" · ");
            return (
              <div className="counter-product" key={p.id}>
                <img src={p.image || "/img/producto-pollo.svg"} alt="" />
                <div className="counter-product-info">
                  <strong>{p.name}</strong>
                  <span>{label || p.description}</span>
                  <em>{formatBs(p.price_cents)}</em>
                </div>
                {qty > 0 ? (
                  <div className="qty-control">
                    <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label="Restar">
                      <Minus size={15} />
                    </button>
                    <span>{qty}</span>
                    <button type="button" onClick={() => setQty(p.id, qty + 1)} aria-label="Sumar">
                      <Plus size={15} />
                    </button>
                  </div>
                ) : (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setQty(p.id, 1)}>
                    <Plus size={15} /> Agregar
                  </button>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && <p className="muted">Sin resultados.</p>}
        </div>
      </section>

      <div className="counter-side">
        <section className="card">
          <h2>Datos del pedido</h2>
          <div className="form-grid">
            <label className="field">
              <span>Nombre del cliente *</span>
              <input name="customerName" required placeholder="Ej. Cliente mostrador" />
            </label>
            <label className="field">
              <span>Teléfono</span>
              <input name="customerPhone" placeholder="Opcional" />
            </label>
            <div className="field">
              <span>Entrega</span>
              <div className="segmented">
                <button
                  type="button"
                  className={deliveryType === "pickup" ? "is-active" : ""}
                  onClick={() => setDeliveryType("pickup")}
                >
                  Mostrador
                </button>
                <button
                  type="button"
                  className={deliveryType === "delivery" ? "is-active" : ""}
                  onClick={() => setDeliveryType("delivery")}
                >
                  Delivery
                </button>
              </div>
            </div>
            {deliveryType === "delivery" && (
              <>
                <label className="field">
                  <span>Dirección</span>
                  <input name="address" placeholder="Calle, número, zona" />
                </label>
                <label className="field">
                  <span>Referencia</span>
                  <input name="reference" placeholder="Ej. Portón azul" />
                </label>
              </>
            )}
            <label className="field">
              <span>Forma de pago</span>
              <select name="paymentMethod" defaultValue="efectivo">
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Cupón (opcional)</span>
              <input name="promoCode" placeholder="Ej. BIENVENIDO" />
            </label>
            <label className="field">
              <span>Notas</span>
              <textarea name="notes" rows={2} placeholder="Indicaciones para la cocina" />
            </label>
            <label className="checkbox-field">
              <input type="checkbox" name="markPaid" value="1" />
              <span>Marcar como pagado al crear</span>
            </label>
          </div>
        </section>

        <section className="card order-cart">
          <h2>Pedido</h2>
          {lines.length === 0 ? (
            <p className="muted">Todavía no agregaste productos.</p>
          ) : (
            <ul className="order-cart-list">
              {lines.map((l) => (
                <li key={l.product.id}>
                  <div>
                    <strong>{l.product.name}</strong>
                    <span>
                      {[l.product.variant, l.product.size].filter(Boolean).join(" · ")} × {l.qty}
                    </span>
                  </div>
                  <div className="order-cart-line-total">
                    <span>{formatBs(l.product.price_cents * l.qty)}</span>
                    <button
                      type="button"
                      className="icon-button icon-button-sm"
                      onClick={() => setQty(l.product.id, 0)}
                      aria-label="Quitar"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="summary-totals">
            <div>
              <span>Subtotal</span>
              <span>{formatBs(subtotal)}</span>
            </div>
            <div>
              <span>Envío</span>
              <span>{deliveryType === "pickup" ? "Mostrador" : delivery === 0 ? "Gratis" : formatBs(delivery)}</span>
            </div>
            <div className="summary-total">
              <span>Total estimado</span>
              <strong>{formatBs(total)}</strong>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={lines.length === 0}>
            Crear pedido
          </button>
        </section>
      </div>
    </form>
  );
}
