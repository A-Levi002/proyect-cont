/**
 * Fechas del negocio en horario de Bolivia (UTC-4, sin horario de verano).
 * Internamente las marcas de tiempo se guardan como ISO UTC.
 */

const BOLIVIA_OFFSET_MS = -4 * 60 * 60 * 1000;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function boliviaParts(date: Date) {
  const d = new Date(date.getTime() + BOLIVIA_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

export function todayBolivia(now: Date = new Date()): string {
  const p = boliviaParts(now);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  if (!from || !to || from > to) return out;
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 400) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard++;
  }
  return out;
}

/** Inicio del día en Bolivia, expresado en UTC (04:00Z). */
export function dayStartUTC(dateStr: string): string {
  return `${dateStr}T04:00:00.000Z`;
}

/** Fin exclusivo del día en Bolivia, expresado en UTC. */
export function dayEndUTC(dateStr: string): string {
  return `${addDays(dateStr, 1)}T04:00:00.000Z`;
}

export function localDateOf(iso: string): string {
  return todayBolivia(new Date(iso));
}

export function formatDateBo(dateStr: string): string {
  if (!dateStr) return "—";
  const datePart = dateStr.slice(0, 10);
  const [y, m, d] = datePart.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function formatDateTimeBo(iso: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const p = boliviaParts(date);
  return `${pad(p.day)}/${pad(p.month)}/${p.year} ${pad(p.hour)}:${pad(p.minute)}`;
}

export function formatTimeBo(iso: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const p = boliviaParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Rango del mes calendario actual en Bolivia. */
export function monthRange(): { from: string; to: string } {
  const today = todayBolivia();
  const [y, m] = today.split("-").map(Number);
  const from = `${y}-${pad(m)}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const to = `${y}-${pad(m)}-${pad(last)}`;
  return { from, to };
}

export function lastNDaysRange(n: number): { from: string; to: string } {
  const to = todayBolivia();
  return { from: addDays(to, -(n - 1)), to };
}
