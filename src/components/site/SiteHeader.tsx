"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "./CartProvider";
import { Menu, ShoppingCart, X } from "@/components/icons";

const LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/#menu", label: "Menú" },
  { href: "/#promos", label: "Promociones" },
  { href: "/track", label: "Seguir pedido" },
  { href: "/#contacto", label: "Contacto" },
];

export function SiteHeader({ businessName }: { businessName: string }) {
  const { count, open } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" onClick={() => setMobileOpen(false)}>
          <img src="/img/logo-pollo.jpg" alt="" width={44} height={44} />
          <span>
            <strong>{businessName}</strong>
            <small>Pollo a la broaster · Cochabamba</small>
          </span>
        </Link>

        <nav className={`site-nav ${mobileOpen ? "is-open" : ""}`} aria-label="Principal">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)}>
              {l.label}
            </Link>
          ))}

        </nav>

        <div className="header-actions">
          <button type="button" className="cart-button" onClick={open} aria-label="Abrir carrito">
            <ShoppingCart size={20} />
            <span className="cart-button-label">Carrito</span>
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
          <button
            type="button"
            className="icon-button mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
