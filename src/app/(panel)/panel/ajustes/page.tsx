import type { Metadata } from "next";
import { requirePageUser } from "@/lib/auth";
import { getBusinessSettings, getDeliveryFeeCents } from "@/lib/orders";
import { saveSettingsAction } from "@/app/actions/panel-settings";
import { changeOwnPasswordAction } from "@/app/actions/panel-users";
import { centsToInput } from "@/lib/money";
import { Flash } from "@/components/panel/Flash";
import { ConfirmButton } from "@/components/panel/ConfirmButton";
import { Info, Lock, Save, Settings as SettingsIcon, Store } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ajustes" };

export default async function AjustesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const user = await requirePageUser(["dueno"]);
  const sp = await searchParams;
  const settings = await getBusinessSettings();
  const deliveryFee = await getDeliveryFeeCents();

  return (
    <>
      <Flash ok={sp.ok} err={sp.err} />
      <div className="page-head">
        <div>
          <h1>Ajustes</h1>
          <p>Datos del negocio, costo de envío y seguridad de tu cuenta. Solo el dueño puede modificarlos.</p>
        </div>
      </div>

      <div className="flash flash-ok" style={{ marginBottom: 18 }}>
        <Info size={18} />
        <span>
          Los cambios de nombre, teléfono, dirección y textos del sitio se reflejan de inmediato en la página
          pública.
        </span>
      </div>

      <form action={saveSettingsAction} className="panel-grid side" style={{ alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <Store size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Datos del negocio
            </h2>
            <div className="form-grid two">
              <label className="field">
                <span>Nombre del negocio</span>
                <input name="business_name" defaultValue={settings.business_name || ""} required />
              </label>
              <label className="field">
                <span>Teléfono</span>
                <input name="phone" defaultValue={settings.phone || ""} placeholder="4 123 4567" />
              </label>
              <label className="field">
                <span>WhatsApp (solo dígitos, con país)</span>
                <input name="whatsapp" defaultValue={settings.whatsapp || ""} placeholder="59171234567" />
              </label>
              <label className="field">
                <span>Ciudad</span>
                <input name="city" defaultValue={settings.city || ""} placeholder="Cochabamba, Bolivia" />
              </label>
              <label className="field" style={{ gridColumn: "1 / -1" }}>
                <span>Dirección</span>
                <input name="address" defaultValue={settings.address || ""} />
              </label>
              <label className="field" style={{ gridColumn: "1 / -1" }}>
                <span>Horario de atención</span>
                <input name="hours" defaultValue={settings.hours || ""} />
              </label>
              <label className="field">
                <span>Instagram</span>
                <input name="instagram" defaultValue={settings.instagram || ""} placeholder="@polleriaelbuensabor" />
              </label>
              <label className="field">
                <span>Facebook</span>
                <input name="facebook" defaultValue={settings.facebook || ""} />
              </label>
            </div>
          </section>

          <section className="card">
            <h2>Textos del sitio</h2>
            <div className="form-grid">
              <label className="field">
                <span>Título principal (hero)</span>
                <input name="hero_title" defaultValue={settings.hero_title || ""} />
              </label>
              <label className="field">
                <span>Subtítulo (hero)</span>
                <textarea name="hero_subtitle" rows={3} defaultValue={settings.hero_subtitle || ""} />
              </label>
            </div>
          </section>

          <section className="card">
            <h2>Delivery y estado del local</h2>
            <div className="form-grid two">
              <label className="field">
                <span>Costo de envío (Bs)</span>
                <input
                  name="delivery_fee"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={centsToInput(deliveryFee)}
                />
              </label>
              <label className="checkbox-field" style={{ marginTop: 26 }}>
                <input type="checkbox" name="open" value="1" defaultChecked={settings.open !== "0"} />
                <span>Local abierto para pedidos</span>
              </label>
              <label className="field" style={{ gridColumn: "1 / -1" }}>
                <span>Nota de envío</span>
                <input
                  name="delivery_note"
                  defaultValue={settings.delivery_note || ""}
                  placeholder="Envío a domicilio en Cochabamba. Gratis en pollo entero."
                />
              </label>
            </div>
            <p className="field-hint" style={{ marginTop: 12 }}>
              El envío es gratuito automáticamente en los puestos marcados con «Envío gratis» y con el cupón
              ENVIOGRATIS.
            </p>
          </section>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="card">
            <h2>
              <Save size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Guardar configuración
            </h2>
            <p className="muted" style={{ fontSize: "0.88rem", marginBottom: 14 }}>
              Se guardan todos los campos de esta página a la vez. La acción queda registrada en auditoría.
            </p>
            <button type="submit" className="btn btn-primary btn-block">
              <Save size={16} /> Guardar ajustes
            </button>
          </section>

          <section className="card">
            <h2>
              <SettingsIcon size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
              Rol y permisos
            </h2>
            <div className="kv-list">
              <div>
                <span>Cuenta</span>
                <strong>{user.name}</strong>
              </div>
              <div>
                <span>Correo</span>
                <strong>{user.email}</strong>
              </div>
              <div>
                <span>Rol</span>
                <strong>Dueño</strong>
              </div>
            </div>
            <p className="field-hint" style={{ marginTop: 12 }}>
              Solo el dueño accede a finanzas, reportes, análisis IA, auditoría y ajustes. Los administradores
              gestionan menú, promociones, inventario y empleados; los empleados operan pedidos y caja.
            </p>
          </section>
        </div>
      </form>

      <section className="card" style={{ marginTop: 18, maxWidth: 560 }}>
        <h2>
          <Lock size={18} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }} />
          Cambiar mi contraseña
        </h2>
        <p className="muted" style={{ fontSize: "0.88rem", marginBottom: 14 }}>
          Al cambiarla se cierran todas tus sesiones y volvés al inicio de sesión.
        </p>
        <form action={changeOwnPasswordAction} className="form-grid">
          <label className="field">
            <span>Contraseña actual *</span>
            <input name="current" type="password" required autoComplete="current-password" />
          </label>
          <div className="form-grid two">
            <label className="field">
              <span>Nueva contraseña *</span>
              <input name="next" type="password" minLength={6} required autoComplete="new-password" />
            </label>
            <label className="field">
              <span>Repetir nueva contraseña *</span>
              <input name="confirm" type="password" minLength={6} required autoComplete="new-password" />
            </label>
          </div>
          <div>
            <ConfirmButton
              message="¿Cambiar tu contraseña? Se cerrarán tus sesiones actuales."
              className="btn btn-outline"
            >
              <Lock size={15} /> Actualizar contraseña
            </ConfirmButton>
          </div>
        </form>
      </section>
    </>
  );
}
