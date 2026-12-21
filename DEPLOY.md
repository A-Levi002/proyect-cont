# Despliegue (Pollos El Dorado)

## Importante (base de datos)
Este proyecto usa **SQLite local** (`data/polleria.db`) con `better-sqlite3`.
- **Render (recomendado para esta versión):** funciona bien como Web Service con **Disco persistente** montado en `data/`.
- **Vercel:** el build de Next.js funciona, pero **SQLite NO es persistente** en serverless (la DB se pierde/reinicia). Para Vercel usa la versión con Supabase/Postgres.

## Opción A — Render (recomendada con SQLite)
1. Sube el proyecto a GitHub.
2. En Render: New + > Blueprint (o Web Service).
3. Si usas Web Service manual:
   - Runtime: Node
   - Build Command: `npm install && npm run build`
   - Start Command: `npm run start`
   - Instance: la que prefieras
4. Agrega un **Persistent Disk**:
   - Mount Path: `/opt/render/project/src/data`
   - Size: 1 GB
5. Deploy.

> El archivo `render.yaml` ya está incluido como referencia.

## Opción B — Vercel (requiere Supabase)
Vercel no sirve para SQLite persistente. Para producción en Vercel:
1. Crea un proyecto en Supabase.
2. Ejecuta `supabase/schema.sql` en el SQL Editor.
3. Ejecuta `supabase/seed.sql`.
4. Migra la capa de datos (`src/lib/db.ts` y consultas) a Supabase (Postgres) o Prisma.
5. Configura variables de entorno (`.env.example`).

## Local / Producción
```bash
npm install
npm run build
npm run start
```

## Usuarios demo
- dueno@polleria.bo / dueno123
- admin@polleria.bo / admin123
- empleado@polleria.bo / empleado123

Cambia contraseñas antes de usar en producción.
