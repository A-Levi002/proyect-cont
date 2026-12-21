import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getDeliveryFeeCents, getProducts } from "@/lib/orders";
import { Flash } from "@/components/panel/Flash";
import { NewOrderForm } from "@/components/panel/NewOrderForm";
import { ArrowLeft } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function NuevoPedidoPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser();
  if (user.role === "empleado" || user.role === "admin" || user.role === "dueno") redirect("/panel/pedidos?err=No+tienes+permiso+para+registrar+pedidos");
  const sp = await searchParams;
  const products = await getProducts(true);
  const deliveryFeeCents = await getDeliveryFeeCents();

  let freePuestoIds: number[] = [];
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");
  if (hasSupabase()) {
    const { data } = await getSupabase().from("puestos").select("id").eq("active",1).eq("free_delivery",1);
    freePuestoIds = ((data||[]) as any[]).map(p=>p.id);
  } else {
    const db = getDb();
    freePuestoIds = (db.prepare("SELECT id FROM puestos WHERE active = 1 AND free_delivery = 1").all() as { id: number }[]).map((p) => p.id);
  }
  const freeDeliveryProductIds = products
    .filter((p) => p.puesto_id !== null && freePuestoIds.includes(p.puesto_id))
    .map((p) => p.id);

  return (
    <>
      <div className="page-head">
        <div>
          <Link href="/panel/pedidos" className="link-strong" style={{ fontSize: "0.84rem" }}>
            <ArrowLeft size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> Volver a pedidos
          </Link>
          <h1 style={{ marginTop: 6 }}>Nuevo pedido de mostrador</h1>
          <p>Armá el pedido para un cliente que está en el local o pidió por teléfono/WhatsApp.</p>
        </div>
      </div>

      <Flash ok={sp.ok} err={sp.err} />
      <NewOrderForm
        products={products}
        deliveryFeeCents={deliveryFeeCents}
        freeDeliveryProductIds={freeDeliveryProductIds}
      />
    </>
  );
}
