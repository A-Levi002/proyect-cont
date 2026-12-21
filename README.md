# Pollería El Buen Sabor

Aplicación completa en **Next.js 15 (App Router + TypeScript)** para una pollería de un solo local:

- **Sitio público** (`/`): menú por puestos (1/8, 1/4, 1/2, 3/4, entero), bebidas, hervidos y extras; carrito persistente, checkout como invitado (delivery o retiro), cupones, seguimiento de pedidos por código (`/track`) y pedidos por WhatsApp.
- **Panel interno** (`/panel`): operación de pedidos, caja, menú, promociones, inventario, empleados y — solo para el dueño — finanzas, reportes, análisis IA, auditoría y ajustes. Los permisos se aplican en el servidor (páginas, acciones y API).
- **SQLite local** (`better-sqlite3`) con creación de esquema y datos demo automáticos al primer arranque.
- **Precios editables en Bs** (guardados en centavos), **iconos SVG inline** (sin emojis) e imágenes SVG generadas localmente.

## Puesta en marcha

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abrir http://localhost:3000. En el primer arranque se crea `data/polleria.db` y se siembran usuarios, catálogo, promociones, inventario, ajustes, pedidos y gastos de ejemplo.

Producción:

```bash
npm run build
npm run start
```

## Cuentas demo

| Rol | Correo | Contraseña | Acceso |
| --- | --- | --- | --- |
| Dueño | `dueno@polleria.bo` | `dueno123` | Todo el panel + Finanzas, Reportes, IA, Auditoría y Ajustes |
| Administrador | `admin@polleria.bo` | `admin123` | Inicio, Pedidos, Caja, Menú, Promociones, Inventario, Empleados (solo gestiona empleados) |
| Empleado | `empleado@polleria.bo` | `empleado123` | Inicio, Pedidos y Caja |

En `/panel/ingresar` hay botones de acceso rápido para probar cada rol. Cambiá las contraseñas en producción (Ajustes → Cambiar mi contraseña o Empleados → Restablecer contraseña).

## Roles y permisos

- **Empleado**: crea y gestiona pedidos (estado, pago, impresión), abre/cierra caja y registra movimientos. No edita precios ni ve información financiera.
- **Administrador**: además gestiona menú/puestos/precios de venta, promociones, inventario y empleados (únicamente empleados; no puede ver costos ni tocar contraseñas de admin/dueño). Las acciones preservan los costos existentes.
- **Dueño**: acceso total. Único que ve y edita costos, finanzas, reportes, exportaciones CSV, análisis IA, auditoría y ajustes del negocio.
- Los guardas están en `src/lib/auth.ts`: `requirePageUser` (redirige), `requireActionUser` (lanza error) y la ruta `/api/panel/reportes/export` valida sesión y rol dueño.

## Funcionalidades

### Sitio público
- Catálogo por categorías con puestos de pollo y variantes de presas (pierna, pecho, ala, mixto).
- Carrito en `localStorage` (`polleria_cart_v1`) con snapshots de producto; los precios siempre se recalculan en el servidor al crear el pedido.
- Checkout como invitado: nombre, teléfono, delivery/retiro, dirección, método de pago, cupón y notas.
- Códigos de pedido `PB-XXXXX`; seguimiento público en `/track` por código.
- Cupones demo: `BIENVENIDO` (10%, mínimo Bs 50), `POLLO10` (Bs 10, mínimo Bs 100), `ENVIOGRATIS` (envío gratis, mínimo Bs 80).
- Pedido por WhatsApp con resumen armado en el cliente.

### Panel
- **Inicio**: KPIs operativos, pedidos activos y accesos rápidos según rol.
- **Pedidos**: filtros, búsqueda, cambio de estado y pago, detalle imprimible y alta de pedidos de mostrador/WhatsApp.
- **Caja**: apertura/cierre, movimientos de ingreso/egreso y resumen del turno.
- **Menú**: puestos y productos, precios de venta en Bs, disponibilidad, costos (solo dueño).
- **Promociones**: cupones por porcentaje, monto fijo o envío gratis, con compra mínima.
- **Inventario**: insumos, stock mínimo, alertas y movimientos (entrada/salida/ajuste).
- **Empleados**: alta de usuarios, activación/desactivación, restablecimiento de contraseña y sesiones.
- **Finanzas**: ingresos, costo de mercadería, ganancia bruta/neta, gastos operativos y serie diaria.
- **Reportes**: resumen ejecutivo imprimible y exportación CSV (`ventas`, `gastos`, `productos`) por rango de fechas.
- **Análisis IA**: diagnóstico local (sin servicios externos) con hallazgos y recomendaciones.
- **Auditoría**: registro de acciones del panel con búsqueda, filtro por acción/fecha y paginación.
- **Ajustes**: datos del negocio, textos del hero, costo de envío, local abierto/cerrado y contraseña propia.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Servidor de producción |
| `npm run typecheck` | Verificación de tipos (`tsc --noEmit`) |
| `npm run gen:images` | Regenera las 26 imágenes SVG de `public/img/` |
| `npm run backup` | Respaldo comprimido de la base en `backups/` (conserva 30) |
| `npm run db:reset` | Borra la base para que se vuelva a sembrar al arrancar |

## Variables de entorno

Copiar `.env.example` a `.env` y ajustar si hace falta:

| Variable | Uso |
| --- | --- |
| `DATABASE_PATH` | Ruta del archivo SQLite (por defecto `./data/polleria.db`) |
| `COOKIE_SECURE` | `true` para marcar la cookie de sesión como `Secure` en producción con HTTPS |
| `PORT` | Puerto del servidor de producción |

## Estructura

```text
src/
  app/
    (site)/            # Home, checkout y seguimiento
    (auth)/            # Login del panel
    (panel)/panel/     # Panel interno con layout y navegación por rol
    actions/           # Server Actions (auth, público, pedidos, menú, etc.)
    api/panel/reportes/export/  # Exportación CSV solo para dueño
    globals.css, site.css, panel.css
  components/
    icons.tsx          # Librería de iconos SVG inline
    site/              # Carrito, header, menú, checkout, seguimiento
    panel/             # Navegación, flash, gráficos, badges, formularios
  lib/                 # DB, auth, pedidos, analytics, IA, moneda, fechas
scripts/               # Generador de SVG, respaldo y reset de base
public/img/            # Logo, favicon, hero, puestos y productos en SVG
```

## Notas técnicas

- **Moneda**: todos los montos se guardan como enteros en centavos de boliviano; se formatean con `formatBs`.
- **Sesiones**: token aleatorio guardado como hash SHA-256 en SQLite; cookie `polleria_session` httpOnly, SameSite Lax, 7 días.
- **Contraseñas**: `scrypt` con formato `<salt>$<hash>` (`src/lib/password.ts`).
- **Fechas**: cálculos y formateo en zona horaria de Bolivia (`America/La_Paz`).
- **Diseño**: paleta `--primary #e85d31`, `--secondary #d4a853`, `--light #f5f0e8`, `--dark #2d2d2d`; tipografías Quicksand (títulos) y Source Sans 3 (texto).
- **Respaldo**: `npm run backup` usa la API de backup de SQLite (o `sqlite3` si está instalado) y comprime el resultado.
