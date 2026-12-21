import "server-only";
import { redirect } from "next/navigation";

/**
 * Redirige a una ruta del panel agregando un mensaje flash en la query string.
 * Se usa desde server actions: `flash("/panel/menu", "ok", "Precio actualizado")`.
 */
export function flash(path: string, type: "ok" | "err", message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${type}=${encodeURIComponent(message)}`);
}
