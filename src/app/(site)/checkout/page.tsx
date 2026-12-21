import Link from "next/link";
import type { Metadata } from "next";
import { CheckoutClient } from "@/components/site/CheckoutClient";
import { getDeliveryFeeCents } from "@/lib/orders";
import { ArrowLeft } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Finalizar pedido" };

export default async function CheckoutPage() {
  const deliveryFeeCents = await getDeliveryFeeCents();
  return (
    <div className="checkout-page">
      <div className="container">
        <div className="page-intro">
          <Link href="/#menu" className="back-link">
            <ArrowLeft size={15} /> Volver al menú
          </Link>
          <span className="eyebrow">Checkout</span>
          <h1>Finalizá tu pedido</h1>
          <p>
            Completá tus datos y confirmá tu pedido para recoger en el local. No hace falta crear una cuenta.
          </p>
        </div>
        <CheckoutClient deliveryFeeCents={deliveryFeeCents} />
      </div>
    </div>
  );
}
