"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";
import { Minus, Plus, ShoppingCart, Trash2, X } from "@/components/icons";
import { formatBs } from "@/lib/money";

export function CartDrawer() {
  const { items, isOpen, close, setQty, remove, subtotalCents, count, clear } = useCart();
  if (!isOpen) return null;

  return (
    <div className="cart-drawer-root" role="dialog" aria-modal="true" aria-label="Tu pedido">
      <button type="button" className="cart-overlay" onClick={close} aria-label="Cerrar carrito" />
      <aside className="cart-panel">
        <header className="cart-panel-head">
          <div>
            <span className="eyebrow">Tu pedido</span>
            <h2>Carrito {count > 0 && <span className="cart-count-inline">{count}</span>}</h2>
          </div>
          <button type="button" className="icon-button" onClick={close} aria-label="Cerrar">
            <X size={22} />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <div className="cart-empty-icon">
              <ShoppingCart size={34} />
            </div>
            <h3>Tu carrito está vacío</h3>
            <p>Elegí tu porción favorita de pollo a la broaster y sumá bebidas o extras.</p>
            <Link href="/#menu" className="btn btn-primary" onClick={close}>
              Ver el menú
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map((item) => {
                const label = [item.variant, item.size].filter(Boolean).join(" · ");
                return (
                  <div className="cart-item" key={item.productId}>
                    {item.image ? (
                      <img src={item.image} alt="" className="cart-item-img" />
                    ) : (
                      <div className="cart-item-img cart-item-img-placeholder" />
                    )}
                    <div className="cart-item-body">
                      <strong>{item.name}</strong>
                      {label && <span className="cart-item-variant">{label}</span>}
                      <span className="cart-item-price">{formatBs(item.price_cents)}</span>
                      <div className="qty-control">
                        <button
                          type="button"
                          onClick={() => setQty(item.productId, item.qty - 1)}
                          aria-label="Restar uno"
                        >
                          <Minus size={15} />
                        </button>
                        <span>{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(item.productId, item.qty + 1)}
                          aria-label="Sumar uno"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          className="qty-remove"
                          onClick={() => remove(item.productId)}
                          aria-label="Quitar del carrito"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <strong className="cart-item-total">{formatBs(item.price_cents * item.qty)}</strong>
                  </div>
                );
              })}
            </div>

            <footer className="cart-panel-foot">
              <div className="cart-subtotal">
                <span>Subtotal</span>
                <strong>{formatBs(subtotalCents)}</strong>
              </div>
              <p className="cart-note">
                El envío se calcula en el checkout según tu zona y promociones.
              </p>
              <Link href="/checkout" className="btn btn-primary btn-block btn-lg" onClick={close}>
                Ir a pagar
              </Link>
              <div className="cart-foot-row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={close}>
                  Seguir eligiendo
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>
                  Vaciar
                </button>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
