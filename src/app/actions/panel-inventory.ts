"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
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

  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      if (id > 0) {
        const { data: existing } = await sb.from("inventory_items").select("*").eq("id", id).maybeSingle();
        if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
        const finalCost = user.role === "dueno" ? costCents : (existing as any).cost_cents;
        const { error } = await sb.from("inventory_items").update({ name, unit, stock, min_stock: minStock, cost_cents: finalCost, active }).eq("id", id);
        if (error) throw new Error(error.message);
        await audit(user.id, "inventario.actualizar", "inventory_item", id, name);
      } else {
        const { data, error } = await sb.from("inventory_items").insert({ name, unit, stock, min_stock: minStock, cost_cents: costCents, active, created_at: new Date().toISOString() }).select("id").single();
        if (error) throw new Error(error.message);
        await audit(user.id, "inventario.crear", "inventory_item", (data as any).id, name);
      }
    } else {
      const db = getDb();
      if (id > 0) {
        const existing = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(id) as any;
        if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
        const finalCost = user.role === "dueno" ? costCents : existing.cost_cents;
        db.prepare("UPDATE inventory_items SET name=?, unit=?, stock=?, min_stock=?, cost_cents=?, active=? WHERE id=?").run(name, unit, stock, minStock, finalCost, active, id);
        await audit(user.id, "inventario.actualizar", "inventory_item", id, name);
      } else {
        const info = db.prepare("INSERT INTO inventory_items (name, unit, stock, min_stock, cost_cents, active, created_at) VALUES (?,?,?,?,?,?,?)").run(name, unit, stock, minStock, costCents, active, new Date().toISOString());
        await audit(user.id, "inventario.crear", "inventory_item", Number(info.lastInsertRowid), name);
      }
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
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: existing } = await sb.from("inventory_items").select("id,active,name").eq("id", id).maybeSingle();
      if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
      const next = (existing as any).active ? 0 : 1;
      await sb.from("inventory_items").update({ active: next }).eq("id", id);
      await audit(user.id, "inventario.toggle", "inventory_item", id, (existing as any).name);
      revalidatePath("/panel/inventario");
      flash("/panel/inventario", "ok", (existing as any).active ? "Insumo desactivado." : "Insumo activado.");
    } else {
      const db = getDb();
      const existing = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(id) as any;
      if (!existing) flash("/panel/inventario", "err", "El insumo no existe.");
      db.prepare("UPDATE inventory_items SET active = ? WHERE id = ?").run(existing.active ? 0 : 1, id);
      await audit(user.id, "inventario.toggle", "inventory_item", id, existing.name);
      revalidatePath("/panel/inventario");
      flash("/panel/inventario", "ok", existing.active ? "Insumo desactivado." : "Insumo activado.");
    }
  } catch (error) {
    flash("/panel/inventario", "err", errorMessage(error));
  }
}

export async function moveStockAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const itemId = int(form, "item_id");
  const type = str(form, "type", "entrada");
  const qty = Math.abs(num(form, "qty"));
  const note = str(form, "note");
  if (!["entrada", "salida", "ajuste"].includes(type)) flash("/panel/inventario", "err", "Tipo de movimiento inválido.");
  if (qty <= 0) flash("/panel/inventario", "err", "La cantidad debe ser mayor a cero.");

  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: item } = await sb.from("inventory_items").select("*").eq("id", itemId).maybeSingle();
      if (!item) flash("/panel/inventario", "err", "El insumo no existe.");
      const it = item as any;
      const nextStock = type === "entrada" ? Number(it.stock) + qty : type === "salida" ? Math.max(0, Number(it.stock) - qty) : qty;
      await sb.from("inventory_items").update({ stock: nextStock }).eq("id", itemId);
      await sb.from("inventory_movements").insert({ item_id: itemId, type, qty, note, user_id: user.id, created_at: new Date().toISOString() });
      await audit(user.id, "inventario.movimiento", "inventory_item", itemId, `${type} ${qty} ${it.unit} · ${it.name}`);
    } else {
      const db = getDb();
      const item = db.prepare("SELECT * FROM inventory_items WHERE id = ?").get(itemId) as any;
      if (!item) flash("/panel/inventario", "err", "El insumo no existe.");
      const nextStock = type === "entrada" ? item.stock + qty : type === "salida" ? Math.max(0, item.stock - qty) : qty;
      db.prepare("UPDATE inventory_items SET stock = ? WHERE id = ?").run(nextStock, itemId);
      db.prepare("INSERT INTO inventory_movements (item_id, type, qty, note, user_id, created_at) VALUES (?,?,?,?,?,?)").run(itemId, type, qty, note, user.id, new Date().toISOString());
      await audit(user.id, "inventario.movimiento", "inventory_item", itemId, `${type} ${qty} ${item.unit} · ${item.name}`);
    }
  } catch (error) {
    flash("/panel/inventario", "err", errorMessage(error));
  }
  revalidatePath("/panel/inventario");
  flash("/panel/inventario", "ok", "Stock actualizado.");
}
