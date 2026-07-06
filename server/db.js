const { neon } = require('@neondatabase/serverless');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Add it as an environment variable (Neon connection string).');
}

const sql = neon(process.env.DATABASE_URL);

async function migrate() {
  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price_mad REAL NOT NULL,
      original_price_mad REAL,
      description TEXT,
      badge TEXT,
      accent TEXT NOT NULL DEFAULT 'blue',
      in_stock INTEGER NOT NULL DEFAULT 1
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS promotions (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      discount_percent INTEGER NOT NULL,
      code TEXT,
      expires_at TEXT
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      items_json TEXT NOT NULL,
      total_mad REAL NOT NULL,
      customer_name TEXT,
      customer_email TEXT,
      customer_phone TEXT
    )
  `;
}

async function seedIfEmpty() {
  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM products`;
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

  for (const p of products) {
    await sql`
      INSERT INTO products (name, category, price_mad, original_price_mad, description, badge, accent, in_stock)
      VALUES (${p[0]}, ${p[1]}, ${p[2]}, ${p[3]}, ${p[4]}, ${p[5]}, ${p[6]}, ${p[7]})
    `;
  }

  const promotions = [
    ['Summer Flash Sale', 'Polarized lenses across the Aviator collection.', 30, 'SUN30', '2026-08-31'],
    ['Cat-Eye Bundle', 'Buy one Cat-Eye pair, get the second 50% off.', 50, 'CATEYE50', '2026-07-31'],
    ['Student Discount', 'Verified students save on every order.', 15, 'STUDENT15', '2026-12-31'],
    ['New Customer Offer', 'First order discount for new Vizo Shades customers.', 10, 'WELCOME10', '2026-12-31']
  ];

  for (const p of promotions) {
    await sql`
      INSERT INTO promotions (title, description, discount_percent, code, expires_at)
      VALUES (${p[0]}, ${p[1]}, ${p[2]}, ${p[3]}, ${p[4]})
    `;
  }
}

let ready = null;

function init() {
  if (!ready) {
    ready = migrate().then(seedIfEmpty);
  }
  return ready;
}

module.exports = { sql, init };
