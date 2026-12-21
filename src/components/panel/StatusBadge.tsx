import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";

export function StatusBadge({ status }: { status: string }) {
  const label = ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
  return <span className={`status-badge status-${status}`}>{label}</span>;
}

export function PaymentBadge({ status }: { status: string }) {
  return (
    <span className={`status-badge ${status === "pagado" ? "status-pagado" : "status-pendiente"}`}>
      {status === "pagado" ? "Pagado" : "Pago pendiente"}
    </span>
  );
}
