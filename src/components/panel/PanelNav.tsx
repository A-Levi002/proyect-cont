"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/constants";
import {
  BarChart3,
  ClipboardList,
  Home,
  Package,
  ScrollText,
  Settings,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  Utensils,
} from "@/components/icons";

type NavItem = { href: string; label: string; icon: (p: { size?: number }) => React.ReactNode; group: string };

export function PanelNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const items: NavItem[] = [
    { href: "/panel", label: "Inicio", icon: Home, group: "General" },
  ];

  if (role === "empleado") {
    items.push({ href: "/panel/pedidos", label: "Pedidos / Confirmaciones", icon: ClipboardList, group: "Operación" });
  }

  if (role === "admin") {
    items.push(
      { href: "/panel/pedidos", label: "Pedidos (revisión)", icon: ClipboardList, group: "Operación" },
      { href: "/panel/menu", label: "Menú y precios", icon: Utensils, group: "Gestión" },
      { href: "/panel/promos", label: "Promociones", icon: Tag, group: "Gestión" },
      { href: "/panel/inventario", label: "Inventario", icon: Package, group: "Gestión" },
      { href: "/panel/empleados", label: "Empleados", icon: Users, group: "Gestión" }
    );
  }

  if (role === "dueno") {
    items.push(
      { href: "/panel/inventario", label: "Inventario", icon: Package, group: "Gestión" },
      { href: "/panel/empleados", label: "Personal", icon: Users, group: "Gestión" },
      { href: "/panel/finanzas", label: "Finanzas", icon: TrendingUp, group: "Dueño" },
      { href: "/panel/reportes", label: "Reportes", icon: BarChart3, group: "Dueño" },
      { href: "/panel/ia", label: "Análisis inteligente", icon: Sparkles, group: "Dueño" },
      { href: "/panel/auditoria", label: "Auditoría", icon: ScrollText, group: "Dueño" },
      { href: "/panel/ajustes", label: "Ajustes", icon: Settings, group: "Dueño" }
    );
  }

  const groups = items.reduce<string[]>((acc, it) => (acc.includes(it.group) ? acc : [...acc, it.group]), []);

  return (
    <nav className="panel-nav" aria-label="Navegación del panel">
      {groups.map((g) => (
        <div key={g} className="panel-nav-group">
          <span className="panel-nav-group-label">{g}</span>
          {items.filter((i) => i.group === g).map((item) => {
            const active =
              item.href === "/panel" ? pathname === "/panel" : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className={active ? "is-active" : ""}>
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
