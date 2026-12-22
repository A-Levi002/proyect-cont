# Informe del proyecto — Pollos El Dorado

## 1. Resumen
Aplicación web para **Pollos El Dorado** con:
- **Sitio público** para clientes (menú, carrito, pedido y seguimiento).
- **Panel interno** por roles (empleado/admin/dueño) para operación y gestión.

El proyecto está preparado para:
- **Local:** Next.js + SQLite.
- **Online/Vercel:** Next.js + Supabase (modo dual automático según variables de entorno).

---

## 2. Datos del negocio (configurados)
- **Nombre:** POLLOS EL DORADO
- **Dirección:** Av. Reducto entre calle Loa y calle Cochabamba (Cochabamba)
- **Horario:** 17:00 a 23:00, todos los días
- **Atención:** En local y pedidos para llevar
- **Delivery:** No (sin delivery)
- **WhatsApp/Teléfono:** configurado en ajustes (valor por defecto en settings)

## 3. Menú / precios (base)
- Pollo económico (1 presa) — **Bs 18**
- Cuarto de pollo (2 presas) — **Bs 35**
- Gaseosa mini 190 ml — **Bs 3**
- Gaseosa 600 ml — **Bs 8**
- Gaseosa 2 litros — **Bs 14**

> Los productos/precios se gestionan desde el panel (según permisos) y se guardan en BD.

---

## 4. Tecnologías
- **Next.js 15** (App Router)
- **React 19** + **TypeScript**
- **CSS** propio (`src/app/globals.css`, `src/app/site.css`, `src/app/panel.css`)
- **SQLite** local con `better-sqlite3` (`data/polleria.db`)
- **Supabase** (`@supabase/supabase-js`) para modo online
- **Zod** (validaciones/utilidades según implementación)

---

## 5. Estructura principal
- `src/app/(site)/` — sitio público (inicio, checkout, seguimiento)
- `src/app/(panel)/panel/` — panel interno
- `src/app/(auth)/panel/ingresar/` — login del panel
- `src/app/actions/` — server actions (pedidos, inventario, usuarios, caja, promos, etc.)
- `src/app/api/` — endpoints (ej. exporte de reportes)
- `src/components/` — componentes UI (site/panel/icons/charts)
- `src/lib/` — lógica de negocio/datos (auth, orders, analytics, db, supabase, constants)
- `src/middleware.ts` — control de acceso/rutas panel
- `supabase/schema.sql` — esquema SQL para Supabase
- `supabase/seed.sql` — seed SQL
- `scripts/migrate-to-supabase.mjs` — migración de datos locales (SQLite) a Supabase
- `public/img/` — logo e imágenes

---

## 6. Modo de datos (dual)

### Local (SQLite)
- Se usa cuando **no** hay configuración completa de Supabase.
- Base local: `data/polleria.db`.
- Útil para desarrollo y pruebas locales.

### Online (Supabase)
- Se usa cuando existen:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
- El código detecta Supabase con `hasSupabase()` y usa cliente Supabase.
- En Vercel se debe usar este modo.

### Nota importante
- **Local y Supabase no se sincronizan automáticamente**.
- Si se cambian datos en local, hay que migrarlos/cargarlos a Supabase para verlos online.

---

## 7. Roles y permisos (panel)

### Empleado
- Puede ver pedidos y confirmar estados/cobros.
- No debe registrar pedidos nuevos desde panel (el pedido lo hace el cliente por la web).

### Admin
- Gestión/revisión operativa y de negocio según módulos habilitados.
- No reemplaza el flujo operativo del empleado para confirmación.

### Dueño
- Acceso a control del negocio: inventario, personal, finanzas, reportes, análisis inteligente, auditoría, ajustes.
- Sin funciones operativas de empleado.

> El control de acceso se aplica en páginas/acciones (y middleware) según rol.

---

## 8. Módulos y funcionalidades

### Sitio público
- Inicio (hero, productos, secciones informativas)
- Carrito de compras
- Checkout / registro de pedido
- Seguimiento de pedido por código
- Visual responsive para celular

