"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
import { flash } from "@/lib/flash";
import { cents, errorMessage, str } from "@/lib/form";

const TEXT_KEYS = [
  "business_name","phone","whatsapp","address","city","hours","delivery_note","instagram","facebook","hero_title","hero_subtitle",
] as const;

export async function saveSettingsAction(form: FormData) {
  const user = await requireActionUser(["dueno"]);
  try {
    const rows: { key: string; value: string }[] = [];
    for (const key of TEXT_KEYS) { const value = str(form, key); if (value) rows.push({ key, value }); }
    rows.push({ key: "delivery_fee_cents", value: String(Math.max(0, cents(form, "delivery_fee"))) });
    rows.push({ key: "open", value: form.get("open") ? "1" : "0" });

    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("settings").upsert(rows, { onConflict: "key" });
      if (error) throw new Error(error.message);
    } else {
      const db = getDb();
      const upsert = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
      const tx = db.transaction(() => { for (const r of rows) upsert.run(r.key, r.value); });
      tx();
    }
    await audit(user.id, "ajustes.guardar", "settings", "", "Configuración del negocio actualizada");
  } catch (error) {
    flash("/panel/ajustes", "err", errorMessage(error));
  }
  revalidatePath("/panel/ajustes");
  revalidatePath("/");
  flash("/panel/ajustes", "ok", "Ajustes guardados.");
}
