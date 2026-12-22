import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getProducts, getPuestos } from "@/lib/orders";
import { saveProductAction, savePuestoAction, toggleProductAction } from "@/app/actions/panel-menu";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/constants";
import { centsToInput, formatBs } from "@/lib/money";
import { Flash } from "@/components/panel/Flash";
import { Info } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Menú y precios" };

const CATEGORIES: ProductCategory[] = ["pollo", "gaseosa", "extra"];

export default async function MenuAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser(["admin", "dueno"]);
  const sp = await searchParams;
  const isOwner = user.role === "dueno";
  const puestos = await getPuestos(false);
  const products = await getProducts(false);

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Menú y precios</h1>
          <p>
            Editá precios, nombres y disponibilidad. Los cambios se ven al instante en el sitio
            público.
          </p>
        </div>
      </div>

      <div className="flash flash-ok" style={{ marginBottom: 18 }}>
        <Info size={18} />
        <span>
          {isOwner
            ? "Como dueño podés editar precios de venta y costos. Los costos alimentan el cálculo de ganancias."
            : "Como administrador podés editar precios de venta y disponibilidad. Los costos solo los gestiona el dueño."}
        </span>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Puestos y promociones por porción</h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            La promo se aplica al precio de los productos del puesto
          </span>
        </div>
        <div className="admin-list">
          {puestos.map((p) => (
            <div className="puesto-admin" key={p.id} style={{ gridTemplateColumns: "auto minmax(0,1fr)" }}>
              <img src={p.image} alt={p.name} />
              <div>
                <strong style={{ fontFamily: "var(--font-display)" }}>{p.name}</strong>
                <div className="muted" style={{ fontSize: "0.8rem", marginTop: 2 }}>
                  {p.pieces} presa(s) · {p.serves}
                  {p.promo_percent > 0 ? ` · Promo activa −${p.promo_percent}%` : ""}
                </div>
                <form action={savePuestoAction} className="puesto-admin-form" style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={p.id} />
                  <label className="field">
                    <span>Promo %</span>
                    <input
                      name="promo_percent"
                      type="number"
                      min="0"
                      max="90"
                      defaultValue={p.promo_percent}
                    />
                  </label>

                  <button type="submit" className="btn btn-outline btn-sm" style={{ marginBottom: 3 }}>
                    Guardar puesto
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      </section>

      {CATEGORIES.map((cat) => {
        const list = products.filter((p) => p.category === cat);
        return (
          <section className="card" style={{ marginBottom: 18 }} key={cat}>
            <div className="card-head">
              <h2>{CATEGORY_LABELS[cat]}</h2>
              <span className="muted" style={{ fontSize: "0.82rem" }}>
                {list.length} producto(s)
              </span>
            </div>
            {list.length === 0 ? (
              <p className="empty-note">No hay productos en esta categoría.</p>
            ) : (
              <div className="admin-list">
                {list.map((p) => (
                  <div className={`admin-row ${p.active ? "" : "inactive"}`} key={p.id}>
                    <div className="admin-row-main">
                      <img src={p.image || "/img/producto-pollo.svg"} alt={p.name} />
                      <div className="admin-row-title">
                        <strong>
                          {[p.name, p.variant, p.size].filter(Boolean).join(" · ")}
                        </strong>
                        <span>
                          {formatBs(p.price_cents)}
                          {isOwner ? ` · costo ${formatBs(p.cost_cents)}` : ""}
                          {p.puesto_id ? ` · puesto: ${puestos.find((x) => x.id === p.puesto_id)?.name ?? "—"}` : ""}
                        </span>
                      </div>
                      <div className="admin-row-actions">
                        <span className={`status-badge ${p.active ? "status-entregado" : "status-cancelado"}`}>
                          {p.active ? "Activo" : "Pausado"}
                        </span>
                        <form action={toggleProductAction} className="inline-form">
                          <input type="hidden" name="id" value={p.id} />
                          <button type="submit" className="btn btn-outline btn-sm">
                            {p.active ? "Pausar" : "Activar"}
                          </button>
                        </form>
                      </div>
                    </div>

                    <form
                      action={saveProductAction}
                      className="admin-row-fields"
                      style={{ gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))" }}
                    >
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="category" value={p.category} />
                      <input type="hidden" name="image" value={p.image} />
                      <input type="hidden" name="puesto_id" value={p.puesto_id ?? ""} />
                      <label className="field field-wide">
                        <span>Nombre</span>
                        <input name="name" defaultValue={p.name} required />
                      </label>
                      <label className="field">
                        <span>Variante</span>
                        <input name="variant" defaultValue={p.variant} placeholder="Pierna" />
                      </label>
                      <label className="field">
                        <span>Tamaño</span>
                        <input name="size" defaultValue={p.size} placeholder="500 ml" />
                      </label>
                      <label className="field">
                        <span>Precio (Bs)</span>
                        <input
                          name="price"
                          type="number"
                          step="0.01"
                          min="0.01"
                          defaultValue={centsToInput(p.price_cents)}
                          required
                        />
                      </label>
                      {isOwner && (
                        <label className="field">
                          <span>Costo (Bs)</span>
                          <input
                            name="cost"
                            type="number"
                            step="0.01"
                            min="0"
                            defaultValue={centsToInput(p.cost_cents)}
                          />
                        </label>
                      )}
                      <label className="field">
                        <span>Orden</span>
                        <input name="sort" type="number" defaultValue={p.sort} />
                      </label>
                      <label className="field field-wide">
                        <span>Descripción</span>
                        <input name="description" defaultValue={p.description} />
                      </label>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <label className="checkbox-field">
                          <input type="checkbox" name="active" value="1" defaultChecked={(p.active === 1 || p.active === true)} />
                          <span>Activo</span>
                        </label>
                        <button type="submit" className="btn btn-primary btn-sm">
                          Guardar
                        </button>
                      </div>
                    </form>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <section className="card">
        <h2>Agregar producto</h2>
        <form
          action={saveProductAction}
          className="form-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", alignItems: "end" }}
        >
          <input type="hidden" name="id" value="0" />
          <label className="field" style={{ gridColumn: "span 2" }}>
            <span>Nombre *</span>
            <input name="name" required placeholder="Ej. 1/4 de Pollo" />
          </label>
          <label className="field">
            <span>Categoría *</span>
            <select name="category" defaultValue="pollo">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Puesto (pollo)</span>
            <select name="puesto_id" defaultValue="">
              <option value="">Sin puesto</option>
              {puestos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Variante</span>
            <input name="variant" placeholder="Pierna / Pecho / …" />
          </label>
          <label className="field">
            <span>Tamaño</span>
            <input name="size" placeholder="500 ml" />
          </label>
          <label className="field">
            <span>Precio (Bs) *</span>
            <input name="price" type="number" step="0.01" min="0.01" required placeholder="28.00" />
          </label>
          {isOwner && (
            <label className="field">
              <span>Costo (Bs)</span>
              <input name="cost" type="number" step="0.01" min="0" placeholder="15.00" />
            </label>
          )}
          <label className="field">
            <span>Orden</span>
            <input name="sort" type="number" defaultValue="50" />
          </label>
          <label className="field">
            <span>Imagen (ruta)</span>
            <input name="image" defaultValue="/img/producto-pollo.svg" />
          </label>
          <label className="field" style={{ gridColumn: "span 2" }}>
            <span>Descripción</span>
            <input name="description" placeholder="Descripción corta para el menú" />
          </label>
          <label className="checkbox-field" style={{ marginBottom: 8 }}>
            <input type="checkbox" name="active" value="1" defaultChecked />
            <span>Activo</span>
          </label>
          <div style={{ marginBottom: 4 }}>
            <button type="submit" className="btn btn-primary">
              Crear producto
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
