import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { PanelNav } from "@/components/panel/PanelNav";
import { ROLE_LABELS } from "@/lib/constants";
import { LogOut, User } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/panel/ingresar");

  return (
    <div className="panel-app">
      <aside className="panel-sidebar">
        <Link href="/panel" className="panel-brand">
          <img src="/img/logo-pollo.jpg" alt="" width={42} height={42} />
          <span>
            <strong>Pollos El Dorado</strong>
            <small>Panel de gestión</small>
          </span>
        </Link>

        <PanelNav role={user.role} />

        <div className="panel-sidebar-foot">
          <div className="panel-user">
            <span className="panel-user-avatar">
              <User size={18} />
            </span>
            <span className="panel-user-info">
              <strong>{user.name}</strong>
              <span>{ROLE_LABELS[user.role]}</span>
            </span>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="logout-button">
              <LogOut size={16} /> Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <div className="panel-main">
        <header className="panel-topbar">
          <div className="panel-topbar-crumb">
            Panel de gestión <span>· Pollos El Dorado</span>
          </div>
          <div className="panel-topbar-actions">
            <span className="panel-topbar-role">{ROLE_LABELS[user.role]}</span>
            <span className="panel-topbar-live">Sistema activo</span>
          </div>
        </header>
        <main className="panel-content">{children}</main>
      </div>
    </div>
  );
}
