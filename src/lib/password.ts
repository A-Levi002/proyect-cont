import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Formato almacenado: `<salt hex>$<hash hex>`. */
export function hashPasswordSync(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  return `${salt}$${derived.toString("hex")}`;
}

export function verifyPasswordSync(plain: string, stored: string): boolean {
  const [salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  try {
    const derived = scryptSync(plain, salt, KEY_LENGTH, SCRYPT_OPTIONS);
    const expected = Buffer.from(hash, "hex");
    if (expected.length !== derived.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return hashPasswordSync(plain);
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  return verifyPasswordSync(plain, stored);
}
