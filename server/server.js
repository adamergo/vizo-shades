require('dotenv').config();
const express = require('express');
const path = require('node:path');
const crypto = require('node:crypto');
const { sql, init } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'vizo-admin-2026';
if (!process.env.ADMIN_PASSWORD) {
  console.warn('ADMIN_PASSWORD not set — using the default admin password. Set the ADMIN_PASSWORD env var before deploying.');
}
const SESSION_TOKEN = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest('hex');

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return Object.fromEntries(
    header.split(';').filter(Boolean).map((pair) => {
      const idx = pair.indexOf('=');
      return [pair.slice(0, idx).trim(), decodeURIComponent(pair.slice(idx + 1).trim())];
    })
  );
}

function isAuthed(req) {
  const token = parseCookies(req).admin_session || '';
  return (
    token.length === SESSION_TOKEN.length &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(SESSION_TOKEN))
  );
}

function requireAdmin(req, res, next) {
  if (!isAuthed(req)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

function asyncRoute(handler) {
  return (req, res, next) => handler(req, res).catch(next);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));
app.use(asyncRoute(async (req, res, next) => {
  await init();
  next();
}));

app.get('/api/products', asyncRoute(async (req, res) => {
  const rows = await sql`SELECT * FROM products ORDER BY id`;
  res.json(rows);
}));

app.get('/api/products/:id', asyncRoute(async (req, res) => {
  const [row] = await sql`SELECT * FROM products WHERE id = ${req.params.id}`;
  if (!row) return res.status(404).json({ error: 'Product not found' });
  res.json(row);
}));

app.get('/api/promotions', asyncRoute(async (req, res) => {
  const rows = await sql`SELECT * FROM promotions ORDER BY id`;
  res.json(rows);
}));

app.post('/api/orders', asyncRoute(async (req, res) => {
  const { items, customer } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  let total = 0;
  const orderItems = [];

  for (const item of items) {
    const [product] = await sql`SELECT * FROM products WHERE id = ${item.id}`;
    if (!product) continue;
    const qty = Math.max(1, Number(item.qty) || 1);
    total += product.price_mad * qty;
    orderItems.push({ id: product.id, name: product.name, price_mad: product.price_mad, qty });
  }

  if (orderItems.length === 0) {
    return res.status(400).json({ error: 'No valid items in cart' });
  }

  const [order] = await sql`
    INSERT INTO orders (items_json, total_mad, customer_name, customer_email, customer_phone)
    VALUES (${JSON.stringify(orderItems)}, ${total}, ${customer?.name || null}, ${customer?.email || null}, ${customer?.phone || null})
    RETURNING id
  `;

  res.status(201).json({
    orderId: order.id,
    total_mad: total,
    items: orderItems
  });
}));

app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (typeof password !== 'string' || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  res.cookie('admin_session', SESSION_TOKEN, {
    httpOnly: true,
    sameSite: 'strict',
    maxAge: 8 * 60 * 60 * 1000
  });
  res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  res.clearCookie('admin_session');
  res.json({ ok: true });
});

app.get('/api/admin/check', (req, res) => {
  res.json({ authenticated: isAuthed(req) });
});

app.get('/api/admin/orders', requireAdmin, asyncRoute(async (req, res) => {
  const rows = await sql`SELECT * FROM orders ORDER BY id DESC`;
  res.json(rows);
}));

app.post('/api/admin/products', requireAdmin, asyncRoute(async (req, res) => {
  const { name, category, price_mad, original_price_mad, description, badge, accent, in_stock } = req.body || {};
  if (!name || !category || !price_mad) {
    return res.status(400).json({ error: 'name, category, and price_mad are required' });
  }

  const [product] = await sql`
    INSERT INTO products (name, category, price_mad, original_price_mad, description, badge, accent, in_stock)
    VALUES (${name}, ${category}, ${price_mad}, ${original_price_mad || null}, ${description || null}, ${badge || null}, ${accent || 'blue'}, ${in_stock === 0 ? 0 : 1})
    RETURNING id
  `;

  res.status(201).json({ id: product.id });
}));

app.put('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => {
  const [existing] = await sql`SELECT * FROM products WHERE id = ${req.params.id}`;
  if (!existing) return res.status(404).json({ error: 'Product not found' });

  const b = req.body || {};
  await sql`
    UPDATE products
    SET name = ${b.name ?? existing.name},
        category = ${b.category ?? existing.category},
        price_mad = ${b.price_mad ?? existing.price_mad},
        original_price_mad = ${b.original_price_mad ?? existing.original_price_mad},
        description = ${b.description ?? existing.description},
        badge = ${b.badge ?? existing.badge},
        accent = ${b.accent ?? existing.accent},
        in_stock = ${b.in_stock ?? existing.in_stock}
    WHERE id = ${req.params.id}
  `;

  res.json({ ok: true });
}));

app.delete('/api/admin/products/:id', requireAdmin, asyncRoute(async (req, res) => {
  const result = await sql`DELETE FROM products WHERE id = ${req.params.id} RETURNING id`;
  if (result.length === 0) return res.status(404).json({ error: 'Product not found' });
  res.json({ ok: true });
}));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Vizo Shades server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
