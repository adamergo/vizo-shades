const express = require('express');
const path = require('node:path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

app.get('/api/products', (req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY id').all();
  res.json(rows);
});

app.get('/api/products/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Product not found' });
  res.json(row);
});

app.get('/api/promotions', (req, res) => {
  const rows = db.prepare('SELECT * FROM promotions ORDER BY id').all();
  res.json(rows);
});

app.post('/api/orders', (req, res) => {
  const { items, customer } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const productStmt = db.prepare('SELECT * FROM products WHERE id = ?');
  let total = 0;
  const orderItems = [];

  for (const item of items) {
    const product = productStmt.get(item.id);
    if (!product) continue;
    const qty = Math.max(1, Number(item.qty) || 1);
    total += product.price_mad * qty;
    orderItems.push({ id: product.id, name: product.name, price_mad: product.price_mad, qty });
  }

  if (orderItems.length === 0) {
    return res.status(400).json({ error: 'No valid items in cart' });
  }

  const insert = db.prepare(`
    INSERT INTO orders (items_json, total_mad, customer_name, customer_email, customer_phone)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    JSON.stringify(orderItems),
    total,
    customer?.name || null,
    customer?.email || null,
    customer?.phone || null
  );

  res.status(201).json({
    orderId: Number(result.lastInsertRowid),
    total_mad: total,
    items: orderItems
  });
});

app.listen(PORT, () => {
  console.log(`Vizo Shades server running at http://localhost:${PORT}`);
});
