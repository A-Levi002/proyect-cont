import Link from "next/link";
import {
  ArrowRight,
  ChefHat,
  Clock,
  Flame,
  ShieldCheck,
  Star,
  Store,
} from "@/components/icons";
import { MenuClient } from "@/components/site/MenuClient";
import { PuestosCarousel } from "@/components/site/PuestosCarousel";
import {
  getBusinessSettings,
  getProducts,
  getPromotions,
  getPuestos,
} from "@/lib/orders";
import { formatBs } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await getBusinessSettings();
  const puestos = await getPuestos(true);
  const products = await getProducts(true);
  const promos = await getPromotions(true);

  const puestoPromos: Record<number, number> = {};
  for (const p of puestos) {
    if (p.promo_percent > 0) puestoPromos[p.id] = p.promo_percent;
  }

  const heroTitle = settings.hero_title || "El sabor de casa, recién salido del sartén.";
  const heroSubtitle =
    settings.hero_subtitle ||
    "Pollo a la broaster crocante, papas doradas, arroz, ensalada y llajua. Elegí tu porción y te lo llevamos caliente a tu puerta.";

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="hero-badge">
              <Flame size={15} /> Pollo a la broaster en Cochabamba
            </span>
            <h1>
              Pollo a la broaster, <span className="hero-highlight">listo para llevar</span>.
            </h1>
            <p className="hero-lead">{heroSubtitle}</p>
            <div className="hero-actions">
              <Link href="#menu" className="btn btn-primary btn-lg">
                Ver el menú <ArrowRight size={18} />
              </Link>
              <Link href="/track" className="btn btn-outline btn-lg">
                Seguir mi pedido
              </Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <strong>2</strong>
                <span>opciones de pollo</span>
              </div>
              <div className="hero-stat">
                <strong>17:00 a 23:00</strong>
                <span>atención todos los días</span>
              </div>
              <div className="hero-stat">
                <strong>Para llevar</strong>
                <span>pedí y recogé en el local</span>
              </div>
            </div>
          </div>
          <div className="hero-visual">
            <img className="hero-img" src="/img/hero.jpg" alt="Pollo a la broaster listo para servir" />
            <div className="float-card one">
              <span className="float-card-icon">
                <Store size={18} />
              </span>
              <div>
                <strong>Atención en el local</strong>
                <span>Pedidos para llevar</span>
              </div>
            </div>
            <div className="float-card two">
              <span className="float-card-icon">
                <Star size={18} />
              </span>
              <div>
                <strong>Receta de la casa</strong>
                <span>Arroz, papa y fideo</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Franja de confianza */}
      <section className="trust-strip">
        <div className="container trust-grid">
          <div className="trust-item">
            <span className="trust-icon">
              <ChefHat size={20} />
            </span>
            <div>
              <strong>Recién hecho</strong>
              <span>Se cocina cuando pedís</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-icon">
              <Store size={20} />
            </span>
            <div>
              <strong>Pedidos para llevar</strong>
              <span>Pedí y recogé en el local</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-icon">
              <ShieldCheck size={20} />
            </span>
            <div>
              <strong>Pago fácil</strong>
              <span>Efectivo, QR, tarjeta o transferencia</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-icon">
              <Clock size={20} />
            </span>
            <div>
              <strong>Abierto todos los días</strong>
              <span>De 17:00 a 23:00</span>
            </div>
          </div>
        </div>
      </section>

      {/* Puestos / porciones */}
      <section className="section" id="puestos">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Nuestro menú</span>
            <h2>Elige tu pollo</h2>
            <p>
              Elegí tu opción de pollo a la broaster. Se sirve con arroz, papa y fideo, listo para disfrutar en el local o para llevar.
            </p>
          </div>
          <PuestosCarousel puestos={puestos} />
        </div>
      </section>

      {/* Menú */}
      <section className="section section-alt" id="menu">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Armá tu pedido</span>
            <h2>Menú completo</h2>
            <p>
              Sumá tus productos al carrito y confirmá tu pedido. Pasás a recogerlo por nuestro local.
            </p>
          </div>
          <MenuClient products={products} puestoPromos={puestoPromos} />
        </div>
      </section>

      {/* Promociones */}
      {promos.length > 0 && (
        <section className="section" id="promos">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Ahorrá en tu pedido</span>
              <h2>Promociones vigentes</h2>
              <p>Ingresá el código del cupón en el checkout y el descuento se aplica al instante.</p>
            </div>
            <div className="promos-grid">
              {promos.map((promo) => (
                <article className="promo-card" key={promo.id}>
                  <span className="eyebrow">Cupón</span>
                  <span className="promo-code">{promo.code}</span>
                  <h3>
                    {promo.kind === "percent"
                      ? `${promo.value}% de descuento`
                      : promo.kind === "amount"
                        ? `Bs ${(promo.value / 100).toFixed(0)} de descuento`
                        : "Envío gratis"}
                  </h3>
                  <p>
                    {promo.description}
                    {promo.min_cents > 0
                      ? ` Compra mínima de ${formatBs(promo.min_cents)}.`
                      : ""}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Pasos */}
      <section className="section section-alt">
        <div className="container">
          <div className="section-head center">
            <span className="eyebrow">Así de simple</span>
            <h2>¿Cómo pedir?</h2>
            <p>Tres pasos y tu pedido queda listo para recoger.</p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">1</div>
              <h3>Elegí tu porción</h3>
              <p>Elegí tu pollo y la bebida que quieras. Ajustá las cantidades a gusto.</p>
            </div>
            <div className="step-card">
              <div className="step-num">2</div>
              <h3>Confirmá tus datos</h3>
              <p>Indicá tus datos, la forma de pago y confirmá tu pedido para llevar.</p>
            </div>
            <div className="step-card">
              <div className="step-num">3</div>
              <h3>Seguí tu pedido</h3>
              <p>Te damos un código para ver cuándo tu pedido está en preparación y listo para recoger.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-banner">
            <div>
              <h2>¿Ya tenés hambre? Hacé tu pedido.</h2>
              <p>
                Estamos en {settings.address || "Av. Reducto entre calle Loa y calle Cochabamba"}. Atención en el local y pedidos para llevar.
              </p>
            </div>
            <Link href="#menu" className="btn btn-lg">
              Pedir ahora <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
