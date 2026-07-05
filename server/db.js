const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');

const db = new DatabaseSync(path.join(__dirname, 'vizo.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price_mad REAL NOT NULL,
    original_price_mad REAL,
    description TEXT,
    badge TEXT,
    accent TEXT NOT NULL DEFAULT 'blue',
    in_stock INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS promotions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    discount_percent INTEGER NOT NULL,
    code TEXT,
    expires_at TEXT
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    items_json TEXT NOT NULL,
    total_mad REAL NOT NULL,
    customer_name TEXT,
    customer_email TEXT,
    customer_phone TEXT
  );
`);

function seedIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (count > 0) return;

  const products = [
    ['Aviator Classic', 'Sunglasses', 450, 550, 'Timeless gold-frame aviators with polarized lenses.', 'Best Seller', 'blue', 1],
    ['Cat-Eye Rose', 'Sunglasses', 380, null, 'Playful cat-eye shape in a soft rose finish.', 'New', 'pink', 1],
    ['Round Retro', 'Sunglasses', 320, null, 'Vintage-inspired round lenses for a retro look.', null, 'blue', 1],
    ['Sport Wrap', 'Sunglasses', 500, null, 'Wraparound sport frame built for active days.', null, 'blue', 1],
    ['Oversized Glam', 'Sunglasses', 420, 480, 'Oversized frame for maximum glam and UV protection.', 'Sale', 'pink', 1],
    ['Clubmaster Noir', 'Sunglasses', 470, null, 'Classic browline frame in matte noir.', 'Best Seller', 'blue', 1],
    ['Blue Light Blockers', 'Eyewear', 250, null, 'Everyday clear lenses that filter blue light.', null, 'blue', 1],
    ['Kids Colorful', 'Kids', 180, null, 'Durable, flexible frames sized for kids.', 'New', 'pink', 1]
  ];

  const insert = db.prepare(`
    INSERT INTO products (name, category, price_mad, original_price_mad, description, badge, accent, in_stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of products) insert.run(...p);

  const promotions = [
    ['Summer Flash Sale', 'Polarized lenses across the Aviator collection.', 30, 'SUN30', '2026-08-31'],
    ['Cat-Eye Bundle', 'Buy one Cat-Eye pair, get the second 50% off.', 50, 'CATEYE50', '2026-07-31'],
    ['Student Discount', 'Verified students save on every order.', 15, 'STUDENT15', '2026-12-31'],
    ['New Customer Offer', 'First order discount for new Vizo Shades customers.', 10, 'WELCOME10', '2026-12-31']
  ];
  const insertPromo = db.prepare(`
    INSERT INTO promotions (title, description, discount_percent, code, expires_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const p of promotions) insertPromo.run(...p);
}

seedIfEmpty();

module.exports = db;
