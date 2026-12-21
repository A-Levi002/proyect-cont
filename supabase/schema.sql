-- ============================================================
-- Pollería El Buen Sabor · Esquema de base de datos para Supabase (Postgres)
-- ============================================================
-- Este esquema mapea el esquema actual de la app (SQLite en src/lib/db.ts)
-- a Postgres/Supabase.
--
-- Cómo usarlo:
-- 1. Creá un proyecto en Supabase.
-- 2. En el SQL Editor de Supabase, pegá y ejecutá este archivo completo.
-- 3. (Opcional) Ejecutá supabase/seed.sql para cargar datos de demo.
--
-- Notas:
-- - La app actual usa SQLite (better-sqlite3). Para que la app use Supabase
--   hay que adaptar la capa de datos (src/lib/db.ts / consultas) a un cliente
--   Postgres/Supabase. Este archivo solo crea la base de datos.
-- - Las contraseñas del seed deben ser hashes compatibles con la app
--   (scrypt en formato salt:hash). El seed.sql incluye placeholders; generá
--   hashes reales desde la app o reemplazalos.
-- - Se usan IDs bigint identity para mantener compatibilidad con el modelo actual.
-- - Los montos se guardan en centavos (integer) igual que en la app.
-- ============================================================

begin;

-- Extensión útil para gen_random_uuid() (opcional, no requerida por este esquema)
create extension if not exists pgcrypto;

