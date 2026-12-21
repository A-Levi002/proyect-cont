"use server";

import { revalidatePath } from "next/cache";
import { requireActionUser, audit, getUserById, revokeUserSessions } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hasSupabase, getSupabase } from "@/lib/supabase";
import { hashPasswordSync, verifyPasswordSync } from "@/lib/password";
import { ROLES, type Role } from "@/lib/constants";
import { flash } from "@/lib/flash";
import { bool, errorMessage, int, str } from "@/lib/form";

export async function createUserAction(form: FormData) {
  const actor = await requireActionUser(["admin", "dueno"]);
  const name = str(form, "name");
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");
  const role = str(form, "role", "empleado") as Role;

  if (!name) flash("/panel/empleados", "err", "Ingresá el nombre del empleado.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) flash("/panel/empleados", "err", "Correo inválido.");
  if (password.length < 6) flash("/panel/empleados", "err", "La contraseña debe tener al menos 6 caracteres.");
  if (!ROLES.includes(role)) flash("/panel/empleados", "err", "Rol inválido.");
  if (actor.role === "admin" && role !== "empleado") {
    flash("/panel/empleados", "err", "Un administrador solo puede crear empleados.");
  }

  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { data: exists } = await sb.from("users").select("id").eq("email", email).maybeSingle();
      if (exists) flash("/panel/empleados", "err", "Ya existe un usuario con ese correo.");
      const { data, error } = await sb.from("users").insert({ name, email, password_hash: hashPasswordSync(password), role, active: 1, created_at: new Date().toISOString() }).select("id").single();
      if (error) throw new Error(error.message);
      await audit(actor.id, "usuario.crear", "user", (data as any).id, `${name} <${email}> ${role}`);
    } else {
      const db = getDb();
      if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
        flash("/panel/empleados", "err", "Ya existe un usuario con ese correo.");
      }
      const info = db.prepare("INSERT INTO users (name, email, password_hash, role, active, created_at) VALUES (?,?,?,?,1,?)")
        .run(name, email, hashPasswordSync(password), role, new Date().toISOString());
      await audit(actor.id, "usuario.crear", "user", Number(info.lastInsertRowid), `${name} <${email}> ${role}`);
    }
  } catch (error) {
    flash("/panel/empleados", "err", errorMessage(error));
  }
  revalidatePath("/panel/empleados");
  flash("/panel/empleados", "ok", "Usuario creado.");
}

export async function toggleUserAction(form: FormData) {
  const actor = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  if (id === actor.id) flash("/panel/empleados", "err", "No podés desactivar tu propio usuario.");
  const target = await getUserById(id);
  if (!target) flash("/panel/empleados", "err", "El usuario no existe.");
  if (actor.role === "admin" && target.role !== "empleado") {
    flash("/panel/empleados", "err", "Un administrador solo puede gestionar empleados.");
  }
  if (target.role === "dueno" && actor.role !== "dueno") {
    flash("/panel/empleados", "err", "Solo el dueño puede modificar al dueño.");
  }
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("users").update({ active: target.active ? 0 : 1 }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      getDb().prepare("UPDATE users SET active = ? WHERE id = ?").run(target.active ? 0 : 1, id);
    }
    if (target.active) await revokeUserSessions(id);
    await audit(actor.id, "usuario.toggle", "user", id, `${target.name}: ${target.active ? "desactivado" : "activado"}`);
  } catch (error) {
    flash("/panel/empleados", "err", errorMessage(error));
  }
  revalidatePath("/panel/empleados");
  flash("/panel/empleados", "ok", target.active ? "Usuario desactivado." : "Usuario activado.");
}

export async function resetPasswordAction(form: FormData) {
  const actor = await requireActionUser(["admin", "dueno"]);
  const id = int(form, "id");
  const password = str(form, "password");
  if (password.length < 6) flash("/panel/empleados", "err", "La contraseña debe tener al menos 6 caracteres.");
  const target = await getUserById(id);
  if (!target) flash("/panel/empleados", "err", "El usuario no existe.");
  if (actor.role === "admin" && target.role !== "empleado") {
    flash("/panel/empleados", "err", "Un administrador solo puede resetear empleados.");
  }
  if (target.role === "dueno" && actor.role !== "dueno") {
    flash("/panel/empleados", "err", "Solo el dueño puede resetear la clave del dueño.");
  }
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("users").update({ password_hash: hashPasswordSync(password) }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPasswordSync(password), id);
    }
    await revokeUserSessions(id);
    await audit(actor.id, "usuario.password", "user", id, target.email);
  } catch (error) {
    flash("/panel/empleados", "err", errorMessage(error));
  }
  revalidatePath("/panel/empleados");
  flash("/panel/empleados", "ok", `Contraseña de ${target.name} actualizada.`);
}

export async function changeOwnPasswordAction(form: FormData) {
  const user = await requireActionUser();
  const current = str(form, "current");
  const next = str(form, "next");
  const confirm = str(form, "confirm");
  if (next.length < 6) flash("/panel/ajustes", "err", "La nueva contraseña debe tener al menos 6 caracteres.");
  if (next !== confirm) flash("/panel/ajustes", "err", "Las contraseñas nuevas no coinciden.");
  const row = await getUserById(user.id);
  if (!row || !verifyPasswordSync(current, row.password_hash)) {
    flash("/panel/ajustes", "err", "La contraseña actual es incorrecta.");
  }
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("users").update({ password_hash: hashPasswordSync(next) }).eq("id", user.id);
      if (error) throw new Error(error.message);
    } else {
      getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPasswordSync(next), user.id);
    }
    await revokeUserSessions(user.id);
    await audit(user.id, "usuario.cambiar_password", "user", user.id, "Cambio de contraseña propio");
  } catch (error) {
    flash("/panel/ajustes", "err", errorMessage(error));
  }
  flash("/panel/ingresar", "ok", "Contraseña actualizada. Volvé a iniciar sesión.");
}

export async function setUserActiveForDemoAction(form: FormData) {
  await requireActionUser(["dueno"]);
  const id = int(form, "id");
  const active = bool(form, "active") ? 1 : 0;
  try {
    if (hasSupabase()) {
      const sb = getSupabase();
      const { error } = await sb.from("users").update({ active }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      getDb().prepare("UPDATE users SET active = ? WHERE id = ?").run(active, id);
    }
  } catch (error) {
    flash("/panel/empleados", "err", errorMessage(error));
  }
  revalidatePath("/panel/empleados");
  flash("/panel/empleados", "ok", "Estado actualizado.");
}
