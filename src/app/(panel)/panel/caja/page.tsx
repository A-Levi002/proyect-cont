import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { cashSessionSummary, getActiveCashSession } from "@/lib/orders";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { addExpenseAction, addCashMovementAction, closeCashAction, openCashAction } from "@/app/actions/panel-cash";
import { centsToInput, formatBs } from "@/lib/money";
import { formatDateTimeBo, todayBolivia } from "@/lib/dates";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { AlertTriangle, Banknote, Lock, Wallet } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Caja" };

export default async function CajaPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser();
  if (user.role === "empleado" || user.role === "admin" || user.role === "dueno") redirect("/panel?err=No+tienes+permiso+para+acceder+a+caja");
  const sp = await searchParams;
  const openSession = await getActiveCashSession();
  const summary = openSession ? await cashSessionSummary(openSession.id) : null;
  const expected = openSession && summary
    ? openSession.opening_cents + summary.cashSalesCents + summary.ingresosCents - summary.egresosCents
    : 0;
  const isManager = user.role === "admin" || user.role === "dueno";
  const { hasSupabase, getSupabase } = await import("@/lib/supabase");

  let movements: { id: number; type: string; amount_cents: number; concept: string; created_at: string; user_name: string | null; }[] = [];
  let closedSessions: { id: number; opening_cents: number; closing_cents: number | null; expected_cents: number | null; difference_cents: number | null; opened_at: string; closed_at: string | null; opened_name: string | null; }[] = [];
  let expenses: { id: number; category: string; amount_cents: number; description: string; spent_at: string }[] = [];

  if (hasSupabase()) {
    const sb = getSupabase();
    if (openSession) {
      const { data } = await sb.from("cash_movements").select("id,type,amount_cents,concept,created_at,user_id").eq("session_id", openSession.id).order("id",{ascending:false});
      const rows = (data||[]) as any[];
      const userIds = [...new Set(rows.map(r=>r.user_id).filter(Boolean))];
      let nameMap = new Map<number,string>();
      if (userIds.length) { const { data: us } = await sb.from("users").select("id,name").in("id", userIds); nameMap = new Map(((us||[]) as any[]).map(u=>[u.id,u.name])); }
      movements = rows.map(r=>({ ...r, user_name: r.user_id ? (nameMap.get(r.user_id) ?? null) : null }));
    }
    const { data: cs } = await sb.from("cash_sessions").select("id,opening_cents,closing_cents,expected_cents,difference_cents,opened_at,closed_at,opened_by").eq("status","cerrada").order("id",{ascending:false}).limit(8);
    const csRows = (cs||[]) as any[];
    const openerIds = [...new Set(csRows.map(r=>r.opened_by).filter(Boolean))];
    let openerMap = new Map<number,string>();
    if (openerIds.length) { const { data: us } = await sb.from("users").select("id,name").in("id", openerIds); openerMap = new Map(((us||[]) as any[]).map(u=>[u.id,u.name])); }
    closedSessions = csRows.map(r=>({ ...r, opened_name: r.opened_by ? (openerMap.get(r.opened_by) ?? null) : null }));
    if (isManager) {
      const { data: ex } = await sb.from("expenses").select("id,category,amount_cents,description,spent_at").order("spent_at",{ascending:false}).order("id",{ascending:false}).limit(6);
      expenses = (ex||[]) as any[];
    }
  } else {
    const db = getDb();
    movements = openSession ? (db.prepare(`SELECT m.*, u.name AS user_name FROM cash_movements m LEFT JOIN users u ON u.id = m.user_id WHERE m.session_id = ? ORDER BY m.id DESC`).all(openSession.id) as any[]) : [];
    closedSessions = db.prepare(`SELECT s.*, u.name AS opened_name FROM cash_sessions s LEFT JOIN users u ON u.id = s.opened_by WHERE s.status = 'cerrada' ORDER BY s.id DESC LIMIT 8`).all() as any[];
    expenses = isManager ? (db.prepare("SELECT * FROM expenses ORDER BY spent_at DESC, id DESC LIMIT 6").all() as any[]) : [];
  }

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Caja</h1>
          <p>Apertura, movimientos y cierre del turno. Todo queda registrado en auditoría.</p>
        </div>
      </div>

      {!openSession ? (
        <div className="panel-grid wide-left">
          <section className="card">
            <h2>
              <Wallet size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Abrir caja
            </h2>
            <p className="muted" style={{ fontSize: "0.88rem", marginBottom: 14 }}>
              Registrá el efectivo inicial con el que arrancás el turno.
            </p>
            <form action={openCashAction} className="form-grid">
              <label className="field">
                <span>Monto de apertura (Bs)</span>
                <input name="opening" type="number" step="0.01" min="0" defaultValue="0" required />
              </label>
              <label className="field">
                <span>Notas (opcional)</span>
                <input name="notes" placeholder="Ej. Turno mañana" />
              </label>
              <button type="submit" className="btn btn-primary">
                Abrir caja
              </button>
            </form>
          </section>
          <section className="card">
            <h2>Cómo funciona la caja</h2>
            <ul className="rec-list">
              <li>
                <Banknote size={17} />
                <span>Al abrir la caja se guarda el fondo inicial. Los pedidos cobrados en efectivo se suman automáticamente.</span>
              </li>
              <li>
                <Wallet size={17} />
                <span>Podés registrar ingresos o egresos de efectivo con su concepto (por ejemplo, cambio o compra de hielo).</span>
              </li>
              <li>
                <Lock size={17} />
                <span>Al cerrar, ingresás el efectivo contado y el sistema calcula la diferencia contra lo esperado.</span>
              </li>
            </ul>
          </section>
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi kpi-brand">
              <span className="kpi-label">Apertura</span>
              <span className="kpi-value">{formatBs(openSession.opening_cents)}</span>
              <span className="kpi-hint">Abierta el {formatDateTimeBo(openSession.opened_at)}</span>
            </div>
            <div className="kpi kpi-green">
              <span className="kpi-label">Ventas en efectivo</span>
              <span className="kpi-value">{formatBs(summary?.cashSalesCents ?? 0)}</span>
              <span className="kpi-hint">
                {summary?.ordersCount ?? 0} pedidos · total {formatBs(summary?.totalSalesCents ?? 0)}
              </span>
            </div>
            <div className="kpi kpi-amber">
              <span className="kpi-label">Movimientos</span>
              <span className="kpi-value">
                +{formatBs(summary?.ingresosCents ?? 0)} / −{formatBs(summary?.egresosCents ?? 0)}
              </span>
              <span className="kpi-hint">Ingresos / egresos manuales</span>
            </div>
            <div className="kpi kpi-brand">
              <span className="kpi-label">Efectivo esperado</span>
              <span className="kpi-value">{formatBs(expected)}</span>
              <span className="kpi-hint">Apertura + efectivo + ingresos − egresos</span>
            </div>
          </div>

          <div className="panel-grid side">
            <section className="card">
              <h2>Movimientos de la caja</h2>
              {movements.length === 0 ? (
                <p className="empty-note">Todavía no hay movimientos manuales en este turno.</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Hora</th>
                        <th>Tipo</th>
                        <th>Concepto</th>
                        <th>Registró</th>
                        <th className="num">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td>{formatDateTimeBo(m.created_at)}</td>
                          <td>
                            <span className={`status-badge ${m.type === "ingreso" ? "status-entregado" : "status-cancelado"}`}>
                              {m.type === "ingreso" ? "Ingreso" : "Egreso"}
                            </span>
                          </td>
                          <td>{m.concept}</td>
                          <td>{m.user_name || "—"}</td>
                          <td className="num">
                            {m.type === "ingreso" ? "+" : "−"}
                            {formatBs(m.amount_cents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <section className="card">
                <h2>Registrar movimiento</h2>
                <form action={addCashMovementAction} className="form-grid">
                  <label className="field">
                    <span>Tipo</span>
                    <select name="type" defaultValue="ingreso">
                      <option value="ingreso">Ingreso de efectivo</option>
                      <option value="egreso">Egreso de efectivo</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Monto (Bs)</span>
                    <input name="amount" type="number" step="0.01" min="0.01" required />
                  </label>
                  <label className="field">
                    <span>Concepto</span>
                    <input name="concept" required placeholder="Ej. Cambio, compra de hielo" />
                  </label>
                  <button type="submit" className="btn btn-outline">
                    Registrar movimiento
                  </button>
                </form>
              </section>

              <section className="card">
                <h2>
                  <Lock size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
                  Cerrar caja
                </h2>
                <form action={closeCashAction} className="form-grid">
                  <label className="field">
                    <span>Efectivo contado (Bs)</span>
                    <input
                      name="counted"
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={centsToInput(expected)}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Notas de cierre</span>
                    <textarea name="notes" rows={2} placeholder="Observaciones del turno" />
                  </label>
                  <ConfirmButton
                    message="¿Cerrar la caja? Se guardará el arqueo y no se podrán agregar más movimientos a este turno."
                    className="btn btn-primary"
                  >
                    Cerrar caja y guardar arqueo
                  </ConfirmButton>
                </form>
              </section>
            </div>
          </div>
        </>
      )}

      {isManager && (
        <div className="panel-grid side" style={{ marginTop: 18 }}>
          <section className="card">
            <h2>Gastos recientes</h2>
            {expenses.length === 0 ? (
              <p className="empty-note">No hay gastos registrados.</p>
            ) : (
              <div className="expense-list">
                {expenses.map((e) => (
                  <div className="expense-item" key={e.id}>
                    <div className="expense-item-info">
                      <strong>
                        {e.category} · {e.description}
                      </strong>
                      <span>{e.spent_at}</span>
                    </div>
                    <span className="expense-amount">−{formatBs(e.amount_cents)}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="field-hint">
              Gestioná todos los gastos y el detalle financiero en{" "}
              <Link href="/panel/finanzas" className="link-strong">
                Finanzas
              </Link>
              .
            </p>
          </section>

          <section className="card">
            <h2>Registrar gasto</h2>
            <form action={addExpenseAction} className="form-grid">
              <input type="hidden" name="redirectTo" value="/panel/caja" />
              <div className="form-grid two">
                <label className="field">
                  <span>Categoría</span>
                  <select name="category" defaultValue="Insumos">
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Monto (Bs)</span>
                  <input name="amount" type="number" step="0.01" min="0.01" required />
                </label>
              </div>
              <label className="field">
                <span>Descripción</span>
                <input name="description" required placeholder="Ej. Compra de papas" />
              </label>
              <label className="field">
                <span>Fecha</span>
                <input name="spent_at" type="date" defaultValue={todayBolivia()} required />
              </label>
              <button type="submit" className="btn btn-outline">
                Guardar gasto
              </button>
            </form>
          </section>
        </div>
      )}

      <section className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <h2>Historial de cierres</h2>
          {isManager && (
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              <AlertTriangle size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> Las diferencias quedan registradas
            </span>
          )}
        </div>
        {closedSessions.length === 0 ? (
          <p className="empty-note">Todavía no hay cierres de caja.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Turno</th>
                  <th>Apertura</th>
                  <th>Cierre</th>
                  <th className="num">Inicial</th>
                  <th className="num">Esperado</th>
                  <th className="num">Contado</th>
                  <th className="num">Diferencia</th>
                  <th>Abrió</th>
                </tr>
              </thead>
              <tbody>
                {closedSessions.map((s) => {
                  const diff = s.difference_cents ?? 0;
                  return (
                    <tr key={s.id}>
                      <td>#{s.id}</td>
                      <td>{formatDateTimeBo(s.opened_at)}</td>
                      <td>{s.closed_at ? formatDateTimeBo(s.closed_at) : "—"}</td>
                      <td className="num">{formatBs(s.opening_cents)}</td>
                      <td className="num">{formatBs(s.expected_cents ?? 0)}</td>
                      <td className="num">{formatBs(s.closing_cents ?? 0)}</td>
                      <td className="num" style={{ color: diff === 0 ? "var(--green)" : diff > 0 ? "var(--blue)" : "var(--red)", fontWeight: 700 }}>
                        {diff > 0 ? "+" : ""}
                        {formatBs(diff)}
                      </td>
                      <td>{s.opened_name || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
