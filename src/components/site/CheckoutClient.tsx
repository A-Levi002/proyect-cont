"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "./CartProvider";
import { quoteCartAction, placeOrderAction } from "@/app/actions/public";
import type { Pricing } from "@/lib/orders";
import type { DeliveryType, PaymentMethod } from "@/lib/constants";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { formatBs } from "@/lib/money";
import {
  Banknote,
  CreditCard,
  QrCode,
  ShoppingCart,
  Store,
  Tag,
  Truck,
} from "@/components/icons";

const PAYMENT_ICONS: Record<PaymentMethod, React.ReactNode> = {
  efectivo: <Banknote size={20} />,
  qr: <QrCode size={20} />,
  tarjeta: <CreditCard size={20} />,
  transferencia: <Store size={20} />,
};

export function CheckoutClient({ deliveryFeeCents }: { deliveryFeeCents: number }) {
  const router = useRouter();
  const { items, ready, subtotalCents, clear, setQty, remove } = useCart();

  const [deliveryType] = useState<DeliveryType>("pickup");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [quote, setQuote] = useState<Pricing | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const itemsKey = items.map((i) => `${i.productId}:${i.qty}`).join(",");

  useEffect(() => {
    if (!ready) return;
    if (items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    quoteCartAction(
      items.map((i) => ({ productId: i.productId, qty: i.qty })),
      appliedPromo,
      deliveryType
    )
      .then((p) => {
        if (!cancelled) setQuote(p);
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [itemsKey, appliedPromo, deliveryType, ready, items]);

  function applyPromo(e: React.FormEvent) {
    e.preventDefault();
    setAppliedPromo(promoInput.trim().toUpperCase());
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (items.length === 0) {
      setError("Tu carrito está vacío.");
      return;
    }
    if (quote?.couponError) {
      setError(quote.couponError);
      return;
    }
    const form = new FormData(e.currentTarget);
    form.set("items", JSON.stringify(items.map((i) => ({ productId: i.productId, qty: i.qty }))));
    form.set("deliveryType", deliveryType);
    form.set("paymentMethod", paymentMethod);
    form.set("promoCode", appliedPromo);
    setSubmitting(true);
    try {
      const result = await placeOrderAction(form);
      if (!result.ok) {
        setError(result.error || "No pudimos crear el pedido.");
        setSubmitting(false);
        return;
      }
      clear();
      router.push(`/track?code=${encodeURIComponent(result.code)}&nuevo=1`);
    } catch {
      setError("No pudimos crear el pedido. Intentá nuevamente.");
      setSubmitting(false);
    }
  }

  if (!ready) {
    return <div className="checkout-loading">Cargando tu pedido…</div>;
  }

  if (items.length === 0) {
    return (
      <div className="empty-state card">
        <div className="empty-state-icon">
          <ShoppingCart size={34} />
        </div>
        <h2>Tu carrito está vacío</h2>
        <p>Agregá pollo a la broaster o gaseosas para hacer tu pedido.</p>
        <Link href="/#menu" className="btn btn-primary">
          Ver el menú
        </Link>
      </div>
    );
  }

  return (
    <form className="checkout-grid" onSubmit={handleSubmit}>
      <div className="checkout-main">
        <section className="card checkout-section">
          <h2>1. Tus datos</h2>
          <div className="form-grid two">
            <label className="field">
              <span>Nombre completo *</span>
              <input name="customerName" required minLength={2} placeholder="Ej. Ana Rodríguez" autoComplete="name" />
            </label>
            <label className="field">
              <span>Teléfono / WhatsApp *</span>
              <input name="customerPhone" required minLength={6} placeholder="Ej. 71234567" autoComplete="tel" inputMode="tel" />
            </label>
          </div>
        </section>

        <section className="card checkout-section">
          <h2>2. Retiro en local</h2>
          <div className="choice-grid">
            <label className="choice-card is-selected">
              <input type="radio" name="deliveryTypeRadio" checked readOnly />
              <Store size={22} />
              <div>
                <strong>Pedidos para llevar</strong>
                <span>Pasás a recoger por el local · Av. Reducto entre calle Loa y calle Cochabamba</span>
              </div>
            </label>
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>No realizamos delivery. Tu pedido se prepara para recoger en el local.</p>
        </section>

        <section className="card checkout-section">
          <h2>3. Forma de pago</h2>
          <div className="payment-grid">
            {PAYMENT_METHODS.map((m) => (
              <label key={m} className={`choice-card choice-card-sm ${paymentMethod === m ? "is-selected" : ""}`}>
                <input
                  type="radio"
                  name="paymentMethodRadio"
                  checked={paymentMethod === m}
                  onChange={() => setPaymentMethod(m)}
                />
                {PAYMENT_ICONS[m]}
                <strong>{PAYMENT_METHOD_LABELS[m]}</strong>
              </label>
            ))}
          </div>
          <p className="field-hint">
            {paymentMethod === "efectivo"
              ? "Pagás al recoger tu pedido. Tené el monto listo si es posible."
              : paymentMethod === "qr"
                ? "Podés pagar por QR al recoger tu pedido."
                : paymentMethod === "tarjeta"
                  ? "Podés pagar con tarjeta en el local."
                  : "Transferencia bancaria; coordinamos al confirmar."}
          </p>
        </section>

        <section className="card checkout-section">
          <h2>4. Cupón y notas</h2>
          <div className="promo-row">
            <label className="field" style={{ flex: 1 }}>
              <span>Código de cupón</span>
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Ej. BIENVENIDO"
              />
            </label>
            <button type="button" className="btn btn-outline" onClick={applyPromo}>
              <Tag size={16} /> Aplicar
            </button>
          </div>
          {quote?.couponError && <p className="form-error">{quote.couponError}</p>}
          {quote?.promoCode && !quote.couponError && (
            <p className="form-success">
              Cupón {quote.promoCode} aplicado
              {quote.freeDeliveryReason ? ` · ${quote.freeDeliveryReason}` : ""}.
            </p>
          )}
          <label className="field" style={{ marginTop: 14 }}>
            <span>Notas para la cocina o el repartidor</span>
            <textarea name="notes" rows={2} placeholder="Ej. Sin cebolla, timbre 2B, llamar al llegar…" />
          </label>
        </section>
      </div>

      <aside className="checkout-summary card">
        <h2>Resumen del pedido</h2>
        <ul className="summary-items">
          {items.map((item) => {
            const label = [item.variant, item.size].filter(Boolean).join(" · ");
            return (
              <li key={item.productId}>
                <div className="summary-item-info">
                  <strong>{item.name}</strong>
                  {label && <span>{label}</span>}
                  <div className="qty-control qty-control-sm">
                    <button type="button" onClick={() => setQty(item.productId, item.qty - 1)} aria-label="Restar">
                      −
                    </button>
                    <span>{item.qty}</span>
                    <button type="button" onClick={() => setQty(item.productId, item.qty + 1)} aria-label="Sumar">
                      +
                    </button>
                    <button
                      type="button"
                      className="qty-remove"
                      onClick={() => remove(item.productId)}
                      aria-label="Quitar"
                    >
                      ×
                    </button>
                  </div>
                </div>
                <strong>{formatBs(item.price_cents * item.qty)}</strong>
              </li>
            );
          })}
        </ul>

        <div className="summary-totals">
          <div>
            <span>Subtotal</span>
            <span>{formatBs(quote?.subtotalCents ?? subtotalCents)}</span>
          </div>
          {(quote?.promoDiscountCents ?? 0) > 0 && (
            <div className="discount">
              <span>Descuento por promoción</span>
              <span>−{formatBs(quote!.promoDiscountCents)}</span>
            </div>
          )}
          {(quote?.couponDiscountCents ?? 0) > 0 && (
            <div className="discount">
              <span>Cupón {quote!.promoCode}</span>
              <span>−{formatBs(quote!.couponDiscountCents)}</span>
            </div>
          )}
          <div>
            <span>Entrega</span>
            <span>Retiro en local (sin costo)</span>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <strong>{formatBs(quote?.totalCents ?? subtotalCents + (deliveryType === "delivery" ? deliveryFeeCents : 0))}</strong>
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting || quoting}>
          {submitting ? "Enviando pedido…" : "Confirmar pedido"}
        </button>
        <p className="checkout-disclaimer">
          Al confirmar generamos un código de seguimiento para que veas cuándo tu pedido está listo para recoger.
        </p>
        <Link href="/#menu" className="btn btn-ghost btn-block btn-sm">
          Volver al menú
        </Link>
      </aside>
    </form>
  );
}
