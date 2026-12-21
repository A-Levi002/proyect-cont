/** Todos los importes internos se manejan en centavos (enteros). */

export function formatBs(cents: number): string {
  if (!Number.isFinite(cents)) return "Bs 0.00";
  const negative = cents < 0;
  const value = Math.abs(Math.round(cents));
  const integer = Math.floor(value / 100);
  const decimals = String(value % 100).padStart(2, "0");
  const grouped = integer.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}Bs ${grouped}.${decimals}`;
}

/** Convierte un texto en bolivianos ("28", "28,50", "28.50") a centavos. */
export function parseBsToCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const clean = String(value).trim().replace(/[^\d,.-]/g, "").replace(",", ".");
  if (!clean) return 0;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function pct(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}
