"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
import { flash } from "@/lib/flash";
import { bool, cents, errorMessage, int, str } from "@/lib/form";
import type { ProductCategory } from "@/lib/constants";

const CATEGORIES: ProductCategory[] = ["pollo", "gaseosa", "extra"];

export async function saveProductAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const name = str(form, "name");
  const category = str(form, "category") as ProductCategory;
  const priceCents = cents(form, "price");
  const costCents = cents(form, "cost");
  const description = str(form, "description");
  const variant = str(form, "variant");
  const size = str(form, "size");
  const image = str(form, "image");
  const active = bool(form, "active") ? 1 : 0;
  const sort = int(form, "sort");
  const puestoIdRaw = int(form, "puesto_id");
  const puestoId = puestoIdRaw > 0 ? puestoIdRaw : null;

  if (!name) flash("/panel/menu", "err", "El producto necesita un nombre.");
  if (!CATEGORIES.includes(category)) flash("/panel/menu", "err", "Categoría inválida.");
  if (priceCents <= 0) flash("/panel/menu", "err", "El precio debe ser mayor a cero.");

  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      if (id > 0) {
        const { data: existing } = await sb.from("products").select("cost_cents").eq("id", id).maybeSingle();
        if (!existing) flash("/panel/menu", "err", "El producto no existe.");
        const finalCost = user.role === "dueno" ? costCents : (existing as any).cost_cents;
        const { error } = await sb.from("products").update({ puesto_id: puestoId, category, name, variant, size, description, price_cents: priceCents, cost_cents: finalCost, image, active, sort }).eq("id", id);
        if (error) throw new Error(error.message);
        await audit(user.id, "producto.actualizar", "product", id, `${name} · Bs ${(priceCents / 100).toFixed(2)}`);
      } else {
        const { data, error } = await sb.from("products").insert({ puesto_id: puestoId, category, name, variant, size, description, price_cents: priceCents, cost_cents: costCents, image, active, sort }).select("id").single();
        if (error) throw new Error(error.message);
        await audit(user.id, "producto.crear", "product", (data as any).id, name);
      }
    } else {
      const db = getDb();
      if (id > 0) {
        const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as any;
        if (!existing) flash("/panel/menu", "err", "El producto no existe.");
        const finalCost = user.role === "dueno" ? costCents : existing.cost_cents;
        db.prepare(`UPDATE products SET puesto_id=?, category=?, name=?, variant=?, size=?, description=?, price_cents=?, cost_cents=?, image=?, active=?, sort=? WHERE id=?`)
          .run(puestoId, category, name, variant, size, description, priceCents, finalCost, image, active, sort, id);
        await audit(user.id, "producto.actualizar", "product", id, `${name} · Bs ${(priceCents / 100).toFixed(2)}`);
      } else {
        const info = db.prepare(`INSERT INTO products (puesto_id, category, name, variant, size, description, price_cents, cost_cents, image, active, sort) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(puestoId, category, name, variant, size, description, priceCents, costCents, image, active, sort);
        await audit(user.id, "producto.crear", "product", Number(info.lastInsertRowid), name);
      }
    }
  } catch (error) {
    flash("/panel/menu", "err", errorMessage(error));
  }
  revalidatePath("/panel/menu");
  revalidatePath("/");
  flash("/panel/menu", "ok", id > 0 ? "Producto actualizado." : "Producto creado.");
}

export async function toggleProductAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: existing } = await sb.from("products").select("active,name").eq("id", id).maybeSingle();
      if (!existing) flash("/panel/menu", "err", "El producto no existe.");
      const next = (existing as any).active ? 0 : 1;
      await sb.from("products").update({ active: next }).eq("id", id);
      await audit(user.id, "producto.toggle", "product", id, `${(existing as any).name}: ${(existing as any).active ? "pausado" : "activo"}`);
      revalidatePath("/panel/menu"); revalidatePath("/");
      flash("/panel/menu", "ok", (existing as any).active ? "Producto pausado." : "Producto activado.");
    } else {
      const db = getDb();
      const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as any;
      if (!existing) flash("/panel/menu", "err", "El producto no existe.");
      db.prepare("UPDATE products SET active = ? WHERE id = ?").run(existing.active ? 0 : 1, id);
      await audit(user.id, "producto.toggle", "product", id, `${existing.name}: ${existing.active ? "pausado" : "activo"}`);
      revalidatePath("/panel/menu"); revalidatePath("/");
      flash("/panel/menu", "ok", existing.active ? "Producto pausado." : "Producto activado.");
    }
  } catch (error) {
    flash("/panel/menu", "err", errorMessage(error));
  }
}

export async function savePuestoAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const promoPercent = Math.max(0, Math.min(90, int(form, "promo_percent")));
  const freeDelivery = bool(form, "free_delivery") ? 1 : 0;
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: existing } = await sb.from("puestos").select("name").eq("id", id).maybeSingle();
      if (!existing) flash("/panel/menu", "err", "El puesto no existe.");
      await sb.from("puestos").update({ promo_percent: promoPercent, free_delivery: freeDelivery }).eq("id", id);
      await audit(user.id, "puesto.actualizar", "puesto", id, `${(existing as any).name}: promo ${promoPercent}%, envío ${freeDelivery}`);
    } else {
      const db = getDb();
      const existing = db.prepare("SELECT * FROM puestos WHERE id = ?").get(id) as any;
      if (!existing) flash("/panel/menu", "err", "El puesto no existe.");
      db.prepare("UPDATE puestos SET promo_percent = ?, free_delivery = ? WHERE id = ?").run(promoPercent, freeDelivery, id);
      await audit(user.id, "puesto.actualizar", "puesto", id, `${existing.name}: promo ${promoPercent}%, envío ${freeDelivery}`);
    }
  } catch (error) {
    flash("/panel/menu", "err", errorMessage(error));
  }
  revalidatePath("/panel/menu");
  revalidatePath("/");
  flash("/panel/menu", "ok", "Puesto actualizado.");
}
