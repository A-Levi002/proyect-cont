"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { audit } from "@/lib/auth";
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

  const db = getDb();
  try {
    if (id > 0) {
      const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as
        | { cost_cents: number }
        | undefined;
      if (!existing) flash("/panel/menu", "err", "El producto no existe.");
      const finalCost = user.role === "dueno" ? costCents : existing.cost_cents;
      db.prepare(
        `UPDATE products SET puesto_id=?, category=?, name=?, variant=?, size=?, description=?,
         price_cents=?, cost_cents=?, image=?, active=?, sort=? WHERE id=?`
      ).run(
        puestoId,
        category,
        name,
        variant,
        size,
        description,
        priceCents,
        finalCost,
        image,
        active,
        sort,
        id
      );
      await audit(user.id, "producto.actualizar", "product", id, `${name} · Bs ${(priceCents / 100).toFixed(2)}`);
    } else {
      const info = db
        .prepare(
          `INSERT INTO products (puesto_id, category, name, variant, size, description, price_cents, cost_cents, image, active, sort)
           VALUES (?,?,?,?,?,?,?,?,?,?,?)`
        )
        .run(puestoId, category, name, variant, size, description, priceCents, costCents, image, active, sort);
      await audit(user.id, "producto.crear", "product", Number(info.lastInsertRowid), name);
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
  const db = getDb();
  const existing = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as
    | { active: number; name: string }
    | undefined;
  if (!existing) flash("/panel/menu", "err", "El producto no existe.");
  db.prepare("UPDATE products SET active = ? WHERE id = ?").run(existing.active ? 0 : 1, id);
  await audit(user.id, "producto.toggle", "product", id, `${existing.name}: ${existing.active ? "pausado" : "activo"}`);
  revalidatePath("/panel/menu");
  revalidatePath("/");
  flash("/panel/menu", "ok", existing.active ? "Producto pausado." : "Producto activado.");
}

export async function savePuestoAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const promoPercent = Math.max(0, Math.min(90, int(form, "promo_percent")));
  const freeDelivery = bool(form, "free_delivery") ? 1 : 0;
  const db = getDb();
  const existing = db.prepare("SELECT * FROM puestos WHERE id = ?").get(id) as
    | { name: string }
    | undefined;
  if (!existing) flash("/panel/menu", "err", "El puesto no existe.");
  db.prepare("UPDATE puestos SET promo_percent = ?, free_delivery = ? WHERE id = ?").run(
    promoPercent,
    freeDelivery,
    id
  );
  await audit(user.id, "puesto.actualizar", "puesto", id, `${existing.name}: promo ${promoPercent}%, envío ${freeDelivery}`);
  revalidatePath("/panel/menu");
  revalidatePath("/");
  flash("/panel/menu", "ok", "Puesto actualizado.");
}
