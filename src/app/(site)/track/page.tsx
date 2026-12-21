import type { Metadata } from "next";
import { TrackForm } from "@/components/site/TrackForm";
import { StatusBadge, PaymentBadge } from "@/components/panel/StatusBadge";
import { getOrderByCode } from "@/lib/orders";
import {
  DELIVERY_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type DeliveryType,
  type OrderStatus,
} from "@/lib/constants";
import { formatBs } from "@/lib/money";
import { formatDateTimeBo } from "@/lib/dates";
import { Check, CircleCheck, CircleX, Clock, MapPin, Receipt, Truck } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Seguimiento de pedido" };

const STEP_META: Record<string, { label: string; description: Record<"delivery" | "pickup", string> }> = {
  nuevo: {
    label: "Pedido recibido",
    description: {
      delivery: "Recibimos tu pedido y lo enviamos a cocina.",
      pickup: "Recibimos tu pedido y lo enviamos a cocina.",
    },
  },
  preparando: {
    label: "En preparación",
    description: {
      delivery: "Estamos preparando tu pedido.",
      pickup: "Estamos preparando tu pollo y las guarniciones.",
    },
  },
  listo: {
    label: "Listo para recoger",
    description: {
      delivery: "Tu pedido está listo.",
      pickup: "Tu pedido está listo. Podés pasar a recogerlo por el local.",
    },
  },
  en_camino: {
    label: "En camino",
    description: {
      delivery: "El repartidor ya salió con tu pedido.",
      pickup: "Tu pedido está listo para retirar en el local.",
    },
  },
  entregado: {
    label: "Entregado",
    description: {
      delivery: "Pedido entregado. ¡Buen provecho!",
      pickup: "Pedido entregado. ¡Buen provecho!",
    },
  },
};

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; nuevo?: string }>;
}) {
  const sp = await searchParams;
  const code = (sp.code || "").trim().toUpperCase();
  const data = code ? await getOrderByCode(code) : null;

  const steps: OrderStatus[] =
    data?.order.delivery_type === "pickup"
      ? ["nuevo", "preparando", "listo", "entregado"]
      : ["nuevo", "preparando", "listo", "en_camino", "entregado"];

  const currentIndex = data ? steps.indexOf(data.order.status) : -1;
  const isCancelled = data?.order.status === "cancelado";

  return (
    <div className="track-page">
      <div className="container track-shell">
        <div className="page-intro">
          <span className="eyebrow">Seguimiento</span>
          <h1>¿Dónde está mi pedido?</h1>
          <p>Ingresá el código que te dimos al confirmar tu pedido (empieza con PB-).</p>
        </div>
        <TrackForm initialCode={code} />

        {code && !data && (
          <div className="card track-result">
            <div className="track-head">
              <div>
                <h2>No encontramos el pedido {code}</h2>
                <p>Revisá que el código esté completo, sin espacios. Ejemplo: PB-AB12C.</p>
              </div>
            </div>
          </div>
        )}

        {data && (
          <div className="track-result">
            {sp.nuevo === "1" && (
              <div className="track-success-banner">
                <CircleCheck size={21} />
                <span>
                  ¡Pedido confirmado! Guardá tu código <strong>{data.order.code}</strong> para
                  seguir el estado.
                </span>
              </div>
            )}

            <section className="card">
              <div className="track-head">
                <div>
                  <span className="eyebrow">Pedido</span>
                  <h2>{data.order.code}</h2>
                  <p>
                    Realizado el {formatDateTimeBo(data.order.created_at)} ·{" "}
                    {DELIVERY_TYPE_LABELS[data.order.delivery_type as DeliveryType]}
                  </p>
                </div>
                <div className="actions-row">
                  <StatusBadge status={data.order.status} />
                  <PaymentBadge status={data.order.payment_status} />
                </div>
              </div>

              {isCancelled ? (
                <div className="flash flash-err" style={{ marginBottom: 0 }}>
                  <CircleX size={19} />
                  <span>Este pedido fue cancelado. Si fue un error, escribinos o hacé un nuevo pedido.</span>
                </div>
              ) : (
                <div className="track-timeline">
                  {steps.map((step, index) => {
                    const meta = STEP_META[step];
                    const done = currentIndex > index || data.order.status === "entregado";
                    const current = currentIndex === index && data.order.status !== "entregado";
                    const event = data.events.find((e: any) => e.status === step);
                    return (
                      <div
                        key={step}
                        className={`track-step ${done ? "is-done" : ""} ${current ? "is-current" : ""}`}
                      >
                        <span className="track-dot">
                          {done ? <Check size={14} /> : current ? <Clock size={14} /> : null}
                        </span>
                        <div className="track-step-body">
                          <strong>{meta.label}</strong>
                          <span>{meta.description[data.order.delivery_type as keyof typeof meta.description]}</span>
                          {event && (
                            <span style={{ display: "block", marginTop: 2 }}>
                              {formatDateTimeBo(event.created_at)}
                              {event.note ? ` · ${event.note}` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="panel-grid two" style={{ marginBottom: 0 }}>
              <section className="card">
                <h2>Entrega y pago</h2>
                <div className="track-info-grid">
                  <div className="track-info-item">
                    <span>Cliente</span>
                    <strong>{data.order.customer_name}</strong>
                  </div>
                  <div className="track-info-item">
                    <span>Teléfono</span>
                    <strong>{data.order.customer_phone}</strong>
                  </div>
                  <div className="track-info-item">
                    <span>Entrega</span>
                    <strong>{DELIVERY_TYPE_LABELS[data.order.delivery_type as DeliveryType]}</strong>
                  </div>
                  <div className="track-info-item">
                    <span>Forma de pago</span>
                    <strong>
                      {PAYMENT_METHOD_LABELS[data.order.payment_method as keyof typeof PAYMENT_METHOD_LABELS] ??
                        data.order.payment_method}
                    </strong>
                  </div>
                  {data.order.delivery_type === "delivery" && (
                    <div className="track-info-item" style={{ gridColumn: "1 / -1" }}>
                      <span>Dirección</span>
                      <strong>
                        <MapPin size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                        {data.order.address}
                        {data.order.reference ? ` · ${data.order.reference}` : ""}
                      </strong>
                    </div>
                  )}
                  {data.order.notes && (
                    <div className="track-info-item" style={{ gridColumn: "1 / -1" }}>
                      <span>Notas</span>
                      <strong>{data.order.notes}</strong>
                    </div>
                  )}
                </div>
              </section>

              <section className="card">
                <h2>
                  <Receipt size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
                  Tu pedido
                </h2>
                <ul className="track-items">
                  {data.items.map((item: any) => (
                    <li key={item.id}>
                      <span>
                        {item.qty} × {item.name}
                      </span>
                      <strong>{formatBs(item.line_total_cents)}</strong>
                    </li>
                  ))}
                </ul>
                <div className="summary-totals">
                  {data.order.promo_discount_cents > 0 && (
                    <div className="discount">
                      <span>Descuento promo</span>
                      <span>−{formatBs(data.order.promo_discount_cents)}</span>
                    </div>
                  )}
                  {data.order.coupon_discount_cents > 0 && (
                    <div className="discount">
                      <span>Cupón {data.order.promo_code}</span>
                      <span>−{formatBs(data.order.coupon_discount_cents)}</span>
                    </div>
                  )}
                  <div>
                    <span>Entrega</span>
                    <span>Retiro en local</span>
                  </div>
                  <div className="summary-total">
                    <span>Total</span>
                    <strong>{formatBs(data.order.total_cents)}</strong>
                  </div>
                </div>
              </section>
            </div>

            {data.events.length > 0 && (
              <section className="card">
                <h2>
                  <Clock size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
                  Historial del pedido
                </h2>
                <ul className="track-events">
                  {data.events.map((event: any) => (
                    <li key={event.id}>
                      <span>{event.note || event.status}</span>
                      <span>{formatDateTimeBo(event.created_at)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
