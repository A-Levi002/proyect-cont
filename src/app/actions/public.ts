"use server";

import { createOrder, priceCart, type CartInput } from "@/lib/orders";
import type { DeliveryType, PaymentMethod } from "@/lib/constants";
import { PAYMENT_METHODS } from "@/lib/constants";
import { errorMessage, itemsJson, str } from "@/lib/form";

export async function quoteCartAction(
  items: CartInput[],
  promoCode: string,
  deliveryType: DeliveryType
) {
  return await priceCart(items, { promoCode, deliveryType });
}

export async function placeOrderAction(form: FormData) {
  const items = itemsJson(form);
  const customerName = str(form, "customerName");
  const customerPhone = str(form, "customerPhone");
  const deliveryType = (str(form, "deliveryType", "pickup") === "delivery" ? "delivery" : "pickup") as DeliveryType;
  const address = str(form, "address");
  const reference = str(form, "reference");
  const rawPayment = str(form, "paymentMethod", "efectivo");
  const paymentMethod: PaymentMethod = (PAYMENT_METHODS as string[]).includes(rawPayment)
    ? (rawPayment as PaymentMethod)
    : "efectivo";
  const promoCode = str(form, "promoCode").toUpperCase();
  const notes = str(form, "notes");

  if (items.length === 0) return { ok: false as const, error: "Tu carrito está vacío." };
  if (customerName.length < 2) return { ok: false as const, error: "Ingresá tu nombre." };
  if (customerPhone.replace(/\D/g, "").length < 6) {
    return { ok: false as const, error: "Ingresá un teléfono de contacto válido." };
  }
  if (deliveryType === "delivery" && address.length < 4) {
    return { ok: false as const, error: "Ingresá la dirección de entrega." };
  }

  try {
    const result = await createOrder({
      items,
      customerName,
      customerPhone,
      deliveryType,
      address,
      reference,
      paymentMethod,
      promoCode,
      notes,
      channel: "web",
      createdBy: null,
    });
    return { ok: true as const, code: result.code, totalCents: result.totalCents };
  } catch (error) {
    return { ok: false as const, error: errorMessage(error) };
  }
}
