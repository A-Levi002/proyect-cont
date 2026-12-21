"use server";

import { redirect } from "next/navigation";
import { getUserByEmail, createSession, setSessionCookie, revokeCurrentSession, audit } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { flash } from "@/lib/flash";
import { str } from "@/lib/form";

export async function loginAction(form: FormData) {
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");

  const user = await getUserByEmail(email);
  if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
    flash("/panel/ingresar", "err", "Correo o contraseña incorrectos.");
  }

  const validUser = user!;
  const token = await createSession(validUser.id);
  await setSessionCookie(token);
  await audit(validUser.id, "auth.login", "user", validUser.id, "Inicio de sesión");
  redirect("/panel");
}

export async function logoutAction() {
  await revokeCurrentSession();
  redirect("/panel/ingresar");
}
