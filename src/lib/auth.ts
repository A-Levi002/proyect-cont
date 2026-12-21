import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "./db";
import { getSupabase, hasSupabase } from "./supabase";
import { ensureSupabaseSeed } from "./supabase-seed";
import type { Role } from "./constants";

const COOKIE_NAME = "polleria_session";
const SESSION_DAYS = 7;

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
};

export type UserRow = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  active: number;
  created_at: string;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  if (hasSupabase()) {
    const sb = getSupabase();
    await sb.from("sessions").delete().lt("expires_at", now.toISOString());
    const { error } = await sb.from("sessions").insert({
      token: hashToken(token),
      user_id: userId,
      created_at: now.toISOString(),
      expires_at: expires.toISOString(),
    });
    if (error) throw new Error(error.message);
  } else {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now.toISOString());
    db.prepare("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?,?,?,?)").run(
      hashToken(token),
      userId,
      now.toISOString(),
      expires.toISOString()
    );
  }
  return token;
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  if (hasSupabase()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("sessions")
      .select("user_id, expires_at, users!inner(id,name,email,role,active)")
      .eq("token", hashToken(token))
      .gt("expires_at", new Date().toISOString())
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const u = data.users as any;
    if (!u || !u.active) return null;
    return { id: u.id, name: u.name, email: u.email, role: u.role as Role };
  }

  const row = getDb()
    .prepare(
      `SELECT u.id, u.name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ? AND u.active = 1`
    )
    .get(hashToken(token), new Date().toISOString()) as SessionUser | undefined;
  return row ?? null;
}

/** Para páginas: redirige en lugar de lanzar un error. */
export async function requirePageUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/panel/ingresar");
  if (roles && !roles.includes(user.role)) redirect("/panel?err=No+ten%C3%A9s+permiso+para+ver+esa+secci%C3%B3n");
  return user;
}

/** Para server actions: lanza un error legible. */
export async function requireActionUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Tu sesión expiró. Volvé a iniciar sesión.");
  if (roles && !roles.includes(user.role)) throw new Error("No tenés permiso para realizar esta acción.");
  return user;
}

export async function revokeCurrentSession() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    if (hasSupabase()) {
      await getSupabase().from("sessions").delete().eq("token", hashToken(token));
    } else {
      getDb().prepare("DELETE FROM sessions WHERE token = ?").run(hashToken(token));
    }
  }
  store.delete(COOKIE_NAME);
}

export async function revokeUserSessions(userId: number) {
  if (hasSupabase()) {
    await getSupabase().from("sessions").delete().eq("user_id", userId);
  } else {
    getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  }
}

export async function getUserByEmail(email: string): Promise<UserRow | undefined> {
  const mail = email.trim().toLowerCase();
  if (hasSupabase()) {
    await ensureSupabaseSeed();
    const { data } = await getSupabase().from("users").select("*").eq("email", mail).maybeSingle();
    return (data as UserRow) ?? undefined;
  }
  return getDb().prepare("SELECT * FROM users WHERE email = ?").get(mail) as UserRow | undefined;
}

export async function getUserById(id: number): Promise<UserRow | undefined> {
  if (hasSupabase()) {
    const { data } = await getSupabase().from("users").select("*").eq("id", id).maybeSingle();
    return (data as UserRow) ?? undefined;
  }
  return getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
}

export async function audit(
  userId: number | null,
  action: string,
  entity = "",
  entityId: string | number = "",
  detail = ""
) {
  const row = {
    user_id: userId,
    action,
    entity,
    entity_id: String(entityId),
    detail,
    created_at: new Date().toISOString(),
  };
  if (hasSupabase()) {
    await getSupabase().from("audit_log").insert(row);
    return;
  }
  getDb()
    .prepare(
      "INSERT INTO audit_log (user_id, action, entity, entity_id, detail, created_at) VALUES (?,?,?,?,?,?)"
    )
    .run(row.user_id, row.action, row.entity, row.entity_id, row.detail, row.created_at);
}