### Panel
- **Dashboard:** resumen de actividad/indicadores
- **Pedidos:** listado, filtros, detalle, cambio de estado, cancelación
- **Inventario:** insumos, stock, mínimos, activar/desactivar, movimientos
- **Menú/Productos:** creación y edición de productos/puestos
- **Promos:** creación/edición/activación de promociones
- **Usuarios/Empleados:** crear usuarios, activar/desactivar, resetear contraseña
- **Caja:** abrir/cerrar caja y movimientos (según permisos)
- **Finanzas:** gastos e indicadores
- **Reportes:** métricas y exportación CSV
- **Auditoría:** registro de acciones
- **Ajustes:** configuración del negocio

### "Análisis inteligente"
- Sección de análisis dentro del panel (nombrada como análisis inteligente, sin API externa).

---

## 9. Base de datos (tablas principales)
Según esquema/uso del proyecto:
- `users`
- `sessions`
- `puestos`
- `products`
- `orders`
- `order_items`
- `order_events`
- `expenses`
- `cash_sessions`
- `cash_movements`
- `inventory_items`
- `inventory_movements`
- `promotions`
- `audit_log`
- `settings`

Archivos de referencia:
- `supabase/schema.sql`
- `supabase/seed.sql`

---

## 10. Variables de entorno
Crear `.env` (local) o configurar en Vercel:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Notas:
- Para modo online en Vercel, las claves de Supabase deben estar configuradas en el proyecto.
- No subir `.env` al repositorio.

---

## 11. Instalación y ejecución local

### Requisitos
- Node.js 24.x (recomendado por el proyecto)
- npm

### Comandos
```bash
npm install
npm run dev
```

Build de producción local:
```bash
npm run build
npm run start
```

Otros scripts:
```bash
npm run lint
npm run typecheck
npm run db:reset
npm run backup
```

---

## 12. Despliegue (GitHub + Vercel)

### GitHub
- Repositorio: `A-Levi002/proyect-cont` (rama `main`)

### Vercel
1. Importar el repo en Vercel.
2. Configurar variables de entorno de Supabase.
3. Deploy/Redeploy.

Recomendaciones:
- Usar Node 24.x (ya configurado en proyecto).
- Después de cambios en código, hacer redeploy para verlos en producción.

---

## 13. Migración de datos local -> Supabase
Script disponible:
- `scripts/migrate-to-supabase.mjs`

Qué hace:
- Lee `data/polleria.db` (SQLite local)
- Limpia tablas destino en Supabase
- Inserta datos (usuarios, productos, pedidos, inventario, gastos, etc.)

Uso (con `.env` configurado):
```bash
node scripts/migrate-to-supabase.mjs
```

---

## 14. Estado actual (importante)
- El proyecto ya tiene modo dual funcionando en código para módulos clave.
- Se corrigieron errores de acciones en Vercel/Supabase (causa típica: uso de SQLite directo en modo Supabase).
- Se cargaron datos en Supabase y se ajustaron gastos/inventario para coherencia.
- Los pedidos pueden incluir datos demo de operación del sistema.

### Sobre Excel/PDF
- El Excel/PDF contable del negocio **no es 1:1** con el modelo POS de la app.
- Se alinearon datos clave (productos, precios, gastos e inventario base), pero la contabilidad detallada del Excel (Kardex, Libro Diario/Mayor, Estados) no se modela como asientos contables dentro de la app.

---

## 15. Recomendaciones para entrega/defensa
- Mostrar el flujo completo: sitio público -> pedido -> seguimiento -> panel.
- Mostrar roles (empleado/admin/dueño) y diferencias de permisos.
- Mostrar inventario, gastos, reportes y exportación.
- Explicar claramente el modo dual (local SQLite / online Supabase).
- Tener un backup de `.env` y de la base local (`data/polleria.db`).

---

## 16. Archivos útiles
- `README.md` (si aplica)
- `DEPLOY.md`
- `supabase/schema.sql`
- `supabase/seed.sql`
- `scripts/migrate-to-supabase.mjs`
- `INFORME_PROYECTO.md` (este informe)
