import { getSupabase } from "./supabase";
import { hashPasswordSync } from "./password";

let seeded = false;

export async function ensureSupabaseSeed() {
  if (seeded) return;
  const sb = getSupabase();
  const { data: users, error } = await sb.from("users").select("id").limit(1);
  if (error) return; // don't block app
  if (users && users.length > 0) { seeded = true; return; }

  const now = new Date().toISOString();
  // settings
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
    hero_subtitle: "Pollo a la broaster con arroz, papa y fideo. Pedí en línea y pasá a recogerlo por el local en Av. Reducto.",
    open: "1",
  };
  await sb.from("settings").upsert(Object.entries(defaults).map(([key,value])=>({key,value})));

  // users
  const usersSeed = [
    { name: "María Quispe", email: "dueno@polleria.bo", role: "dueno", password: "dueno123" },
    { name: "Carlos Mamani", email: "admin@polleria.bo", role: "admin", password: "admin123" },
    { name: "Lucía Flores", email: "empleado@polleria.bo", role: "empleado", password: "empleado123" },
  ];
  await sb.from("users").insert(usersSeed.map(u => ({ name:u.name, email:u.email, password_hash: hashPasswordSync(u.password), role:u.role, active:1, created_at: now })));

  // puestos
  const { data: puestos } = await sb.from("puestos").insert([
    { slug:"economico", name:"Pollo económico", portion:"1 presa", pieces:1, serves:"1 persona", tagline:"Una presa con arroz, papa y fideo.", description:"Pollo a la broaster con arroz, papa y fideo. Ideal para el antojo de la tarde.", image:"/img/puesto-economico.jpg", promo_percent:0, free_delivery:0, active:1, sort:1 },
    { slug:"cuarto", name:"Cuarto de pollo", portion:"2 presas", pieces:2, serves:"1 persona", tagline:"Dos presas con guarniciones completas.", description:"Cuarto de pollo a la broaster (dos presas) acompañado de arroz, papa y fideo.", image:"/img/puesto-cuarto.jpg", promo_percent:0, free_delivery:0, active:1, sort:2 },
  ]).select("id,slug");
  const idBySlug: Record<string, number> = {};
  for (const p of (puestos||[]) as any[]) idBySlug[p.slug]=p.id;

  // products
  await sb.from("products").insert([
    { puesto_id:idBySlug["economico"] ?? null, category:"pollo", name:"Pollo económico", variant:"1 presa", size:"", description:"Pollo a la broaster acompañado de arroz, papa y fideo.", price_cents:1800, cost_cents:950, image:"/img/producto-economico.jpg", active:1, sort:1 },
    { puesto_id:idBySlug["cuarto"] ?? null, category:"pollo", name:"Cuarto de pollo", variant:"2 presas", size:"", description:"Cuarto de pollo a la broaster acompañado de arroz, papa y fideo.", price_cents:3500, cost_cents:1800, image:"/img/producto-cuarto.jpg", active:1, sort:2 },
    { puesto_id:null, category:"gaseosa", name:"Gaseosa mini", variant:"", size:"190 ml", description:"Gaseosa personal de 190 ml.", price_cents:300, cost_cents:200, image:"/img/producto-gaseosa-mini.jpg", active:1, sort:10 },
    { puesto_id:null, category:"gaseosa", name:"Gaseosa popular", variant:"", size:"600 ml", description:"Gaseosa popular de 600 ml, ideal para acompañar.", price_cents:800, cost_cents:500, image:"/img/producto-gaseosa-600.png", active:1, sort:11 },
    { puesto_id:null, category:"gaseosa", name:"Gaseosa de 2 litros", variant:"", size:"2 litros", description:"Gaseosa de 2 litros para compartir.", price_cents:1400, cost_cents:900, image:"/img/producto-gaseosa-2l.jpg", active:1, sort:12 },
  ]);

  // sample inventory
  await sb.from("inventory_items").insert([
    { name:"Pollo", unit:"kg", stock:20, min_stock:5, cost_cents:0, active:1, created_at: now },
    { name:"Papas", unit:"kg", stock:15, min_stock:4, cost_cents:0, active:1, created_at: now },
    { name:"Arroz", unit:"kg", stock:10, min_stock:3, cost_cents:0, active:1, created_at: now },
    { name:"Gaseosas 2L", unit:"unidad", stock:12, min_stock:4, cost_cents:0, active:1, created_at: now },
  ]);

  seeded = true;
}
