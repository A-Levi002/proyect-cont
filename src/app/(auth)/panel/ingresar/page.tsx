import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { getSessionUser } from "@/lib/auth";
import { Flash } from "@/components/panel/Flash";
import { DemoAccounts } from "@/components/panel/DemoLogin";
import {
  ArrowLeft,
  BarChart3,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acceso al panel" };

const DEMO_ACCOUNTS = [
  { role: "dueno", label: "Dueño", email: "dueno@polleria.bo", password: "dueno123" },
  { role: "admin", label: "Administrador", email: "admin@polleria.bo", password: "admin123" },
  { role: "empleado", label: "Empleado", email: "empleado@polleria.bo", password: "empleado123" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ err?: string; ok?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/panel");
  const sp = await searchParams;

  return (
    <div className="auth-shell">
      <aside className="auth-hero">
        <Link href="/" className="auth-brand">
          <img src="/img/logo-pollo.jpg" alt="" width={48} height={48} />
          <span>Pollos El Dorado</span>
        </Link>

        <div>
          <span className="eyebrow" style={{ color: "var(--secondary)" }}>
            Panel de gestión
          </span>
          <h1 style={{ marginTop: 10 }}>Todo tu local, en un solo lugar.</h1>
          <p>
            Pedidos, caja, menú, inventario y finanzas. Cada persona ve solo lo que le
            corresponde según su rol.
          </p>
          <div className="auth-features">
            <div className="auth-feature">
              <Wallet size={19} />
              <div>
                <strong>Pedidos y caja</strong>
                Empleados y administradores gestionan el día a día.
              </div>
            </div>
            <div className="auth-feature">
              <ShieldCheck size={19} />
              <div>
                <strong>Permisos por rol</strong>
                Empleado, administrador y dueño con accesos separados.
              </div>
            </div>
            <div className="auth-feature">
              <BarChart3 size={19} />
              <div>
                <strong>Finanzas y reportes</strong>
                Solo el dueño ve ganancias, gastos y exportaciones.
              </div>
            </div>
            <div className="auth-feature">
              <Sparkles size={19} />
              <div>
                <strong>Análisis inteligente</strong>
                Recomendaciones automáticas con los datos de tu negocio.
              </div>
            </div>
          </div>
        </div>

        <p className="auth-hero-foot">Sistema interno · Pollos El Dorado · Cochabamba</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h2>Acceso al panel</h2>
          <p>Ingresá con tu cuenta para gestionar pedidos, caja y la operación del local.</p>
          <Flash ok={sp.ok} err={sp.err} />

          <form id="login-form" action={loginAction} className="auth-form">
            <label className="field">
              <span>Correo electrónico</span>
              <div className="input-icon">
                <Mail size={17} />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="tu@polleria.bo"
                />
              </div>
            </label>
            <label className="field">
              <span>Contraseña</span>
              <div className="input-icon">
                <Lock size={17} />
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
              </div>
            </label>
            <button type="submit" className="btn btn-primary btn-block btn-lg">
              Ingresar al panel
            </button>
          </form>

          <DemoAccounts accounts={DEMO_ACCOUNTS} />

          <p className="muted" style={{ fontSize: "0.78rem", marginTop: 14 }}>
            Las cuentas de demostración son solo para probar. Cambiá las contraseñas desde el panel
            antes de usar en producción.
          </p>

          <Link href="/" className="auth-back">
            <ArrowLeft size={15} /> Volver al sitio
          </Link>
        </div>
      </main>
    </div>
  );
}
