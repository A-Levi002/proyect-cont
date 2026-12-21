-- ============================================================
-- Seed / datos iniciales para Supabase (Postgres)
-- Ejecutar DESPUÉS de supabase/schema.sql
-- ============================================================
-- Datos alineados al documento del proyecto (Pollos El Dorado).
--
-- Usuarios demo (contraseña / rol):
--   dueno@polleria.bo    / dueno123    / dueno
--   admin@polleria.bo    / admin123    / admin
--   empleado@polleria.bo / empleado123 / empleado
--
-- IMPORTANTE: los password_hash fueron generados con el formato scrypt de la app
-- (salt$hash, hex). Si cambiás el algoritmo en src/lib/password.ts, regenerá estos hashes.
-- ============================================================

begin;

-- ---------- Settings ----------
insert into public.settings (key, value) values
  ('business_name', 'Pollos El Dorado'),
  ('phone', '4 000 0000'),
  ('whatsapp', '59170000000'),
  ('address', 'Av. Reducto entre calle Loa y calle Cochabamba, Cochabamba'),
  ('city', 'Cochabamba, Bolivia'),
  ('hours', 'Todos los días de 17:00 a 23:00'),
  ('delivery_fee_cents', '0'),
  ('delivery_note', 'Atención en el local y pedidos para llevar. No realizamos delivery.'),
  ('instagram', '@polloseldorado'),
  ('facebook', 'Pollos El Dorado'),
  ('hero_title', 'Pollo a la broaster, listo para llevar.'),
  ('hero_subtitle', 'Pollo a la broaster con arroz, papa y fideo. Pedí en línea y pasá a recogerlo por el local en Av. Reducto.'),
  ('open', '1')
on conflict (key) do update set value = excluded.value;

-- ---------- Usuarios demo ----------
insert into public.users (name, email, password_hash, role, active, created_at) values
  ('María Quispe', 'dueno@polleria.bo',    '5da8f04a10ce1a9804cdfc4c7d7b149a$f33fe0026fc2b6da07851f2d18da7d8bd7a7bd9976330c794410cb0238c247527364ab1f2e87dc4773ca70aa30db18e1fd6fd610e449042e24970ee2685b7a6e', 'dueno',    true, now()),
  ('Carlos Mamani','admin@polleria.bo',    'e7de130dd368f96b2c24840b83c8e6d0$518385f7d77646b44269dd96a61611cbbfadde34cab4f3fc953959f4ea83aaf12e9fc2739289df8850cabde60d564fdf4d08714a6221f28d6275f8877ee16deb', 'admin',    true, now()),
  ('Lucía Flores', 'empleado@polleria.bo', '6af80157e2bd6f1d24a36e8769c32e51$fafc43f1512616f716eb58a1c65d3a0a7b711c1c8155fa0f6395ed260cbb9c9d0b2150d5382d00a6060649846b1923e84b3153edf7f13fdae3800bc3cedd66ca', 'empleado', true, now())
on conflict (email) do update set
  name = excluded.name,
  password_hash = excluded.password_hash,
  role = excluded.role,
  active = excluded.active;

-- ---------- Puestos / opciones ----------
insert into public.puestos (slug, name, portion, pieces, serves, tagline, description, image, promo_percent, free_delivery, active, sort) values
  ('economico', 'Pollo económico', '1 presa', 1, '1 persona', 'Una presa con arroz, papa y fideo.', 'Pollo a la broaster con arroz, papa y fideo. Ideal para el antojo de la tarde.', '/img/puesto-economico.jpg', 0, false, true, 1),
  ('cuarto',    'Cuarto de pollo', '2 presas', 2, '1 persona', 'Dos presas con guarniciones completas.', 'Cuarto de pollo a la broaster (dos presas) acompañado de arroz, papa y fideo.', '/img/puesto-cuarto.jpg', 0, false, true, 2)
on conflict (slug) do update set
  name = excluded.name, portion = excluded.portion, pieces = excluded.pieces, serves = excluded.serves,
  tagline = excluded.tagline, description = excluded.description, image = excluded.image,
  promo_percent = excluded.promo_percent, free_delivery = excluded.free_delivery, active = excluded.active, sort = excluded.sort;

-- ---------- Productos ----------
insert into public.products (puesto_id, category, name, variant, size, description, price_cents, cost_cents, image, active, sort)
select p.id, v.category, v.name, v.variant, v.size, v.description, v.price_cents, v.cost_cents, v.image, true, v.sort
from (
  values
    ('economico', 'pollo',   'Pollo económico', '1 presa',  '',        'Una presa de pollo a la broaster con arroz, papa y fideo.', 1800, 1000, '/img/producto-economico.jpg', 1),
    ('cuarto',    'pollo',   'Cuarto de pollo', '2 presas', '',        'Dos presas de pollo a la broaster con arroz, papa y fideo.', 3500, 1900, '/img/producto-cuarto.jpg',    2),
    (null,        'gaseosa', 'Gaseosa mini',    '',         '190 ml',  'Gaseosa personal de 190 ml, bien fría.',                    300,  150, '/img/producto-gaseosa-mini.jpg', 10),
    (null,        'gaseosa', 'Gaseosa',         '',         '600 ml',  'Gaseosa de 600 ml para acompañar tu pollo.',               800,  400, '/img/producto-gaseosa-600.png',  11),
    (null,        'gaseosa', 'Gaseosa familiar','',         '2 litros','Gaseosa de 2 litros para compartir.',                       1400, 800, '/img/producto-gaseosa-2l.jpg',   12)
) as v(puesto_slug, category, name, variant, size, description, price_cents, cost_cents, image, sort)
left join public.puestos p on p.slug = v.puesto_slug
where not exists (select 1 from public.products);

-- ---------- Promociones ----------
insert into public.promotions (code, description, kind, value, min_cents, active, created_at) values
  ('BIENVENIDO', '10% de descuento en tu primer pedido mayor a Bs 50.', 'percent', 10, 5000, true, now())
on conflict (code) do update set
  description = excluded.description, kind = excluded.kind, value = excluded.value, min_cents = excluded.min_cents, active = excluded.active;

-- ---------- Inventario ----------
insert into public.inventory_items (name, unit, stock, min_stock, cost_cents, active, created_at)
select v.name, v.unit, v.stock, v.min_stock, v.cost_cents, true, now()
from (
  values
    ('Pollo entero',          'unidad',  42, 15, 3200),
    ('Papas',                 'kg',      35, 10,  800),
    ('Arroz',                 'kg',      25,  8,  900),
    ('Fideo',                 'kg',      10,  4,  700),
    ('Aceite vegetal',        'litro',   12,  5, 1400),
    ('Gaseosa mini 190 ml',   'unidad',  48, 24,  150),
    ('Gaseosa 600 ml',        'unidad',  36, 24,  400),
    ('Gaseosa 2 litros',      'unidad',  20, 12,  800),
    ('Platos desechables',    'paquete', 10,  3, 1200),
    ('Bolsas',                'paquete',  8,  3,  800),
    ('Servilletas',           'paquete', 12,  4,  600)
) as v(name, unit, stock, min_stock, cost_cents)
where not exists (select 1 from public.inventory_items);

commit;
