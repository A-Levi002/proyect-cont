"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser } from "@/lib/auth";
import { createOrder, updateOrderStatus, setOrderPaid } from "@/lib/orders";
import { ORDER_STATUSES, type DeliveryType, type OrderStatus, type PaymentMethod } from "@/lib/constants";
import { flash } from "@/lib/flash";
import { bool, cents, errorMessage, int, itemsJson, str } from "@/lib/form";

function backTo(form: FormData): string {
  const raw = str(form, "redirectTo", "/panel/pedidos");
  return raw.startsWith("/panel") ? raw : "/panel/pedidos";
}

export async function createCounterOrderAction(form: FormData) {
  const user = await requireActionUser();
  const items = itemsJson(form);
  const customerName = str(form, "customerName");
  const customerPhone = str(form, "customerPhone", "—");
  const deliveryType = (str(form, "deliveryType", "pickup") === "delivery" ? "delivery" : "pickup") as DeliveryType;
  const paymentMethod = str(form, "paymentMethod", "efectivo") as PaymentMethod;
  const markPaid = bool(form, "markPaid");

  if (items.length === 0) flash("/panel/pedidos/nuevo", "err", "Agregá al menos un producto.");
  if (customerName.length < 2) flash("/panel/pedidos/nuevo", "err", "Ingresá el nombre del cliente.");

  try {
    const result = await createOrder(
      {
        items,
        customerName,
        customerPhone,
        deliveryType,
        address: str(form, "address"),
        reference: str(form, "reference"),
        paymentMethod,
        promoCode: str(form, "promoCode").toUpperCase(),
        notes: str(form, "notes"),
        channel: "mostrador",
        createdBy: user.id,
      },
      { markPaid }
    );
    revalidatePath("/panel/pedidos");
    revalidatePath("/panel");
    flash("/panel/pedidos", "ok", `Pedido ${result.code} creado por ${(result.totalCents / 100).toFixed(2)} Bs.`);
  } catch (error) {
    flash("/panel/pedidos/nuevo", "err", errorMessage(error));
  }
}

export async function setOrderStatusAction(form: FormData) {
  const user = await requireActionUser();
  const orderId = int(form, "orderId");
  const status = str(form, "status") as OrderStatus;
  const destination = backTo(form);

  if (!ORDER_STATUSES.includes(status)) flash(destination, "err", "Estado inválido.");
  try {
    await updateOrderStatus(orderId, status, user.id, str(form, "note"));
  } catch (error) {
    flash(destination, "err", errorMessage(error));
  }
  revalidatePath("/panel/pedidos");
  revalidatePath(`/panel/pedidos/${orderId}`);
  revalidatePath("/panel");
  flash(destination, "ok", "Pedido actualizado.");
}

export async function markOrderPaidAction(form: FormData) {
  const user = await requireActionUser();
  const orderId = int(form, "orderId");
  const paid = bool(form, "paid");
  const destination = backTo(form);
  try {
    await setOrderPaid(orderId, paid, user.id);
  } catch (error) {
    flash(destination, "err", errorMessage(error));
  }
  revalidatePath("/panel/pedidos");
  revalidatePath(`/panel/pedidos/${orderId}`);
  flash(destination, "ok", paid ? "Pago confirmado." : "Pago marcado como pendiente.");
}

export async function cancelOrderAction(form: FormData) {
  const user = await requireActionUser();
  const orderId = int(form, "orderId");
  const destination = backTo(form);
  try {
    await updateOrderStatus(orderId, "cancelado", user.id, str(form, "note", "Pedido cancelado"));
  } catch (error) {
    flash(destination, "err", errorMessage(error));
  }
  revalidatePath("/panel/pedidos");
  revalidatePath(`/panel/pedidos/${orderId}`);
  flash(destination, "ok", "Pedido cancelado.");
}
