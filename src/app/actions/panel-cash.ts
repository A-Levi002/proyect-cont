"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
import { cashSessionSummary, getActiveCashSession } from "@/lib/orders";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { todayBolivia } from "@/lib/dates";
import { flash } from "@/lib/flash";
import { cents, errorMessage, int, str } from "@/lib/form";

function destination(form: FormData, fallback: string): string {
  const raw = str(form, "redirectTo", fallback);
  return raw.startsWith("/panel") ? raw : fallback;
}

export async function openCashAction(form: FormData) {
  const user = await requireActionUser();
  const opening = cents(form, "opening");
  if (await getActiveCashSession()) flash("/panel/caja", "err", "Ya hay una caja abierta. Cerrala antes de abrir otra.");
  if (opening < 0) flash("/panel/caja", "err", "El monto de apertura no puede ser negativo.");
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("cash_sessions").insert({ opening_cents: opening, status: "abierta", notes: str(form, "notes"), opened_by: user.id, opened_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    } else {
      const db = getDb();
      db.prepare("INSERT INTO cash_sessions (opening_cents, status, notes, opened_by, opened_at) VALUES (?, 'abierta', ?, ?, ?)").run(opening, str(form, "notes"), user.id, new Date().toISOString());
    }
    await audit(user.id, "caja.abrir", "cash_session", 0, `Apertura Bs ${(opening / 100).toFixed(2)}`);
  } catch (error) {
    flash("/panel/caja", "err", errorMessage(error));
  }
  revalidatePath("/panel/caja");
  revalidatePath("/panel");
  flash("/panel/caja", "ok", "Caja abierta. ¡Buen turno!");
}

export async function closeCashAction(form: FormData) {
  const user = await requireActionUser();
  const session = await getActiveCashSession();
  if (!session) flash("/panel/caja", "err", "No hay una caja abierta.");
  const counted = cents(form, "counted");
  const summary = await cashSessionSummary(session.id);
  const expected = session.opening_cents + summary.cashSalesCents + summary.ingresosCents - summary.egresosCents;
  const difference = counted - expected;
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("cash_sessions").update({
        status: "cerrada", closing_cents: counted, expected_cents: expected, difference_cents: difference,
        notes: str(form, "notes", session.notes), closed_by: user.id, closed_at: new Date().toISOString(),
      }).eq("id", session.id);
      if (error) throw new Error(error.message);
    } else {
      const db = getDb();
      db.prepare(`UPDATE cash_sessions SET status='cerrada', closing_cents=?, expected_cents=?, difference_cents=?, notes=?, closed_by=?, closed_at=? WHERE id=?`)
        .run(counted, expected, difference, str(form, "notes", session.notes), user.id, new Date().toISOString(), session.id);
    }
    await audit(user.id, "caja.cerrar", "cash_session", session.id, `Cierre contado Bs ${(counted / 100).toFixed(2)} · esperado Bs ${(expected / 100).toFixed(2)} · dif Bs ${(difference / 100).toFixed(2)}`);
  } catch (error) {
    flash("/panel/caja", "err", errorMessage(error));
  }
  revalidatePath("/panel/caja");
  revalidatePath("/panel");
  flash("/panel/caja", "ok", "Caja cerrada y arqueo guardado.");
}

export async function addCashMovementAction(form: FormData) {
  const user = await requireActionUser();
  const session = await getActiveCashSession();
  if (!session) flash("/panel/caja", "err", "Abrí la caja para registrar movimientos.");
  const type = str(form, "type", "ingreso");
  const amount = cents(form, "amount");
  const concept = str(form, "concept");
  if (!["ingreso", "egreso"].includes(type)) flash("/panel/caja", "err", "Tipo de movimiento inválido.");
  if (amount <= 0) flash("/panel/caja", "err", "El monto debe ser mayor a cero.");
  if (!concept) flash("/panel/caja", "err", "Escribí un concepto para el movimiento.");
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("cash_movements").insert({ session_id: session.id, type, amount_cents: amount, concept, user_id: user.id, created_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    } else {
      const db = getDb();
      db.prepare("INSERT INTO cash_movements (session_id, type, amount_cents, concept, user_id, created_at) VALUES (?,?,?,?,?,?)")
        .run(session.id, type, amount, concept, user.id, new Date().toISOString());
    }
    await audit(user.id, "caja.movimiento", "cash_movement", 0, `${type}: ${concept} Bs ${(amount / 100).toFixed(2)}`);
  } catch (error) {
    flash("/panel/caja", "err", errorMessage(error));
  }
  revalidatePath("/panel/caja");
  flash("/panel/caja", "ok", "Movimiento registrado.");
}

export async function addExpenseAction(form: FormData) {
  const user = await requireActionUser(["admin", "dueno"]);
  const target = destination(form, "/panel/finanzas");
  const category = str(form, "category", "Otros");
  const amount = cents(form, "amount");
  const description = str(form, "description");
  const spentAt = str(form, "spent_at") || todayBolivia();
  if (!EXPENSE_CATEGORIES.includes(category)) flash(target, "err", "Categoría de gasto inválida.");
  if (amount <= 0) flash(target, "err", "El monto del gasto debe ser mayor a cero.");
  if (!description) flash(target, "err", "Describí el gasto.");
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("expenses").insert({ category, amount_cents: amount, description, user_id: user.id, spent_at: spentAt, created_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    } else {
      const db = getDb();
      db.prepare("INSERT INTO expenses (category, amount_cents, description, user_id, spent_at, created_at) VALUES (?,?,?,?,?,?)")
        .run(category, amount, description, user.id, spentAt, new Date().toISOString());
    }
    await audit(user.id, "gasto.crear", "expense", 0, `${category}: ${description} Bs ${(amount / 100).toFixed(2)}`);
  } catch (error) {
    flash(target, "err", errorMessage(error));
  }
  revalidatePath("/panel/finanzas");
  revalidatePath("/panel/reportes");
  flash(target, "ok", "Gasto registrado.");
}

export async function deleteExpenseAction(form: FormData) {
  const user = await requireActionUser(["dueno"]);
  const target = destination(form, "/panel/finanzas");
  const id = int(form, "id");
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: existing } = await sb.from("expenses").select("category,amount_cents,description").eq("id", id).maybeSingle();
      if (!existing) flash(target, "err", "El gasto no existe.");
      const ex = existing as any;
      const { error } = await sb.from("expenses").delete().eq("id", id);
      if (error) throw new Error(error.message);
      await audit(user.id, "gasto.borrar", "expense", id, `${ex.category}: ${ex.description}`);
    } else {
      const db = getDb();
      const existing = db.prepare("SELECT * FROM expenses WHERE id = ?").get(id) as any;
      if (!existing) flash(target, "err", "El gasto no existe.");
      db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
      await audit(user.id, "gasto.borrar", "expense", id, `${existing.category}: ${existing.description}`);
    }
  } catch (error) {
    flash(target, "err", errorMessage(error));
  }
  revalidatePath("/panel/finanzas");
  revalidatePath("/panel/reportes");
  flash(target, "ok", "Gasto eliminado.");
}
