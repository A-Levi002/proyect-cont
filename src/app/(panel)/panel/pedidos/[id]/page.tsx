import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getOrderById } from "@/lib/orders";
import {
  DELIVERY_TYPE_LABELS,
  NEXT_STATUS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type DeliveryType,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/constants";
import { formatBs } from "@/lib/money";
import { formatDateTimeBo } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { PaymentBadge, StatusBadge } from "@/components/panel/StatusBadge";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import {
  cancelOrderAction,
  setOrderStatusAction,
} from "@/app/actions/panel-orders";
import { ArrowLeft, Check, MapPin, Phone, Receipt, User } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Detalle de pedido" };

export default async function PedidoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser();
  if (user.role === "dueno") redirect("/panel/reportes");
  const isEmployee = user.role === "empleado";
  const { id } = await params;
  const sp = await searchParams;
  const numericId = Number(id);
  const data = Number.isInteger(numericId) ? await getOrderById(numericId) : null;
  if (!data) notFound();

  const { order, items, events } = data;
  const status = order.status as OrderStatus;
  const done = status === "entregado" || status === "cancelado";
  let next: OrderStatus | null = NEXT_STATUS[status] ?? null;
  if (status === "listo" && order.delivery_type === "pickup") next = "entregado";
  const redirectTo = `/panel/pedidos/${order.id}`;

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />

      <div className="page-head">
        <div>
          <Link href="/panel/pedidos" className="link-strong" style={{ fontSize: "0.84rem" }}>
            <ArrowLeft size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> Volver a pedidos
          </Link>
          <h1 style={{ marginTop: 6 }}>Pedido {order.code}</h1>
          <p>
            Creado el {formatDateTimeBo(order.created_at)} · Canal{" "}
            {order.channel === "web" ? "Sitio web" : order.channel === "whatsapp" ? "WhatsApp" : "Mostrador"}
          </p>
        </div>
        <div className="page-actions">
          <StatusBadge status={order.status} />
          <PaymentBadge status={order.payment_status} />
        </div>
      </div>

      {!done && isEmployee && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-head" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ marginBottom: 4 }}>Confirmación del pedido</h2>
              <p className="muted" style={{ fontSize: "0.84rem" }}>Actualiza el estado o cancela el pedido si el cliente lo solicita.</p>
            </div>
          </div>
          <div className="actions-row">
            {next && (
              <form action={setOrderStatusAction} className="inline-form">
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="status" value={next} />
                <input type="hidden" name="redirectTo" value={redirectTo} />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Check size={15} /> Pasar a {ORDER_STATUS_LABELS[next]}
                </button>
              </form>
            )}
            <form action={cancelOrderAction} className="inline-form">
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <ConfirmButton
                message={`¿Cancelar el pedido ${order.code}? Esta acción no se puede deshacer.`}
                className="btn btn-outline btn-sm"
              >
                Cancelar pedido
              </ConfirmButton>
            </form>
          </div>
        </div>
      )}

      <div className="order-detail-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <Receipt size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Productos
            </h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className="num">Cant.</th>
                    <th className="num">P. unit.</th>
                    <th className="num">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item: any) => (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-main">
                          <strong>{item.name}</strong>
                          <span>{item.category}</span>
                        </div>
                      </td>
                      <td className="num">{item.qty}</td>
                      <td className="num">{formatBs(item.unit_price_cents)}</td>
                      <td className="num">{formatBs(item.line_total_cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="summary-totals" style={{ marginTop: 14 }}>
              <div>
                <span>Subtotal</span>
                <span>{formatBs(order.subtotal_cents)}</span>
              </div>
              {order.promo_discount_cents > 0 && (
                <div className="discount">
                  <span>Descuento por promoción</span>
                  <span>−{formatBs(order.promo_discount_cents)}</span>
                </div>
              )}
              {order.coupon_discount_cents > 0 && (
                <div className="discount">
                  <span>Cupón {order.promo_code}</span>
                  <span>−{formatBs(order.coupon_discount_cents)}</span>
                </div>
              )}
              <div>
                <span>Envío</span>
                <span>{order.delivery_cents > 0 ? formatBs(order.delivery_cents) : "Gratis"}</span>
              </div>
              <div className="summary-total">
                <span>Total</span>
                <strong>{formatBs(order.total_cents)}</strong>
              </div>
            </div>
          </section>

          <section className="card">
            <h2>Historial del pedido</h2>
            {events.length === 0 ? (
              <p className="muted">Sin eventos registrados.</p>
            ) : (
              <div className="timeline">
                {events.map((event: any) => (
                  <div className="timeline-item" key={event.id}>
                    <strong>
                      {ORDER_STATUS_LABELS[event.status as OrderStatus] ?? event.status}
                      {event.user_name ? ` · ${event.user_name}` : ""}
                    </strong>
                    <span>{event.note}</span>
                    <span style={{ display: "block" }}>{formatDateTimeBo(event.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <User size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Cliente y entrega
            </h2>
            <div className="detail-list" style={{ gridTemplateColumns: "1fr" }}>
              <div className="detail-item">
                <span>Cliente</span>
                <strong>{order.customer_name}</strong>
              </div>
              <div className="detail-item">
                <span>Teléfono</span>
                <strong>
                  <Phone size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                  {order.customer_phone}
                </strong>
              </div>
              <div className="detail-item">
                <span>Entrega</span>
                <strong>{DELIVERY_TYPE_LABELS[order.delivery_type as DeliveryType]}</strong>
              </div>
              {order.delivery_type === "delivery" && (
                <div className="detail-item">
                  <span>Dirección</span>
                  <strong>
                    <MapPin size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                    {order.address}
                    {order.reference ? ` · ${order.reference}` : ""}
                  </strong>
                </div>
              )}
              <div className="detail-item">
                <span>Forma de pago</span>
                <strong>
                  {PAYMENT_METHOD_LABELS[order.payment_method as PaymentMethod] ?? order.payment_method}
                </strong>
              </div>
              {order.notes && (
                <div className="detail-item">
                  <span>Notas</span>
                  <strong>{order.notes}</strong>
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <h2>Seguimiento del cliente</h2>
            <p className="muted" style={{ fontSize: "0.86rem", marginBottom: 10 }}>
              El cliente puede ver el estado en el sitio con este código:
            </p>
            <Link href={`/track?code=${order.code}`} target="_blank" className="btn btn-outline btn-sm btn-block">
              Abrir seguimiento público · {order.code}
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
