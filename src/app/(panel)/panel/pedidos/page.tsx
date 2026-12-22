import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listOrders } from "@/lib/orders";
import {
  DELIVERY_TYPE_LABELS,
  NEXT_STATUS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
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
import { Plus, Search } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedidos" };

function nextStatusFor(status: OrderStatus, deliveryType: string): OrderStatus | null {
  if (status === "listo" && deliveryType === "pickup") return "entregado";
  if (status === "listo" && deliveryType === "delivery") return "en_camino";
  return NEXT_STATUS[status] ?? null;
}

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; ok?: string; err?: string }>;
}) {
  const user = await requirePageUser();
  if (user.role === "dueno") redirect("/panel/reportes");
  const sp = await searchParams;
  const isEmployee = user.role === "empleado";
  const statusFilter = sp.status && ORDER_STATUSES.includes(sp.status as OrderStatus) ? sp.status : "todos";
  const q = (sp.q || "").trim();

  let countRows: { status: string; n: number }[] = [];
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");
  if (hasSupabase()) {
    const { data } = await getSupabase().from("orders").select("status");
    const map = new Map<string, number>();
    for (const o of (data||[]) as any[]) map.set(o.status, (map.get(o.status)||0)+1);
    countRows = Array.from(map.entries()).map(([status,n])=>({status,n}));
  } else {
    const db = getDb();
    countRows = db.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status").all() as { status: string; n: number }[];
  }
  const countOf = (s: string) => countRows.find((r) => r.status === s)?.n ?? 0;
  const totalAll = countRows.reduce((sum, r) => sum + r.n, 0);

  const orders = await listOrders({ status: statusFilter === "todos" ? undefined : statusFilter, search: q || undefined, limit: 150 });
  const redirectTo = statusFilter === "todos" ? "/panel/pedidos" : `/panel/pedidos?status=${statusFilter}`;

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />

      <div className="page-head">
        <div>
          <h1>{isEmployee ? "Pedidos y confirmaciones" : "Pedidos"}</h1>
          <p>{isEmployee
            ? "Confirma el estado de los pedidos y marca los cobros cuando corresponda. No registres pedidos nuevos (el cliente los hace desde la web)."
            : "Gestioná los pedidos del sitio, WhatsApp y mostrador. Los cambios se registran en auditoría."}</p>
        </div>
        <div className="page-actions">
          {!isEmployee && (
            <Link href="/panel/pedidos/nuevo" className="btn btn-primary btn-sm">
              <Plus size={16} /> Nuevo pedido
            </Link>
          )}
        </div>
      </div>

      <div className="filter-tabs">
        <Link href={q ? `/panel/pedidos?q=${encodeURIComponent(q)}` : "/panel/pedidos"} className={`filter-tab ${statusFilter === "todos" ? "is-active" : ""}`}>
          Todos <em>{totalAll}</em>
        </Link>
        {ORDER_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/panel/pedidos?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`filter-tab ${statusFilter === s ? "is-active" : ""}`}
          >
            {ORDER_STATUS_LABELS[s]} <em>{countOf(s)}</em>
          </Link>
        ))}
      </div>

      <form className="filter-bar" action="/panel/pedidos" method="get">
        {statusFilter !== "todos" && <input type="hidden" name="status" value={statusFilter} />}
        <label className="field" style={{ flex: 1, minWidth: 220 }}>
          <span>Buscar por código, cliente o teléfono</span>
          <input name="q" defaultValue={q} placeholder="Ej. PB-AB12C o Ana" />
        </label>
        <button type="submit" className="btn btn-outline btn-sm">
          <Search size={15} /> Buscar
        </button>
        {q && (
          <Link href={statusFilter === "todos" ? "/panel/pedidos" : `/panel/pedidos?status=${statusFilter}`} className="btn btn-ghost btn-sm">
            Limpiar
          </Link>
        )}
      </form>

      {orders.length === 0 ? (
        <div className="card">
          <p className="empty-note">
            No hay pedidos para mostrar con este filtro.
            {q ? ` No encontramos resultados para «${q}».` : ""}
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Entrega</th>
                <th>Pago</th>
                <th className="num">Total</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const next = nextStatusFor(o.status, o.delivery_type);
                const done = o.status === "entregado" || o.status === "cancelado";
                return (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/panel/pedidos/${o.id}`} className="link-strong">
                        {o.code}
                      </Link>
                      <div className="muted" style={{ fontSize: "0.74rem" }}>
                        {formatDateTimeBo(o.created_at)}
                      </div>
                    </td>
                    <td>
                      <div className="cell-main">
                        <strong>{o.customer_name}</strong>
                        <span>{o.customer_phone}</span>
                      </div>
                    </td>
                    <td>
                      <div className="cell-main">
                        <strong>{o.delivery_type === "delivery" ? "Delivery" : "Retiro"}</strong>
                        <span>{o.channel === "web" ? "Web" : o.channel === "whatsapp" ? "WhatsApp" : "Mostrador"}</span>
                      </div>
                    </td>
                    <td>
                      <div className="cell-main">
                        <strong>
                          {PAYMENT_METHOD_LABELS[o.payment_method as PaymentMethod] ?? o.payment_method}
                        </strong>
                        <span>
                          <PaymentBadge status={o.payment_status} />
                        </span>
                      </div>
                    </td>
                    <td className="num">{formatBs(o.total_cents)}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      {isEmployee ? (
                        <details className="actions-menu">
                          <summary>Acciones</summary>
                          <div className="actions-menu-body">
                            {next && !done && (
                              <form action={setOrderStatusAction} className="inline-form">
                                <input type="hidden" name="orderId" value={o.id} />
                                <input type="hidden" name="status" value={next} />
                                <input type="hidden" name="redirectTo" value={redirectTo} />
                                <button type="submit" className="btn btn-primary btn-sm">
                                  {ORDER_STATUS_LABELS[next]}
                                </button>
                              </form>
                            )}
                            {!done && (
                              <form action={cancelOrderAction} className="inline-form">
                                <input type="hidden" name="orderId" value={o.id} />
                                <input type="hidden" name="redirectTo" value={redirectTo} />
                                <ConfirmButton
                                  message={`¿Cancelar el pedido ${o.code}? Esta acción no se puede deshacer.`}
                                  className="btn btn-outline btn-sm"
                                >
                                  Cancelar pedido
                                </ConfirmButton>
                              </form>
                            )}
                            <Link href={`/panel/pedidos/${o.id}`} className="btn btn-ghost btn-sm">
                              Ver detalle
                            </Link>
                          </div>
                        </details>
                      ) : (
                        <div className="actions-row">
                          <Link href={`/panel/pedidos/${o.id}`} className="btn btn-ghost btn-sm">
                            Ver detalle
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
