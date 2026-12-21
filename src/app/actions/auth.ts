"use server";

import { redirect } from "next/navigation";
import { getUserByEmail, createSession, setSessionCookie, revokeCurrentSession, audit } from "@/lib/auth";
import { verifyPasswordSync } from "@/lib/password";
import { flash } from "@/lib/flash";
import { str } from "@/lib/form";

export async function loginAction(form: FormData) {
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");
  if (!email || !password) flash("/panel/ingresar", "err", "Ingresá tu correo y contraseña.");

  const user = getUserByEmail(email);
  if (!user || !verifyPasswordSync(password, user.password_hash)) {
    flash("/panel/ingresar", "err", "Correo o contraseña incorrectos.");
  }
  if (!user.active) {
    flash("/panel/ingresar", "err", "Tu usuario está desactivado. Hablá con el administrador.");
  }

  const token = createSession(user.id);
  await setSessionCookie(token);
  audit(user.id, "auth.login", "user", user.id, "Inicio de sesión");
  redirect("/panel");
}

export async function logoutAction() {
  await revokeCurrentSession();
  redirect("/panel/ingresar");
}
