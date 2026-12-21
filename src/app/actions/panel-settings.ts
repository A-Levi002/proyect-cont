"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { flash } from "@/lib/flash";
import { cents, errorMessage, str } from "@/lib/form";

const TEXT_KEYS = [
  "business_name",
  "phone",
  "whatsapp",
  "address",
  "city",
  "hours",
  "delivery_note",
  "instagram",
  "facebook",
  "hero_title",
  "hero_subtitle",
] as const;

export async function saveSettingsAction(form: FormData) {
  const user = await requireActionUser(["dueno"]);
  const db = getDb();
  const upsert = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );

  try {
    const tx = db.transaction(() => {
      for (const key of TEXT_KEYS) {
        const value = str(form, key);
        if (value) upsert.run(key, value);
      }
      const deliveryFee = cents(form, "delivery_fee");
      upsert.run("delivery_fee_cents", String(Math.max(0, deliveryFee)));
      upsert.run("open", form.get("open") ? "1" : "0");
    });
    tx();
    await audit(user.id, "ajustes.guardar", "settings", "", "Configuración del negocio actualizada");
  } catch (error) {
    flash("/panel/ajustes", "err", errorMessage(error));
  }
  revalidatePath("/panel/ajustes");
  revalidatePath("/");
  flash("/panel/ajustes", "ok", "Ajustes guardados.");
}
