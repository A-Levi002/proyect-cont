"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { flash } from "@/lib/flash";
import { bool, cents, errorMessage, int, num, str } from "@/lib/form";

export async function saveInventoryAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const name = str(form, "name");
  const unit = str(form, "unit", "unidad");
  const stock = Math.max(0, num(form, "stock"));
  const minStock = Math.max(0, num(form, "min_stock"));
  const costCents = cents(form, "cost");
  const active = bool(form, "active") ? 1 : 0;

  if (!name) flash("/panel/inventario", "err", "El insumo necesita un nombre.");

  const db = getDb();
  try {
    if (id > 0) {
      const existing = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(id) as
        | { cost_cents: number }
        | undefined;
      if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
      const finalCost = user.role === "dueno" ? costCents : existing.cost_cents;
      db.prepare(
        "UPDATE inventory_items SET name=?, unit=?, stock=?, min_stock=?, cost_cents=?, active=? WHERE id=?"
      ).run(name, unit, stock, minStock, finalCost, active, id);
      await audit(user.id, "inventario.actualizar", "inventory_item", id, name);
    } else {
      const info = db
        .prepare(
          "INSERT INTO inventory_items (name, unit, stock, min_stock, cost_cents, active, created_at) VALUES (?,?,?,?,?,?,?)"
        )
        .run(name, unit, stock, minStock, costCents, active, new Date().toISOString());
      await audit(user.id, "inventario.crear", "inventory_item", Number(info.lastInsertRowid), name);
    }
  } catch (error) {
    flash("/panel/inventario", "err", errorMessage(error));
  }
  revalidatePath("/panel/inventario");
  flash("/panel/inventario", "ok", id > 0 ? "Insumo actualizado." : "Insumo creado.");
}

export async function toggleInventoryAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const db = getDb();
  const existing = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(id) as
    | { active: number; name: string }
    | undefined;
  if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
  db.prepare("UPDATE inventory_items SET active = ? WHERE id = ?").run(existing.active ? 0 : 1, id);
  await audit(user.id, "inventario.toggle", "inventory_item", id, existing.name);
  revalidatePath("/panel/inventario");
  flash("/panel/inventario", "ok", existing.active ? "Insumo desactivado." : "Insumo activado.");
}

export async function moveStockAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const itemId = int(form, "item_id");
  const type = str(form, "type", "entrada");
  const qty = Math.abs(num(form, "qty"));
  const note = str(form, "note");
  if (!["entrada", "salida", "ajuste"].includes(type)) flash("/panel/inventario", "err", "Tipo de movimiento inválido.");
  if (qty <= 0) flash("/panel/inventario", "err", "La cantidad debe ser mayor a cero.");

  const db = getDb();
  const item = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(itemId) as
    | { stock: number; name: string; unit: string }
    | undefined;
  if (!item) flash("/panel/inventario", "err", "El insumo no existe.");

  const nextStock =
    type === "entrada" ? item.stock + qty : type === "salida" ? Math.max(0, item.stock - qty) : qty;

  try {
    db.prepare("UPDATE inventory_items SET stock = ? WHERE id = ?").run(nextStock, itemId);
    db.prepare(
      "INSERT INTO inventory_movements (item_id, type, qty, note, user_id, created_at) VALUES (?,?,?,?,?,?)"
    ).run(itemId, type, qty, note, user.id, new Date().toISOString());
    await audit(user.id, "inventario.movimiento", "inventory_item", itemId, `${type} ${qty} ${item.unit} · ${item.name}`);
  } catch (error) {
    flash("/panel/inventario", "err", errorMessage(error));
  }
  revalidatePath("/panel/inventario");
  flash("/panel/inventario", "ok", "Stock actualizado.");
}