-- ---------- Usuarios ----------
create table if not exists public.users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'empleado' check (role in ('dueno', 'admin', 'empleado')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Sesiones ----------
create table if not exists public.sessions (
  token text primary key,
  user_id bigint not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists idx_sessions_user on public.sessions(user_id);
create index if not exists idx_sessions_expires on public.sessions(expires_at);

-- ---------- Puestos / porciones ----------
create table if not exists public.puestos (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  portion text not null,
  pieces integer not null default 1,
  serves text not null default '1 persona',
  tagline text not null default '',
  description text not null default '',
  image text not null default '',
  promo_percent integer not null default 0,
  free_delivery boolean not null default false,
  active boolean not null default true,
  sort integer not null default 0
);

-- ---------- Productos ----------
create table if not exists public.products (
  id bigint generated always as identity primary key,
  puesto_id bigint references public.puestos(id) on delete set null,
  category text not null check (category in ('pollo', 'gaseosa', 'extra')),
  name text not null,
  variant text not null default '',
  size text not null default '',
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  cost_cents integer not null default 0 check (cost_cents >= 0),
  image text not null default '',
  active boolean not null default true,
  sort integer not null default 0
);

create index if not exists idx_products_category on public.products(category);
create index if not exists idx_products_puesto on public.products(puesto_id);

-- ---------- Promociones ----------
create table if not exists public.promotions (
  id bigint generated always as identity primary key,
  code text not null unique,
  description text not null,
  kind text not null check (kind in ('percent', 'amount', 'freeship')),
  value integer not null default 0,
  min_cents integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Pedidos ----------
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  code text not null unique,
  status text not null default 'nuevo',
  channel text not null default 'web',
  customer_name text not null,
  customer_phone text not null,
  delivery_type text not null default 'delivery',
  address text not null default '',
  reference text not null default '',
  payment_method text not null default 'efectivo',
  payment_status text not null default 'pendiente',
  promo_code text not null default '',
  subtotal_cents integer not null default 0,
  promo_discount_cents integer not null default 0,
  coupon_discount_cents integer not null default 0,
  delivery_cents integer not null default 0,
  total_cents integer not null default 0,
  notes text not null default '',
  cash_session_id bigint,
  created_by bigint references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_created on public.orders(created_at);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_code on public.orders(code);

-- ---------- Items de pedido ----------
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  name text not null,
  category text not null,
  qty integer not null check (qty > 0),
  unit_price_cents integer not null default 0,
  unit_cost_cents integer not null default 0,
  line_total_cents integer not null default 0
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- ---------- Eventos de pedido ----------
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  user_id bigint references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_events_order on public.order_events(order_id);

-- ---------- Caja ----------
create table if not exists public.cash_sessions (
  id bigint generated always as identity primary key,
  opening_cents integer not null default 0,
  closing_cents integer,
  expected_cents integer,
  difference_cents integer,
  status text not null default 'abierta' check (status in ('abierta', 'cerrada')),
  notes text not null default '',
  opened_by bigint references public.users(id) on delete set null,
  closed_by bigint references public.users(id) on delete set null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.cash_movements (
  id bigint generated always as identity primary key,
  session_id bigint references public.cash_sessions(id) on delete set null,
  type text not null check (type in ('ingreso', 'egreso')),
  amount_cents integer not null check (amount_cents >= 0),
  concept text not null default '',
  user_id bigint references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_cash_movements_session on public.cash_movements(session_id);

-- ---------- Gastos ----------
create table if not exists public.expenses (
  id bigint generated always as identity primary key,
  category text not null,
  amount_cents integer not null check (amount_cents >= 0),
  description text not null default '',
  user_id bigint references public.users(id) on delete set null,
  spent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_spent_at on public.expenses(spent_at);

-- ---------- Inventario ----------
create table if not exists public.inventory_items (
  id bigint generated always as identity primary key,
  name text not null,
  unit text not null default 'unidad',
  stock numeric(12,2) not null default 0,
  min_stock numeric(12,2) not null default 0,
  cost_cents integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.inventory_items(id) on delete cascade,
  type text not null check (type in ('entrada', 'salida', 'ajuste')),
  qty numeric(12,2) not null,
  note text not null default '',
  user_id bigint references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_inventory_movements_item on public.inventory_movements(item_id);

-- ---------- Configuración ----------
create table if not exists public.settings (
  key text primary key,
  value text not null
);

-- ---------- Auditoría ----------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  user_id bigint references public.users(id) on delete set null,
  action text not null,
  entity text not null default '',
  entity_id text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_created on public.audit_log(created_at);

-- ---------- FK diferida de orders.cash_session_id ----------
-- (Se agrega después porque cash_sessions se crea arriba; la referencia es opcional)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'orders_cash_session_id_fkey'
  ) then
    alter table public.orders
      add constraint orders_cash_session_id_fkey
      foreign key (cash_session_id) references public.cash_sessions(id) on delete set null;
  end if;
end $$;

-- ---------- Trigger updated_at para orders ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
-- La app actual maneja auth/sesiones en el servidor (cookies + tabla sessions).
-- Si vas a usar Supabase solo como base de datos (conexión directa desde el
-- servidor), podés dejar RLS desactivado o usar la service role key SOLO en el
-- servidor.
--
-- Si vas a exponer tablas al cliente con Supabase Auth, activá RLS y definí
-- políticas. Ejemplo base (ajustar a tu modelo de auth):
--
-- alter table public.users enable row level security;
-- alter table public.sessions enable row level security;
-- alter table public.puestos enable row level security;
-- alter table public.products enable row level security;
-- alter table public.promotions enable row level security;
-- alter table public.orders enable row level security;
-- alter table public.order_items enable row level security;
-- alter table public.order_events enable row level security;
-- alter table public.cash_sessions enable row level security;
-- alter table public.cash_movements enable row level security;
-- alter table public.expenses enable row level security;
-- alter table public.inventory_items enable row level security;
-- alter table public.inventory_movements enable row level security;
-- alter table public.settings enable row level security;
-- alter table public.audit_log enable row level security;
--
-- Ejemplo: lectura pública de catálogo
-- create policy "public read puestos" on public.puestos for select using (active = true);
-- create policy "public read products" on public.products for select using (active = true);
-- create policy "public read promos" on public.promotions for select using (active = true);
-- create policy "public read settings" on public.settings for select using (true);

commit;
