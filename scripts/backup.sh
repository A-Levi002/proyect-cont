#!/usr/bin/env bash
# Respaldo en caliente de la base SQLite (usa la API de backup si sqlite3 está
# disponible; si no, copia el archivo junto con el WAL de forma segura).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_PATH="${DATABASE_PATH:-$ROOT/data/polleria.db}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BACKUP_DIR/polleria-$STAMP.db"

if [ ! -f "$DB_PATH" ]; then
  echo "No existe la base de datos en $DB_PATH" >&2
  echo "Iniciá la app una vez para que se cree y siembre automáticamente." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_PATH" ".backup '$OUT'"
else
  node -e '
    const Database = require("better-sqlite3");
    const src = new Database(process.argv[1], { readonly: true });
    src.backup(process.argv[2]).then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
  ' "$DB_PATH" "$OUT"
fi

gzip -f "$OUT"
echo "Respaldo creado: $OUT.gz"

# Conservar los últimos 30 respaldos
ls -1t "$BACKUP_DIR"/polleria-*.db.gz 2>/dev/null | tail -n +31 | xargs -r rm -f
