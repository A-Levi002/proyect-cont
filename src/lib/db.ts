import fs from "node:fs";
import path from "node:path";
import { hashPasswordSync } from "./password";
import { addDays, dayStartUTC, todayBolivia } from "./dates";
import { hasSupabase } from "./supabase";

type SqliteDb = any;

const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "polleria.db");

declare global {
  // eslint-disable-next-line no-var
  var __polleriaDb: SqliteDb | undefined;
}

function getDatabaseCtor(): any {
  // Lazy require so Vercel/Supabase mode doesn't need the native module at import time.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require("better-sqlite3");
}

function createConnection(): SqliteDb {
  const Database = getDatabaseCtor();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const conn = new Database(dbPath);
  conn.pragma("journal_mode = WAL");
  conn.pragma("foreign_keys = ON");
  return conn;
}

export function getDb(): SqliteDb {
  if (hasSupabase()) {
    // En modo Supabase no deberíamos usar SQLite. Si algún módulo legacy lo llama,
    // lanzamos error claro en lugar de romper con binario nativo.
    throw new Error("DB SQLite no disponible en modo Supabase. Usa las funciones async de la capa de datos.");
  }
  if (!global.__polleriaDb) {
    global.__polleriaDb = createConnection();
    ensureSchema(global.__polleriaDb);
    seed(global.__polleriaDb);
  }
  return global.__polleriaDb;
}
function ensureSchema(db: SqliteDb) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'empleado' CHECK (role IN ('dueno','admin','empleado')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS puestos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      portion TEXT NOT NULL,
      pieces INTEGER NOT NULL DEFAULT 1,
      serves TEXT NOT NULL DEFAULT '1 persona',
      tagline TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      promo_percent INTEGER NOT NULL DEFAULT 0,
      free_delivery INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      puesto_id INTEGER REFERENCES puestos(id) ON DELETE SET NULL,
      category TEXT NOT NULL CHECK (category IN ('pollo','gaseosa','extra')),
      name TEXT NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      size TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL,
      cost_cents INTEGER NOT NULL DEFAULT 0,
      image TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('percent','amount','freeship')),
      value INTEGER NOT NULL DEFAULT 0,
      min_cents INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'nuevo',
      channel TEXT NOT NULL DEFAULT 'web',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_type TEXT NOT NULL DEFAULT 'delivery',
      address TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT 'efectivo',
      payment_status TEXT NOT NULL DEFAULT 'pendiente',
      promo_code TEXT NOT NULL DEFAULT '',
      subtotal_cents INTEGER NOT NULL DEFAULT 0,
      promo_discount_cents INTEGER NOT NULL DEFAULT 0,
      coupon_discount_cents INTEGER NOT NULL DEFAULT 0,
      delivery_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      cash_session_id INTEGER,
      created_by INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      qty INTEGER NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      unit_cost_cents INTEGER NOT NULL DEFAULT 0,
      line_total_cents INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cash_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opening_cents INTEGER NOT NULL DEFAULT 0,
      closing_cents INTEGER,
      expected_cents INTEGER,
      difference_cents INTEGER,
      status TEXT NOT NULL DEFAULT 'abierta',
      notes TEXT NOT NULL DEFAULT '',
      opened_by INTEGER,
      closed_by INTEGER,
      opened_at TEXT NOT NULL,
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS cash_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES cash_sessions(id) ON DELETE SET NULL,
      type TEXT NOT NULL CHECK (type IN ('ingreso','egreso')),
      amount_cents INTEGER NOT NULL,
      concept TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      spent_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'unidad',
      stock REAL NOT NULL DEFAULT 0,
      min_stock REAL NOT NULL DEFAULT 0,
      cost_cents INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('entrada','salida','ajuste')),
      qty REAL NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      user_id INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity TEXT NOT NULL DEFAULT '',
      entity_id TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_events(order_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
  `);
}

function seed(db: SqliteDb) {
  seedSettings(db);

  const userCount = (db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n;
  if (userCount === 0) seedUsers(db);

  const puestoCount = (db.prepare("SELECT COUNT(*) AS n FROM puestos").get() as { n: number }).n;
  if (puestoCount === 0) seedCatalog(db);

  const orderCount = (db.prepare("SELECT COUNT(*) AS n FROM orders").get() as { n: number }).n;
  if (orderCount === 0) seedDemoOrders(db);
}

function seedSettings(db: SqliteDb) {
  const defaults: Record<string, string> = {
    business_name: "Pollos El Dorado",
    phone: "4 000 0000",
    whatsapp: "59170000000",
    address: "Av. Reducto entre calle Loa y calle Cochabamba, Cochabamba",
    city: "Cochabamba, Bolivia",
    hours: "Todos los días de 17:00 a 23:00",
    delivery_fee_cents: "0",
    delivery_note: "Atención en el local y pedidos para llevar. No realizamos delivery.",
    instagram: "@polloseldorado",
    facebook: "Pollos El Dorado",
    hero_title: "Pollo a la broaster, listo para llevar.",
    hero_subtitle:
      "Pollo a la broaster con arroz, papa y fideo. Pedí en línea y pasá a recogerlo por el local en Av. Reducto.",
    open: "1",
  };
  const insert = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(defaults)) insert.run(key, value);
  });
  tx();
}

function seedUsers(db: SqliteDb) {
  const now = new Date().toISOString();
  const users = [
    { name: "María Quispe", email: "dueno@polleria.bo", role: "dueno", password: "dueno123" },
    { name: "Carlos Mamani", email: "admin@polleria.bo", role: "admin", password: "admin123" },
    { name: "Lucía Flores", email: "empleado@polleria.bo", role: "empleado", password: "empleado123" },
  ];
  const stmt = db.prepare(
    "INSERT INTO users (name, email, password_hash, role, active, created_at) VALUES (?,?,?,?,1,?)"
  );
  const tx = db.transaction(() => {
    for (const u of users) stmt.run(u.name, u.email, hashPasswordSync(u.password), u.role, now);
  });
  tx();
}

type ProductSeed = {
  puestoSlug?: string;
  category: "pollo" | "gaseosa" | "extra";
  name: string;
  variant?: string;
  size?: string;
  description: string;
  price_cents: number;
  cost_cents: number;
  image: string;
  sort: number;
};


function seedCatalog(db: SqliteDb) {
  const puestos = [
    {
      slug: "economico",
      name: "Pollo económico",
      portion: "1 presa",
      pieces: 1,
      serves: "1 persona",
      tagline: "Una presa con arroz, papa y fideo.",
      description: "Pollo a la broaster con arroz, papa y fideo. Ideal para el antojo de la tarde.",
      image: "/img/puesto-economico.jpg",
      promo_percent: 0,
      free_delivery: 0,
      sort: 1,
    },
    {
      slug: "cuarto",
      name: "Cuarto de pollo",
      portion: "2 presas",
      pieces: 2,
      serves: "1 persona",
      tagline: "Dos presas con guarniciones completas.",
      description: "Cuarto de pollo a la broaster (dos presas) acompañado de arroz, papa y fideo.",
      image: "/img/puesto-cuarto.jpg",
      promo_percent: 0,
      free_delivery: 0,
      sort: 2,
    },
  ];

  const insertPuesto = db.prepare(
    `INSERT INTO puestos (slug, name, portion, pieces, serves, tagline, description, image, promo_percent, free_delivery, active, sort)
     VALUES (?,?,?,?,?,?,?,?,?,?,1,?)`
  );
  const puestoIds = new Map<string, number>();
  const tx = db.transaction(() => {
    for (const pItem of puestos) {
      const info = insertPuesto.run(
        pItem.slug,
        pItem.name,
        pItem.portion,
        pItem.pieces,
        pItem.serves,
        pItem.tagline,
        pItem.description,
        pItem.image,
        pItem.promo_percent,
        pItem.free_delivery,
        pItem.sort
      );
      puestoIds.set(pItem.slug, Number(info.lastInsertRowid));
    }
  });
  tx();

  const products: ProductSeed[] = [
    {
      puestoSlug: "economico",
      category: "pollo",
      name: "Pollo económico",
      variant: "1 presa",
      description: "Una presa de pollo a la broaster con arroz, papa y fideo.",
      price_cents: 1800,
      cost_cents: 1000,
      image: "/img/producto-economico.jpg",
      sort: 1,
    },
    {
      puestoSlug: "cuarto",
      category: "pollo",
      name: "Cuarto de pollo",
      variant: "2 presas",
      description: "Dos presas de pollo a la broaster con arroz, papa y fideo.",
      price_cents: 3500,
      cost_cents: 1900,
      image: "/img/producto-cuarto.jpg",
      sort: 2,
    },
    {
      category: "gaseosa",
      name: "Gaseosa mini",
      size: "190 ml",
      description: "Gaseosa personal de 190 ml, bien fría.",
      price_cents: 300,
      cost_cents: 150,
      image: "/img/producto-gaseosa-mini.jpg",
      sort: 10,
    },
    {
      category: "gaseosa",
      name: "Gaseosa",
      size: "600 ml",
      description: "Gaseosa de 600 ml para acompañar tu pollo.",
      price_cents: 800,
      cost_cents: 400,
      image: "/img/producto-gaseosa-600.png",
      sort: 11,
    },
    {
      category: "gaseosa",
      name: "Gaseosa familiar",
      size: "2 litros",
      description: "Gaseosa de 2 litros para compartir.",
      price_cents: 1400,
      cost_cents: 800,
      image: "/img/producto-gaseosa-2l.jpg",
      sort: 12,
    },
  ];

  const insertProduct = db.prepare(
    `INSERT INTO products (puesto_id, category, name, variant, size, description, price_cents, cost_cents, image, active, sort)
     VALUES (?,?,?,?,?,?,?,?,?,1,?)`
  );
  const tx2 = db.transaction(() => {
    for (const pItem of products) {
      insertProduct.run(
        pItem.puestoSlug ? puestoIds.get(pItem.puestoSlug) ?? null : null,
        pItem.category,
        pItem.name,
        pItem.variant ?? "",
        pItem.size ?? "",
        pItem.description,
        pItem.price_cents,
        pItem.cost_cents,
        pItem.image,
        pItem.sort
      );
    }
  });
  tx2();

  const now = new Date().toISOString();
  const promos = [
    {
      code: "BIENVENIDO",
      description: "10% de descuento en tu primer pedido mayor a Bs 50.",
      kind: "percent",
      value: 10,
      min_cents: 5000,
    },
  ];
  const insertPromo = db.prepare(
    "INSERT INTO promotions (code, description, kind, value, min_cents, active, created_at) VALUES (?,?,?,?,?,1,?)"
  );
  const tx3 = db.transaction(() => {
    for (const pr of promos) insertPromo.run(pr.code, pr.description, pr.kind, pr.value, pr.min_cents, now);
  });
  tx3();

  const inventory = [
    { name: "Pollo entero", unit: "unidad", stock: 42, min: 15, cost: 3200 },
    { name: "Papas", unit: "kg", stock: 35, min: 10, cost: 800 },
    { name: "Arroz", unit: "kg", stock: 25, min: 8, cost: 900 },
    { name: "Fideo", unit: "kg", stock: 10, min: 4, cost: 700 },
    { name: "Aceite vegetal", unit: "litro", stock: 12, min: 5, cost: 1400 },
    { name: "Gaseosa mini 190 ml", unit: "unidad", stock: 48, min: 24, cost: 150 },
    { name: "Gaseosa 600 ml", unit: "unidad", stock: 36, min: 24, cost: 400 },
    { name: "Gaseosa 2 litros", unit: "unidad", stock: 20, min: 12, cost: 800 },
    { name: "Platos desechables", unit: "paquete", stock: 10, min: 3, cost: 1200 },
    { name: "Bolsas", unit: "paquete", stock: 8, min: 3, cost: 800 },
    { name: "Servilletas", unit: "paquete", stock: 12, min: 4, cost: 600 },
  ];
  const insertInv = db.prepare(
    "INSERT INTO inventory_items (name, unit, stock, min_stock, cost_cents, active, created_at) VALUES (?,?,?,?,?,1,?)"
  );
  const tx4 = db.transaction(() => {
    for (const i of inventory) insertInv.run(i.name, i.unit, i.stock, i.min, i.cost, now);
  });
  tx4();
}


function seedDemoOrders(db: SqliteDb) {
  type SeedLine = { productId: number; name: string; category: string; qty: number; unit: number; cost: number };
  const products = db.prepare("SELECT * FROM products WHERE active = 1 ORDER BY sort ASC, id ASC").all() as {
    id: number; name: string; variant: string; size: string; category: string; price_cents: number; cost_cents: number;
  }[];
  if (products.length === 0) return;
  const byName = (name: string) => products.find((p) => p.name === name) ?? products[0];
  const line = (name: string, qty: number): SeedLine => {
    const p = byName(name);
    const label = [p.name, p.variant, p.size].filter(Boolean).join(" · ");
    return { productId: p.id, name: label, category: p.category, qty, unit: p.price_cents, cost: p.cost_cents };
  };

  const people = [
    { name: "Ana Rodríguez", phone: "71234567", address: "", ref: "Para llevar" },
    { name: "Luis Vargas", phone: "72345678", address: "", ref: "Para llevar" },
    { name: "Carla Méndez", phone: "73456789", address: "", ref: "Para llevar" },
    { name: "Jorge Salazar", phone: "74567890", address: "", ref: "Para llevar" },
    { name: "Sofía Herrera", phone: "75678901", address: "", ref: "Para llevar" },
    { name: "Pedro Choque", phone: "76789012", address: "", ref: "Para llevar" },
  ];

  const today = todayBolivia();
  const statuses = ["entregado", "entregado", "entregado", "entregado", "entregado", "cancelado", "listo", "preparando", "nuevo"];
  const payments = ["efectivo", "qr", "efectivo", "transferencia"] as const;
  const channels = ["web", "mostrador", "mostrador", "whatsapp"] as const;

  const insertOrder = db.prepare(
    `INSERT INTO orders (code, status, channel, customer_name, customer_phone, delivery_type, address, reference,
      payment_method, payment_status, promo_code, subtotal_cents, promo_discount_cents, coupon_discount_cents,
      delivery_cents, total_cents, notes, created_by, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  );
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, name, category, qty, unit_price_cents, unit_cost_cents, line_total_cents)
     VALUES (?,?,?,?,?,?,?,?)`
  );
  const insertEvent = db.prepare(
    "INSERT INTO order_events (order_id, status, note, user_id, created_at) VALUES (?,?,?,?,?)"
  );

  const polloEco = products.find((p) => p.name === "Pollo económico")?.name ?? products[0].name;
  const cuarto = products.find((p) => p.name === "Cuarto de pollo")?.name ?? products[0].name;
  const mini = products.find((p) => p.name === "Gaseosa mini")?.name ?? products[products.length - 1].name;
  const g600 = products.find((p) => p.name === "Gaseosa" && p.size === "600 ml")?.name ?? products[products.length - 1].name;
  const g2l = products.find((p) => p.name === "Gaseosa familiar")?.name ?? products[products.length - 1].name;

  const tx = db.transaction(() => {
    let counter = 0;
    for (let dayOffset = 8; dayOffset >= 0; dayOffset--) {
      const day = addDays(today, -dayOffset);
      const ordersToday = dayOffset === 0 ? 4 : dayOffset % 2 === 0 ? 3 : 2;
      for (let i = 0; i < ordersToday; i++) {
        counter++;
        const person = people[(counter + i) % people.length];
        const lines: SeedLine[] = [];
        if (counter % 3 === 0) {
          lines.push(line(cuarto, 1));
          lines.push(line(g600, 1));
        } else if (counter % 3 === 1) {
          lines.push(line(polloEco, 2));
          lines.push(line(mini, 2));
        } else {
          lines.push(line(cuarto, 1));
          lines.push(line(polloEco, 1));
          lines.push(line(g2l, 1));
        }
        const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0);
        const total = subtotal;
        const status = statuses[(counter + dayOffset) % statuses.length];
        const createdAt = `${day}T${String(17 + (i % 5)).padStart(2, "0")}:${String((counter * 7) % 60).padStart(2, "0")}:00.000Z`;
        const code = `PD-${today.slice(2, 4)}${today.slice(5, 7)}${String(counter).padStart(3, "0")}`;
        const payment = payments[counter % payments.length];
        const channel = channels[counter % channels.length];
        const info = insertOrder.run(
          code, status, channel, person.name, person.phone, "pickup", "", person.ref,
          payment, status === "entregado" ? "pagado" : "pendiente", "", subtotal, 0, 0, 0, total,
          "", 2, createdAt, createdAt
        );
        const orderId = Number(info.lastInsertRowid);
        for (const l of lines) insertItem.run(orderId, l.productId, l.name, l.category, l.qty, l.unit, l.cost, l.qty * l.unit);
        insertEvent.run(orderId, "nuevo", "Pedido registrado", 2, createdAt);
        if (status !== "nuevo" && status !== "cancelado") insertEvent.run(orderId, "preparando", "En preparación", 2, createdAt);
        if (status === "listo" || status === "entregado") insertEvent.run(orderId, "listo", "Listo para recoger", 2, createdAt);
        if (status === "entregado") insertEvent.run(orderId, "entregado", "Entregado al cliente", 2, createdAt);
        if (status === "cancelado") insertEvent.run(orderId, "cancelado", "Cancelado por el cliente", 2, createdAt);
      }
    }
  });
  tx();
}
