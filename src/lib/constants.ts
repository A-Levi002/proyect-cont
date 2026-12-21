export type Role = "dueno" | "admin" | "empleado";

export const ROLES: Role[] = ["dueno", "admin", "empleado"];

export const ROLE_LABELS: Record<Role, string> = {
  dueno: "Dueño",
  admin: "Administrador",
  empleado: "Empleado",
};

export type OrderStatus =
  | "nuevo"
  | "preparando"
  | "listo"
  | "en_camino"
  | "entregado"
  | "cancelado";

export const ORDER_STATUSES: OrderStatus[] = [
  "nuevo",
  "preparando",
  "listo",
  "en_camino",
  "entregado",
  "cancelado",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  nuevo: "Nuevo",
  preparando: "En preparación",
  listo: "Listo para recoger",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

/** Siguiente estado natural del flujo de un pedido. */
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  nuevo: "preparando",
  preparando: "listo",
  listo: "en_camino",
  en_camino: "entregado",
};

export const ACTIVE_STATUSES: OrderStatus[] = ["nuevo", "preparando", "listo", "en_camino"];

export type PaymentMethod = "efectivo" | "qr" | "tarjeta" | "transferencia";

export const PAYMENT_METHODS: PaymentMethod[] = ["efectivo", "qr", "tarjeta", "transferencia"];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  qr: "QR",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

export type DeliveryType = "delivery" | "pickup";

export const DELIVERY_TYPE_LABELS: Record<DeliveryType, string> = {
  delivery: "Delivery a domicilio",
  pickup: "Para llevar / Retiro en local",
};

export type ProductCategory = "pollo" | "gaseosa" | "extra";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  pollo: "Pollo a la broaster",
  gaseosa: "Gaseosas",
  extra: "Extras",
};

export const EXPENSE_CATEGORIES = [
  "Insumos",
  "Sueldos",
  "Servicios",
  "Alquiler",
  "Marketing",
  "Otros",
];

export const NEW_ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
