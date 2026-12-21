"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "@/components/icons";

export function TrackForm({ initialCode = "" }: { initialCode?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);

  return (
    <form
      className="track-form"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = code.trim().toUpperCase();
        if (clean) router.push(`/track?code=${encodeURIComponent(clean)}`);
      }}
    >
      <Search size={20} />
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Ej. PB-AB12C"
        aria-label="Código de pedido"
        autoComplete="off"
      />
      <button type="submit" className="btn btn-primary">
        Buscar pedido
      </button>
    </form>
  );
}
