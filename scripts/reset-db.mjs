#!/usr/bin/env node
/**
 * Borra la base SQLite y deja que la app la vuelva a crear y sembrar en el
 * próximo arranque (usuarios demo, catálogo, promos, inventario y pedidos).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const dbPath = process.env.DATABASE_PATH || path.join(ROOT, "data", "polleria.db");
const dir = path.dirname(dbPath);

if (!fs.existsSync(dbPath)) {
  console.log(`No hay base de datos en ${dbPath}. Nada que borrar.`);
  process.exit(0);
}

for (const suffix of ["", "-wal", "-shm", "-journal"]) {
  const file = dbPath + suffix;
  if (fs.existsSync(file)) {
    fs.rmSync(file, { force: true });
    console.log(`Eliminado: ${file}`);
  }
}

if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
  fs.rmdirSync(dir);
  console.log(`Eliminado directorio vacío: ${dir}`);
}

console.log("Listo. Reiniciá la app (npm run dev o npm run start) para recrear y sembrar la base.");
