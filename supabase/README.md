# Supabase (base de datos)

Archivos para crear la base de datos del proyecto en Supabase/Postgres.

## Archivos

- `schema.sql`: crea tablas, índices, trigger de `updated_at` y notas de RLS.
- `seed.sql`: carga datos iniciales (settings, usuarios demo, puestos, productos, promociones e inventario).

## Cómo usar

1. Creá un proyecto en [Supabase](https://supabase.com).
2. Abrí **SQL Editor**.
3. Ejecutá primero `schema.sql`.
4. Ejecutá luego `seed.sql` (opcional, recomendado para demo).

## Usuarios demo (seed)

- `dueno@polleria.bo` / `dueno123`
- `admin@polleria.bo` / `admin123`
- `empleado@polleria.bo` / `empleado123`

## Nota importante

La app actual del repo usa **SQLite** (`better-sqlite3`, ver `src/lib/db.ts`).
Estos SQL sirven para crear la base equivalente en Supabase/Postgres. Si querés
conectar la app a Supabase, hay que adaptar la capa de acceso a datos.
