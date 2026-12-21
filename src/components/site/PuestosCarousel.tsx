"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { formatBs } from "@/lib/money";

type Puesto = {
  id: number;
  name: string;
  description: string;
  tagline: string;
  image: string;
  serves: string;
  price_label?: string;
  from_cents: number | null;
  promo_percent: number;
};

export function PuestosCarousel({ puestos }: { puestos: Puesto[] }) {
  const [index, setIndex] = useState(0);
  const total = puestos.length;

  useEffect(() => {
    if (total <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % total), 3500);
    return () => clearInterval(t);
  }, [total]);

  if (total === 0) return null;

  const visible = [0, 1].map((offset) => puestos[(index + offset) % total]);

  return (
    <div className="puestos-carousel">
      <div className="puestos-grid puestos-grid-rotating">
        {visible.map((p, i) => (
          <Link href="#menu" className="puesto-card" key={`${p.id}-${index}-${i}`}>
            <div className="puesto-media">
              <img src={p.image} alt={p.name} />
              {p.promo_percent > 0 ? <span className="badge badge-promo">−{p.promo_percent}%</span> : null}
            </div>
            <div className="puesto-body">
              <h3>{p.name}</h3>
              <p>{p.tagline || p.description}</p>
              <div className="puesto-meta">
                <span className="puesto-price">
                  Desde {formatBs(p.from_cents ?? 0)} <small>· {p.serves}</small>
                </span>
                <span className="puesto-link">Pedir <ArrowRight size={13} /></span>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {total > 1 && (
        <div className="puestos-dots" aria-label="Rotación de productos">
          {puestos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={`puestos-dot ${i === index ? "is-active" : ""}`}
              onClick={() => setIndex(i)}
              aria-label={`Ver ${p.name}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
