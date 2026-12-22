import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  saveInventoryAction,
  toggleInventoryAction,
  moveStockAction,
} from "@/app/actions/panel-inventory";
import { centsToInput, formatBs } from "@/lib/money";
import { formatDateTimeBo } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { AlertTriangle, Info, Package, RefreshCw, Plus } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inventario" };

type InventoryRow = {
  id: number;
  name: string;
  unit: string;
  stock: number;
  min_stock: number;
  cost_cents: number;
  active: number;
  created_at: string;
};

type MovementRow = {
  id: number;
  item_id: number;
  item_name: string | null;
  unit: string | null;
  type: string;
  qty: number;
  note: string;
  created_at: string;
  user_name: string | null;
};

const MOVE_LABELS: Record<string, string> = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste: "Ajuste",
};

export default async function InventarioPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser(["admin", "dueno"]);
  const sp = await searchParams;
  const isOwner = user.role === "dueno";
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");
  let items: InventoryRow[] = [];
  let movements: MovementRow[] = [];
  if (hasSupabase()) {
    const sb = getSupabase();
    const { data } = await sb.from("inventory_items").select("*").order("active", {ascending:false}).order("name");
    items = (data || []) as any;
    const { data: movs } = await sb.from("inventory_movements").select("*, inventory_items(name,unit), users(name)").order("id",{ascending:false}).limit(25);
    movements = ((movs||[]) as any[]).map((m:any)=>({
      ...m,
      item_name: m.inventory_items?.name ?? null,
      unit: m.inventory_items?.unit ?? null,
      user_name: m.users?.name ?? null,
    }));
  } else {
    const db = getDb();
    items = db.prepare("SELECT * FROM inventory_items ORDER BY active DESC, name").all() as InventoryRow[];
    movements = db.prepare(`SELECT m.*, i.name AS item_name, i.unit AS unit, u.name AS user_name
       FROM inventory_movements m
       LEFT JOIN inventory_items i ON i.id = m.item_id
       LEFT JOIN users u ON u.id = m.user_id
       ORDER BY m.id DESC LIMIT 25`).all() as MovementRow[];
  }
  const active = items.filter((i) => (i.active === 1 || i.active === true));
  const lowStock = active.filter((i) => i.stock <= i.min_stock);
  const outOfStock = active.filter((i) => i.stock <= 0);
  const stockValue = active.reduce((sum, i) => sum + Number(i.stock) * Number(i.cost_cents), 0);

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Inventario</h1>
          <p>Controlá insumos, stock mínimo y movimientos. Las alertas te avisan cuándo reponer.</p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi kpi-brand">
          <span className="kpi-label">Insumos activos</span>
          <span className="kpi-value">{active.length}</span>
          <span className="kpi-hint">{items.length - active.length} desactivado(s)</span>
        </div>
        <div className={`kpi ${lowStock.length > 0 ? "kpi-red" : "kpi-green"}`}>
          <span className="kpi-label">Stock bajo</span>
          <span className="kpi-value">{lowStock.length}</span>
          <span className="kpi-hint">Por debajo del mínimo</span>
        </div>
        <div className="kpi kpi-amber">
          <span className="kpi-label">Agotados</span>
          <span className="kpi-value">{outOfStock.length}</span>
          <span className="kpi-hint">Sin unidades disponibles</span>
        </div>
        {isOwner ? (
          <div className="kpi kpi-green">
            <span className="kpi-label">Valor del inventario</span>
            <span className="kpi-value">{formatBs(stockValue)}</span>
            <span className="kpi-hint">Stock × costo de insumos activos</span>
          </div>
        ) : (
          <div className="kpi kpi-green">
            <span className="kpi-label">Reposición sugerida</span>
            <span className="kpi-value">{lowStock.length}</span>
            <span className="kpi-hint">Insumos para reponer</span>
          </div>
        )}
      </div>

      {lowStock.length > 0 && (
        <div className="flash flash-err" style={{ marginBottom: 18 }}>
          <AlertTriangle size={18} />
          <span>
            <strong>Reponer:</strong>{" "}
            {lowStock
              .slice(0, 8)
              .map((i) => `${i.name} (${i.stock} ${i.unit} / mín. ${i.min_stock})`)
              .join(", ")}
            {lowStock.length > 8 ? ` y ${lowStock.length - 8} más` : ""}.
          </span>
        </div>
      )}

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="card-head">
          <h2>Insumos</h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {isOwner
              ? "Como dueño podés editar también el costo unitario."
              : "El costo unitario solo lo gestiona el dueño."}
          </span>
        </div>

        {items.length === 0 ? (
          <p className="empty-note">No hay insumos cargados.</p>
        ) : (
          <div className="admin-list">
            {items.map((item) => {
              const low = (item.active === 1 || item.active === true) && item.stock <= item.min_stock;
              return (
                <div className={`admin-row ${item.active ? "" : "inactive"}`} key={item.id}>
                  <div className="admin-row-main">
                    <span
                      className="demo-avatar"
                      style={{
                        width: 42,
                        height: 42,
                        background: low ? "var(--red-soft)" : "var(--secondary-soft)",
                        color: low ? "var(--red)" : "#8a651d",
                      }}
                    >
                      <Package size={18} />
                    </span>
                    <div className="admin-row-title">
                      <strong>{item.name}</strong>
                      <span>
                        Stock {item.stock} {item.unit} · mínimo {item.min_stock} ·{" "}
                        {item.active ? (low ? "reponer" : "stock ok") : "desactivado"}
                        {isOwner ? ` · costo ${formatBs(item.cost_cents)} / ${item.unit}` : ""}
                      </span>
                    </div>
                    <div className="admin-row-actions">
                      <span
                        className={`status-badge ${
                          !(item.active === 1 || item.active === true)
                            ? "status-cancelado"
                            : item.stock <= 0
                              ? "status-cancelado"
                              : low
                                ? "status-pendiente"
                                : "status-entregado"
                        }`}
                      >
                        {!(item.active === 1 || item.active === true)
                          ? "Inactivo"
                          : item.stock <= 0
                            ? "Agotado"
                            : low
                              ? "Stock bajo"
                              : "Disponible"}
                      </span>
                      <form action={toggleInventoryAction} className="inline-form">
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className="btn btn-outline btn-sm">
                          {item.active ? "Desactivar" : "Activar"}
                        </button>
                      </form>
                    </div>
                  </div>

                  <div className="panel-grid two" style={{ marginBottom: 0, gap: 12 }}>
                    <form
                      action={saveInventoryAction}
                      className="admin-row-fields"
                      style={{ gridTemplateColumns: "repeat(auto-fit, minmax(112px, 1fr))" }}
                    >
                      <input type="hidden" name="id" value={item.id} />
                      <label className="field field-wide">
                        <span>Nombre</span>
                        <input name="name" defaultValue={item.name} required />
                      </label>
                      <label className="field">
                        <span>Unidad</span>
                        <input name="unit" defaultValue={item.unit} placeholder="kg, unidad…" />
                      </label>
                      <label className="field">
                        <span>Stock</span>
                        <input name="stock" type="number" step="0.01" min="0" defaultValue={item.stock} />
                      </label>
                      <label className="field">
                        <span>Mínimo</span>
                        <input name="min_stock" type="number" step="0.01" min="0" defaultValue={item.min_stock} />
                      </label>
                      {isOwner && (
                        <label className="field">
                          <span>Costo (Bs)</span>
                          <input
                            name="cost"
                            type="number"
                            step="0.01"
                            min="0"
                            defaultValue={centsToInput(item.cost_cents)}
                          />
                        </label>
                      )}
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <label className="checkbox-field">
                          <input type="checkbox" name="active" value="1" defaultChecked={(item.active === 1 || item.active === true)} />
                          <span>Activo</span>
                        </label>
                        <button type="submit" className="btn btn-primary btn-sm">
                          Guardar
                        </button>
                      </div>
                    </form>

                    {(item.active === 1 || item.active === true) && (
                      <form
                        action={moveStockAction}
                        className="admin-row-fields"
                        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))" }}
                      >
                        <input type="hidden" name="item_id" value={item.id} />
                        <label className="field">
                          <span>Movimiento</span>
                          <select name="type" defaultValue="entrada">
                            <option value="entrada">Entrada (+)</option>
                            <option value="salida">Salida (−)</option>
                            <option value="ajuste">Ajuste (fijar)</option>
                          </select>
                        </label>
                        <label className="field">
                          <span>Cantidad</span>
                          <input name="qty" type="number" step="0.01" min="0.01" required placeholder="0" />
                        </label>
                        <label className="field field-wide">
                          <span>Nota</span>
                          <input name="note" placeholder="Ej. Compra proveedor" />
                        </label>
                        <div style={{ display: "flex", alignItems: "flex-end" }}>
                          <button type="submit" className="btn btn-outline btn-sm">
                            <RefreshCw size={14} /> Registrar
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="panel-grid side">
        <section className="card">
          <div className="card-head">
            <h2>Nuevo insumo</h2>
          </div>
          <form
            action={saveInventoryAction}
            className="form-grid"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", alignItems: "end" }}
          >
            <input type="hidden" name="id" value="0" />
            <label className="field" style={{ gridColumn: "span 2" }}>
              <span>Nombre *</span>
              <input name="name" required placeholder="Ej. Pollo entero" />
            </label>
            <label className="field">
              <span>Unidad</span>
              <input name="unit" defaultValue="unidad" placeholder="unidad, kg, litro" />
            </label>
            <label className="field">
              <span>Stock inicial</span>
              <input name="stock" type="number" step="0.01" min="0" defaultValue="0" />
            </label>
            <label className="field">
              <span>Stock mínimo</span>
              <input name="min_stock" type="number" step="0.01" min="0" defaultValue="0" />
            </label>
            {isOwner && (
              <label className="field">
                <span>Costo unitario (Bs)</span>
                <input name="cost" type="number" step="0.01" min="0" placeholder="0.00" />
              </label>
            )}
            <label className="checkbox-field" style={{ marginBottom: 8 }}>
              <input type="checkbox" name="active" value="1" defaultChecked />
              <span>Activo</span>
            </label>
            <div style={{ marginBottom: 4 }}>
              <button type="submit" className="btn btn-primary">
                <Plus size={16} /> Crear insumo
              </button>
            </div>
          </form>
          <p className="field-hint" style={{ marginTop: 10 }}>
            <Info size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
            Después de crearlo podés registrar entradas, salidas o ajustes de stock.
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Últimos movimientos</h2>
          </div>
          {movements.length === 0 ? (
            <p className="empty-note">Todavía no hay movimientos de stock registrados.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Insumo</th>
                    <th>Tipo</th>
                    <th className="num">Cant.</th>
                    <th>Nota</th>
                    <th>Cuándo</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="cell-main">
                          <strong>{m.item_name ?? "—"}</strong>
                          <span>{m.user_name || "Sistema"}</span>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${
                            m.type === "entrada"
                              ? "status-entregado"
                              : m.type === "salida"
                                ? "status-cancelado"
                                : "status-pendiente"
                          }`}
                        >
                          {MOVE_LABELS[m.type] ?? m.type}
                        </span>
                      </td>
                      <td className="num">
                        {m.type === "entrada" ? "+" : m.type === "salida" ? "−" : "="}
                        {m.qty} {m.unit ?? ""}
                      </td>
                      <td>{m.note || "—"}</td>
                      <td>{formatDateTimeBo(m.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
