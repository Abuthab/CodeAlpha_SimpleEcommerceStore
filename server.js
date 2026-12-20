const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Database ----------
const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'store.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL,
    category TEXT NOT NULL,
    emoji TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 20,
    rating REAL NOT NULL DEFAULT 4.5
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    total INTEGER NOT NULL,
    address TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Placed',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id),
    product_id INTEGER NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL,
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL
  );
`);

const seedProducts = [
  ['Wireless Headphones', 'Bluetooth 5.3 headphones with 40-hour battery life and deep bass.', 1999, 'Electronics', '🎧', 25, 4.6],
  ['Smart Watch', 'Fitness tracking, heart-rate monitor and a bright AMOLED display.', 2999, 'Electronics', '⌚', 18, 4.5],
  ['Running Shoes', 'Lightweight breathable shoes made for daily runs and long walks.', 2499, 'Fashion', '👟', 30, 4.7],
  ['Cotton T-Shirt', 'Soft premium cotton t-shirt with a comfortable regular fit.', 799, 'Fashion', '👕', 50, 4.4],
  ['Backpack', 'Water-resistant 25L backpack with a padded laptop sleeve.', 1499, 'Fashion', '🎒', 22, 4.6],
  ['Bluetooth Speaker', 'Portable speaker with powerful sound and 12-hour playtime.', 1799, 'Electronics', '🔊', 20, 4.5],
  ['Water Bottle', 'Insulated stainless-steel bottle that keeps drinks cold for 24 hours.', 599, 'Home', '🍶', 60, 4.3],
  ['Desk Lamp', 'Adjustable LED desk lamp with warm and cool light modes.', 999, 'Home', '💡', 35, 4.4],
  ['Mechanical Keyboard', 'RGB backlit mechanical keyboard with tactile switches.', 3499, 'Electronics', '⌨️', 15, 4.8],
  ['Sunglasses', 'UV-protected stylish sunglasses for everyday wear.', 899, 'Fashion', '🕶️', 40, 4.2],
  ['Coffee Mug', 'Ceramic mug with a comfortable handle, 350 ml capacity.', 399, 'Home', '☕', 70, 4.5],
  ['Yoga Mat', 'Anti-skid 6 mm yoga mat for home workouts and stretching.', 699, 'Fitness', '🧘', 28, 4.6],
];

const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
if (productCount === 0) {
  const insert = db.prepare(
    'INSERT INTO products (name, description, price, category, emoji, stock, rating) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const product of seedProducts) insert.run(...product);
}

// ---------- Auth helpers ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return token;
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please login first.' });

  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session || session.expires_at < Date.now()) {
    return res.status(401).json({ error: 'Session expired. Please login again.' });
  }

  req.user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(session.user_id);
  next();
}

// ---------- Product APIs ----------
app.get('/api/products', (req, res) => {
  const search = `%${(req.query.search || '').trim()}%`;
  const category = (req.query.category || '').trim();

  let products;
  if (category && category !== 'All') {
    products = db
      .prepare('SELECT * FROM products WHERE category = ? AND name LIKE ? ORDER BY id')
      .all(category, search);
  } else {
    products = db.prepare('SELECT * FROM products WHERE name LIKE ? ORDER BY id').all(search);
  }
  res.json({ products });
});

app.get('/api/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json({ product });
});

// ---------- Auth APIs ----------
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (existing) return res.status(409).json({ error: 'Email already registered. Please login.' });

  const result = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name.trim(), email.toLowerCase().trim(), hashPassword(password));

  const user = { id: Number(result.lastInsertRowid), name: name.trim(), email: email.toLowerCase().trim() };
  res.status(201).json({ user, token: createSession(user.id) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = { id: row.id, name: row.name, email: row.email };
  res.json({ user, token: createSession(user.id) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ---------- Order APIs ----------
app.post('/api/orders', requireAuth, (req, res) => {
  const { items, address } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (!address || !address.trim()) {
    return res.status(400).json({ error: 'Delivery address is required.' });
  }

  let total = 0;
  const orderLines = [];

  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId);
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ error: 'Invalid item in cart.' });
    }
    if (product.stock < quantity) {
      return res.status(400).json({ error: `Only ${product.stock} left in stock for ${product.name}.` });
    }
    total += product.price * quantity;
    orderLines.push({ product, quantity });
  }

  const orderResult = db
    .prepare('INSERT INTO orders (user_id, total, address) VALUES (?, ?, ?)')
    .run(req.user.id, total, address.trim());
  const orderId = Number(orderResult.lastInsertRowid);

  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, product_id, product_name, price, quantity) VALUES (?, ?, ?, ?, ?)'
  );
  const reduceStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

  for (const line of orderLines) {
    insertItem.run(orderId, line.product.id, line.product.name, line.product.price, line.quantity);
    reduceStock.run(line.quantity, line.product.id);
  }

  res.status(201).json({
    message: 'Order placed successfully.',
    order: { id: orderId, total, status: 'Placed' },
  });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id)
    .map((order) => ({
      ...order,
      items: db.prepare('SELECT product_name, price, quantity FROM order_items WHERE order_id = ?').all(order.id),
    }));
  res.json({ orders });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Simple E-commerce Store running at http://localhost:${PORT}`);
});
