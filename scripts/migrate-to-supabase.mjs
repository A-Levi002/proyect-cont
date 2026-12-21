import Database from 'better-sqlite3';
import fs from 'fs';

const env = fs.readFileSync('.env','utf8');
const get=(k)=>{ const m=env.match(new RegExp('^'+k+'=(.*)$','m')); return m?m[1].trim():''; };
const url=get('NEXT_PUBLIC_SUPABASE_URL');
const key=get('SUPABASE_SERVICE_ROLE_KEY');
if(!url||!key){ console.error('Faltan credenciales Supabase en .env'); process.exit(1); }

const db = new Database('data/polleria.db');
const headers = { apikey:key, Authorization:'Bearer '+key, 'Content-Type':'application/json', Prefer:'return=representation' };

async function insert(table, rows) {
  if(!rows.length) return [];
  // chunk
  const out=[];
  for (let i=0;i<rows.length;i+=200){
    const chunk=rows.slice(i,i+200);
    const res = await fetch(`${url}/rest/v1/${table}`, { method:'POST', headers, body: JSON.stringify(chunk) });
    const t = await res.text();
    if(!res.ok) throw new Error(`${table}: ${res.status} ${t}`);
    out.push(...JSON.parse(t));
  }
  return out;
}
async function clearTable(table) {
  const pk = table === 'settings' ? 'key' : (table === 'sessions' ? 'token' : 'id');
  const op = pk === 'key' || pk === 'token' ? `?${pk}=not.is.null` : `?${pk}=gte.0`;
  const res = await fetch(`${url}/rest/v1/${table}${op}`, { method:'DELETE', headers: { ...headers, Prefer:'return=minimal' } });
  if(!res.ok && res.status !== 404) { const t = await res.text(); console.warn('clear warn', table, res.status, t); }
}

const dropId = (row) => { const {id, ...rest} = row; return rest; };
const mapIds = (oldRows, newRows) => { const m=new Map(); oldRows.forEach((o,i)=>m.set(o.id, newRows[i].id)); return m; };

const tablesOrder = ['order_events','order_items','inventory_movements','cash_movements','expenses','orders','cash_sessions','inventory_items','promotions','products','puestos','audit_log','sessions','users','settings'];
for (const t of tablesOrder) { await clearTable(t); console.log('cleared', t); }

const settings = db.prepare('SELECT * FROM settings').all();
await insert('settings', settings); console.log('settings', settings.length);

const usersOld = db.prepare('SELECT * FROM users').all();
const usersNew = await insert('users', usersOld.map(dropId));
const userMap = mapIds(usersOld, usersNew); console.log('users', usersNew.length);

const puestosOld = db.prepare('SELECT * FROM puestos').all();
const puestosNew = await insert('puestos', puestosOld.map(dropId));
const puestoMap = mapIds(puestosOld, puestosNew); console.log('puestos', puestosNew.length);

const productsOld = db.prepare('SELECT * FROM products').all();
const productsNew = await insert('products', productsOld.map(p=>{ const r=dropId(p); r.puesto_id = p.puesto_id ? (puestoMap.get(p.puesto_id) ?? null) : null; return r; }));
const productMap = mapIds(productsOld, productsNew); console.log('products', productsNew.length);

const promosOld = db.prepare('SELECT * FROM promotions').all();
const promosNew = await insert('promotions', promosOld.map(dropId));
console.log('promotions', promosNew.length);

const invOld = db.prepare('SELECT * FROM inventory_items').all();
const invNew = await insert('inventory_items', invOld.map(dropId));
const invMap = mapIds(invOld, invNew); console.log('inventory_items', invNew.length);

const invMovOld = db.prepare('SELECT * FROM inventory_movements').all();
const invMovNew = await insert('inventory_movements', invMovOld.map(m=>{ const r=dropId(m); r.item_id = invMap.get(m.item_id) ?? m.item_id; r.user_id = m.user_id ? (userMap.get(m.user_id) ?? null) : null; return r; }));
console.log('inventory_movements', invMovNew.length);

const cashOld = db.prepare('SELECT * FROM cash_sessions').all();
const cashNew = await insert('cash_sessions', cashOld.map(c=>{ const r=dropId(c); r.opened_by = c.opened_by ? (userMap.get(c.opened_by) ?? null) : null; r.closed_by = c.closed_by ? (userMap.get(c.closed_by) ?? null) : null; return r; }));
const cashMap = mapIds(cashOld, cashNew); console.log('cash_sessions', cashNew.length);

const cashMovOld = db.prepare('SELECT * FROM cash_movements').all();
const cashMovNew = await insert('cash_movements', cashMovOld.map(m=>{ const r=dropId(m); r.session_id = m.session_id ? (cashMap.get(m.session_id) ?? null) : null; r.user_id = m.user_id ? (userMap.get(m.user_id) ?? null) : null; return r; }));
console.log('cash_movements', cashMovNew.length);

const expOld = db.prepare('SELECT * FROM expenses').all();
const expNew = await insert('expenses', expOld.map(e=>{ const r=dropId(e); r.user_id = e.user_id ? (userMap.get(e.user_id) ?? null) : null; return r; }));
console.log('expenses', expNew.length);

const ordersOld = db.prepare('SELECT * FROM orders').all();
const ordersNew = await insert('orders', ordersOld.map(o=>{ const r=dropId(o); r.cash_session_id = o.cash_session_id ? (cashMap.get(o.cash_session_id) ?? null) : null; r.created_by = o.created_by ? (userMap.get(o.created_by) ?? null) : null; return r; }));
const orderMap = mapIds(ordersOld, ordersNew); console.log('orders', ordersNew.length);

const itemsOld = db.prepare('SELECT * FROM order_items').all();
const itemsNew = await insert('order_items', itemsOld.map(it=>{ const r=dropId(it); r.order_id = orderMap.get(it.order_id) ?? it.order_id; r.product_id = it.product_id ? (productMap.get(it.product_id) ?? null) : null; return r; }));
console.log('order_items', itemsNew.length);

const eventsOld = db.prepare('SELECT * FROM order_events').all();
const eventsNew = await insert('order_events', eventsOld.map(ev=>{ const r=dropId(ev); r.order_id = orderMap.get(ev.order_id) ?? ev.order_id; r.user_id = ev.user_id ? (userMap.get(ev.user_id) ?? null) : null; return r; }));
console.log('order_events', eventsNew.length);

const auditOld = db.prepare('SELECT * FROM audit_log').all();
const auditNew = await insert('audit_log', auditOld.map(a=>{ const r=dropId(a); r.user_id = a.user_id ? (userMap.get(a.user_id) ?? null) : null; return r; }));
console.log('audit_log', auditNew.length);

console.log('DONE');
