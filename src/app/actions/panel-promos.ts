"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { flash } from "@/lib/flash";
import { bool, cents, errorMessage, int, str } from "@/lib/form";

export async function savePromoAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const code = str(form, "code").toUpperCase().replace(/\s+/g, "");
  const description = str(form, "description");
  const kind = str(form, "kind", "percent");
  const minCents = cents(form, "min");
  const active = bool(form, "active") ? 1 : 0;
  const rawValue = str(form, "value");

  if (!code) flash("/panel/promos", "err", "El cupón necesita un código.");
  if (!description) flash("/panel/promos", "err", "Agregá una descripción para el cupón.");
  if (!["percent", "amount", "freeship"].includes(kind)) flash("/panel/promos", "err", "Tipo de cupón inválido.");

  let value = 0;
  if (kind === "percent") {
    value = int(form, "value");
    if (value < 1 || value > 100) flash("/panel/promos", "err", "El porcentaje debe estar entre 1 y 100.");
  } else if (kind === "amount") {
    value = cents(form, "value");
    if (value < 1) flash("/panel/promos", "err", "El monto del descuento debe ser mayor a cero.");
  } else {
    value = 0;
  }

  const db = getDb();
  try {
    if (id > 0) {
      db.prepare(
        "UPDATE promotions SET code=?, description=?, kind=?, value=?, min_cents=?, active=? WHERE id=?"
      ).run(code, description, kind, value, minCents, active, id);
      await audit(user.id, "promo.actualizar", "promo", id, `${code} ${rawValue}`);
    } else {
      const exists = db.prepare("SELECT 1 FROM promotions WHERE code = ?").get(code);
      if (exists) flash("/panel/promos", "err", "Ya existe un cupón con ese código.");
      const info = db
        .prepare(
          "INSERT INTO promotions (code, description, kind, value, min_cents, active, created_at) VALUES (?,?,?,?,?,?,?)"
        )
        .run(code, description, kind, value, minCents, active, new Date().toISOString());
      await audit(user.id, "promo.crear", "promo", Number(info.lastInsertRowid), code);
    }
  } catch (error) {
    flash("/panel/promos", "err", errorMessage(error));
  }
  revalidatePath("/panel/promos");
  revalidatePath("/");
  flash("/panel/promos", "ok", id > 0 ? "Cupón actualizado." : "Cupón creado.");
}

export async function togglePromoAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const db = getDb();
  const existing = db.prepare("SELECT * FROM promotions WHERE id = ?").get(id) as
    | { active: number; code: string }
    | undefined;
  if (!existing) flash("/panel/promos", "err", "El cupón no existe.");
  db.prepare("UPDATE promotions SET active = ? WHERE id = ?").run(existing.active ? 0 : 1, id);
  await audit(user.id, "promo.toggle", "promo", id, `${existing.code}: ${existing.active ? "pausado" : "activo"}`);
  revalidatePath("/panel/promos");
  revalidatePath("/");
  flash("/panel/promos", "ok", existing.active ? "Cupón pausado." : "Cupón activado.");
}

export async function deletePromoAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const db = getDb();
  const existing = db.prepare("SELECT * FROM promotions WHERE id = ?").get(id) as
    | { code: string }
    | undefined;
  if (!existing) flash("/panel/promos", "err", "El cupón no existe.");
  db.prepare("DELETE FROM promotions WHERE id = ?").run(id);
  await audit(user.id, "promo.borrar", "promo", id, existing.code);
  revalidatePath("/panel/promos");
  revalidatePath("/");
  flash("/panel/promos", "ok", "Cupón eliminado.");
}
