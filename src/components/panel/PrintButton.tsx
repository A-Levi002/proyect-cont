"use client";

import { Printer } from "@/components/icons";

export function PrintButton({ label = "Imprimir" }: { label?: string }) {
  return (
    <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
      <Printer size={16} /> {label}
    </button>
  );
}
