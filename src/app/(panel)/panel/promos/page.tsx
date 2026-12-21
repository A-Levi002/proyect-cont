import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getPromotions } from "@/lib/orders";
import { savePromoAction, togglePromoAction, deletePromoAction } from "@/app/actions/panel-promos";
import { formatBs, centsToInput } from "@/lib/money";
import { formatDateBo } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { Info, Plus, Tag, Trash2 } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Promociones" };

const KIND_LABELS: Record<string, string> = {
  percent: "Porcentaje",
  amount: "Monto fijo",
  freeship: "Envío gratis",
};

export default async function PromosPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  await requirePageUser(["admin", "dueno"]);
  const sp = await searchParams;
  const promos = await getPromotions(false);

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Promociones</h1>
          <p>Cupones que los clientes pueden aplicar en el checkout. Los cambios impactan al instante.</p>
        </div>
      </div>

      <div className="flash flash-ok" style={{ marginBottom: 18 }}>
        <Info size={18} />
        <span>
          Los cupones de porcentaje o monto fijo se descuentan del subtotal. Los de envío gratis cubren el
          delivery si el pedido supera la compra mínima.
        </span>
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Cupones vigentes y pausados</h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {promos.length} cupón(es)
          </span>
        </div>

        {promos.length === 0 ? (
          <p className="empty-note">Todavía no hay cupones. Creá el primero abajo.</p>
        ) : (
          <div className="admin-list">
            {promos.map((promo) => (
              <div className={`admin-row ${promo.active ? "" : "inactive"}`} key={promo.id}>
                <div className="admin-row-main">
                  <span
                    className="demo-avatar"
                    style={{ width: 42, height: 42, background: "var(--primary-soft)", color: "var(--primary-dark)" }}
                  >
                    <Tag size={18} />
                  </span>
                  <div className="admin-row-title">
                    <strong>
                      <code style={{ letterSpacing: "0.05em" }}>{promo.code}</code> ·{" "}
                      {KIND_LABELS[promo.kind] ?? promo.kind}
                      {promo.kind === "percent"
                        ? ` ${promo.value}%`
                        : promo.kind === "amount"
                          ? ` ${formatBs(promo.value)}`
                          : ""}
                    </strong>
                    <span>
                      {promo.description} · mínimo {formatBs(promo.min_cents)} · creado {formatDateBo(promo.created_at)}
                    </span>
                  </div>
                  <div className="admin-row-actions">
                    <span className={`status-badge ${promo.active ? "status-entregado" : "status-cancelado"}`}>
                      {promo.active ? "Activo" : "Pausado"}
                    </span>
                    <form action={togglePromoAction} className="inline-form">
                      <input type="hidden" name="id" value={promo.id} />
                      <button type="submit" className="btn btn-outline btn-sm">
                        {promo.active ? "Pausar" : "Activar"}
                      </button>
                    </form>
                    <form action={deletePromoAction} className="inline-form">
                      <input type="hidden" name="id" value={promo.id} />
                      <ConfirmButton
                        message={`¿Eliminar el cupón ${promo.code}? Los pedidos ya creados no se modifican.`}
                        className="btn btn-ghost btn-sm"
                      >
                        <Trash2 size={15} /> Eliminar
                      </ConfirmButton>
                    </form>
                  </div>
                </div>

                <form
                  action={savePromoAction}
                  className="admin-row-fields"
                  style={{ gridTemplateColumns: "repeat(auto-fit, minmax(132px, 1fr))" }}
                >
                  <input type="hidden" name="id" value={promo.id} />
                  <label className="field">
                    <span>Código</span>
                    <input name="code" defaultValue={promo.code} required style={{ textTransform: "uppercase" }} />
                  </label>
                  <label className="field">
                    <span>Tipo</span>
                    <select name="kind" defaultValue={promo.kind}>
                      <option value="percent">Porcentaje (%)</option>
                      <option value="amount">Monto fijo (Bs)</option>
                      <option value="freeship">Envío gratis</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Valor {promo.kind === "amount" ? "(Bs)" : promo.kind === "percent" ? "(%)" : ""}</span>
                    <input
                      name="value"
                      type="number"
                      step={promo.kind === "amount" ? "0.01" : "1"}
                      min="0"
                      defaultValue={promo.kind === "amount" ? centsToInput(promo.value) : promo.value}
                    />
                  </label>
                  <label className="field">
                    <span>Compra mínima (Bs)</span>
                    <input
                      name="min"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={centsToInput(promo.min_cents)}
                    />
                  </label>
                  <label className="field field-wide">
                    <span>Descripción</span>
                    <input name="description" defaultValue={promo.description} required />
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <label className="checkbox-field">
                      <input type="checkbox" name="active" value="1" defaultChecked={!!promo.active} />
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

      <section className="card">
        <h2>
          <Plus size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
          Crear cupón
        </h2>
        <form
          action={savePromoAction}
          className="form-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", alignItems: "end" }}
        >
          <input type="hidden" name="id" value="0" />
          <label className="field">
            <span>Código *</span>
            <input name="code" required placeholder="Ej. MARTES10" style={{ textTransform: "uppercase" }} />
          </label>
          <label className="field">
            <span>Tipo *</span>
            <select name="kind" defaultValue="percent">
              <option value="percent">Porcentaje (%)</option>
              <option value="amount">Monto fijo (Bs)</option>
              <option value="freeship">Envío gratis</option>
            </select>
          </label>
          <label className="field">
            <span>Valor</span>
            <input name="value" type="number" step="0.01" min="0" placeholder="10" />
          </label>
          <label className="field">
            <span>Compra mínima (Bs)</span>
            <input name="min" type="number" step="0.01" min="0" placeholder="0.00" />
          </label>
          <label className="field" style={{ gridColumn: "span 2" }}>
            <span>Descripción *</span>
            <input name="description" required placeholder="Ej. 10% de descuento los martes" />
          </label>
          <label className="checkbox-field" style={{ marginBottom: 8 }}>
            <input type="checkbox" name="active" value="1" defaultChecked />
            <span>Activo</span>
          </label>
          <div style={{ marginBottom: 4 }}>
            <button type="submit" className="btn btn-primary">
              Crear cupón
            </button>
          </div>
        </form>
        <p className="field-hint" style={{ marginTop: 12 }}>
          Los códigos no distinguen mayúsculas de minúsculas y no pueden repetirse.
        </p>
      </section>
    </>
  );
}
