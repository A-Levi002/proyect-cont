import { parseBsToCents } from "./money";

export function str(form: FormData, key: string, fallback = ""): string {
  const value = form.get(key);
  return value === null ? fallback : String(value).trim();
}

export function int(form: FormData, key: string, fallback = 0): number {
  const n = parseInt(str(form, key, String(fallback)), 10);
  return Number.isFinite(n) ? n : fallback;
}

export function num(form: FormData, key: string, fallback = 0): number {
  const raw = str(form, key, String(fallback)).replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/** Lee un importe escrito en bolivianos y lo devuelve en centavos. */
export function cents(form: FormData, key: string, fallback = 0): number {
  const raw = form.get(key);
  if (raw === null || String(raw).trim() === "") return fallback;
  return parseBsToCents(String(raw));
}

export function bool(form: FormData, key: string): boolean {
  const value = str(form, key);
  return value === "1" || value === "on" || value === "true";
}

export function itemsJson(form: FormData): { productId: number; qty: number }[] {
  const raw = str(form, "items", "[]");
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((i) => ({ productId: Number(i?.productId), qty: Number(i?.qty) }))
      .filter((i) => Number.isInteger(i.productId) && Number.isInteger(i.qty) && i.qty > 0);
  } catch {
    return [];
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Ocurrió un error inesperado.";
}
