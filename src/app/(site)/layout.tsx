import type { ReactNode } from "react";
import Link from "next/link";
import { CartProvider } from "@/components/site/CartProvider";
import { SiteHeader } from "@/components/site/SiteHeader";
import { CartDrawer } from "@/components/site/CartDrawer";
import { getBusinessSettings } from "@/lib/orders";
import { Clock, MapPin, Phone } from "@/components/icons";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const settings = await getBusinessSettings();
  const businessName = settings.business_name || "Pollería El Buen Sabor";
  const year = new Date().getFullYear();

  return (
    <CartProvider>
      <div className="site">
        <SiteHeader businessName={businessName} />
        <main>{children}</main>

        <footer className="site-footer" id="contacto">
          <div className="container">
            <div className="footer-grid">
              <div className="footer-brand">
                <Link href="/" className="brand">
                  <img src="/img/logo-pollo.jpg" alt="" width={44} height={44} />
                  <span>
                    <strong>{businessName}</strong>
                    <small>Pollo a la broaster · Cochabamba</small>
                  </span>
                </Link>
                <p>
                  Pollo a la broaster recién hecho, con arroz, papa y fideo. Pedidos online para recoger en el local.
                </p>
              </div>

              <div className="footer-col">
                <h3>Contacto</h3>
                <ul>
                  <li>
                    <MapPin size={16} />
                    <span>{settings.address || "Av. Heroínas esq. Ayacucho, Cochabamba"}</span>
                  </li>
                  <li>
                    <Phone size={16} />
                    <span>{settings.phone || "4 123 4567"}</span>
                  </li>
                  <li>
                    <Clock size={16} />
                    <span>{settings.hours || "Lunes a domingo de 11:30 a 23:00"}</span>
                  </li>
                </ul>
              </div>

              <div className="footer-col">
                <h3>Navegación</h3>
                <ul>
                  <li>
                    <Link href="/">Inicio</Link>
                  </li>
                  <li>
                    <Link href="/#menu">Menú completo</Link>
                  </li>
                  <li>
                    <Link href="/#promos">Promociones</Link>
                  </li>
                  <li>
                    <Link href="/track">Seguir mi pedido</Link>
                  </li>

                </ul>
              </div>

              <div className="footer-col">
                <h3>Formas de pago</h3>
                <ul>
                  <li>Efectivo al recoger</li>
                  <li>QR y transferencia</li>
                  <li>Tarjeta</li>
                </ul>
                <div className="footer-payments" style={{ marginTop: 12 }}>
                  <span>Efectivo</span>
                  <span>QR</span>
                  <span>Tarjeta</span>
                  <span>Transferencia</span>
                </div>
              </div>
            </div>
            <div className="footer-bottom">
              <p>
                © {year} {businessName}. Hecho en Cochabamba con receta de familia.
              </p>
              <p>Atención en el local y pedidos para llevar · Con código de seguimiento</p>
            </div>
          </div>
        </footer>

        <CartDrawer />
      </div>
    </CartProvider>
  );
}
