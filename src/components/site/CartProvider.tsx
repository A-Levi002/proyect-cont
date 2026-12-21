"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const CART_KEY = "polleria_cart_v1";

export type CartItem = {
  productId: number;
  qty: number;
  name: string;
  price_cents: number;
  image: string;
  variant: string;
  size: string;
  category: string;
};

export type CartProduct = Omit<CartItem, "qty">;

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  add: (product: CartProduct, qty?: number) => void;
  setQty: (productId: number, qty: number) => void;
  remove: (productId: number) => void;
  clear: () => void;
  count: number;
  subtotalCents: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function sanitize(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const productId = Number(r.productId);
    const qty = Number(r.qty);
    const price = Number(r.price_cents);
    if (!Number.isInteger(productId) || productId <= 0) continue;
    if (!Number.isFinite(qty) || qty <= 0) continue;
    out.push({
      productId,
      qty: Math.min(100, Math.floor(qty)),
      name: typeof r.name === "string" ? r.name : "Producto",
      price_cents: Number.isFinite(price) ? price : 0,
      image: typeof r.image === "string" ? r.image : "",
      variant: typeof r.variant === "string" ? r.variant : "",
      size: typeof r.size === "string" ? r.size : "",
      category: typeof r.category === "string" ? r.category : "",
    });
  }
  const merged = new Map<number, CartItem>();
  for (const item of out) {
    const existing = merged.get(item.productId);
    if (existing) existing.qty = Math.min(100, existing.qty + item.qty);
    else merged.set(item.productId, item);
  }
  return [...merged.values()];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (raw) setItems(sanitize(JSON.parse(raw)));
    } catch {
      localStorage.removeItem(CART_KEY);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [items, ready]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const add = useCallback((product: CartProduct, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.productId
            ? { ...i, qty: Math.min(100, i.qty + qty), price_cents: product.price_cents }
            : i
        );
      }
      return [...prev, { ...product, qty: Math.max(1, Math.min(100, qty)) }];
    });
  }, []);

  const setQty = useCallback((productId: number, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) return prev.filter((i) => i.productId !== productId);
      return prev.map((i) =>
        i.productId === productId ? { ...i, qty: Math.min(100, Math.floor(qty)) } : i
      );
    });
  }, []);

  const remove = useCallback((productId: number) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((sum, i) => sum + i.qty, 0);
    const subtotalCents = items.reduce((sum, i) => sum + i.qty * i.price_cents, 0);
    return { items, ready, add, setQty, remove, clear, count, subtotalCents, isOpen, open, close };
  }, [items, ready, add, setQty, remove, clear, isOpen, open, close]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
