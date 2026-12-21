"use client";

import { useMemo, useState } from "react";
import type { ProductRow } from "@/lib/orders";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/constants";
import { formatBs } from "@/lib/money";
import { useCart } from "./CartProvider";
import { Minus, Plus, Search } from "@/components/icons";

const CATEGORIES: ProductCategory[] = ["pollo", "gaseosa", "extra"];

export function MenuClient({
  products,
  puestoPromos,
}: {
  products: ProductRow[];
  puestoPromos: Record<number, number>;
}) {
  const [category, setCategory] = useState<ProductCategory>("pollo");
  const [query, setQuery] = useState("");
  const { items, add, setQty } = useCart();

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (p.category !== category) return false;
      if (!q) return true;
      return `${p.name} ${p.variant} ${p.size} ${p.description}`.toLowerCase().includes(q);
    });
  }, [products, category, query]);

  const qtyOf = (productId: number) => items.find((i) => i.productId === productId)?.qty ?? 0;

  return (
    <div className="menu-client">
      <div className="menu-toolbar">
        <div className="menu-tabs" role="tablist" aria-label="Categorías del menú">
          {CATEGORIES.filter((c) => (counts[c] ?? 0) > 0).map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={category === c}
              className={`menu-tab ${category === c ? "is-active" : ""}`}
              onClick={() => setCategory(c)}
            >
              <span>{CATEGORY_LABELS[c]}</span>
              <em>{counts[c] ?? 0}</em>
            </button>
          ))}
        </div>
        <label className="menu-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Buscar en el menú…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar en el menú"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="menu-empty">No encontramos productos con esa búsqueda.</p>
      ) : (
        <div className="product-grid">
          {filtered.map((p) => {
            const qty = qtyOf(p.id);
            const promo = p.puesto_id ? puestoPromos[p.puesto_id] ?? 0 : 0;
            const finalPrice = promo > 0 ? Math.round((p.price_cents * (100 - promo)) / 100) : p.price_cents;
            const label = [p.variant, p.size].filter(Boolean).join(" · ");
            return (
              <article className="product-card" key={p.id}>
                <div className="product-media">
                  <img src={p.image || "/img/producto-pollo.svg"} alt={p.name} loading="lazy" />
                  {promo > 0 && <span className="badge badge-promo">−{promo}%</span>}
                  {label && <span className="product-chip">{label}</span>}
                </div>
                <div className="product-body">
                  <div className="product-title-row">
                    <h3>{p.name}</h3>
                    <div className="product-price">
                      {promo > 0 && <s>{formatBs(p.price_cents)}</s>}
                      <strong>{formatBs(finalPrice)}</strong>
                    </div>
                  </div>
                  <p>{p.description}</p>
                  {qty > 0 ? (
                    <div className="add-row">
                      <div className="qty-control qty-control-lg">
                        <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label="Restar uno">
                          <Minus size={16} />
                        </button>
                        <span>{qty}</span>
                        <button type="button" onClick={() => setQty(p.id, qty + 1)} aria-label="Sumar uno">
                          <Plus size={16} />
                        </button>
                      </div>
                      <span className="added-label">En tu pedido</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-add"
                      onClick={() =>
                        add(
                          {
                            productId: p.id,
                            name: p.name,
                            price_cents: p.price_cents,
                            image: p.image,
                            variant: p.variant,
                            size: p.size,
                            category: p.category,
                          },
                          1
                        )
                      }
                    >
                      <Plus size={16} /> Agregar
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
