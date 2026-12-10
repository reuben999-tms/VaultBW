"use strict";

const path = require("path");
const crypto = require("crypto");
const express = require("express");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");

const app = express();
const port = Number(process.env.PORT) || 3000;
const db = new Database(path.join(__dirname, "vaultbw.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('buyer', 'seller', 'both', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id INTEGER NOT NULL REFERENCES users(id),
    seller TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    stack TEXT NOT NULL,
    price INTEGER NOT NULL CHECK(price > 0),
    demo TEXT,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('pending', 'approved', 'hidden')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id INTEGER NOT NULL REFERENCES listings(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    kind TEXT NOT NULL DEFAULT 'original',
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    payment TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id INTEGER NOT NULL REFERENCES listings(id),
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    brief TEXT NOT NULL,
    budget INTEGER,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const sessions = new Map();
const SESSION_COOKIE = "vaultbw_session";

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "200kb" }));
app.use(express.static(__dirname, { extensions: ["html"] }));

function clean(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function getSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.split(";").map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;
  const token = decodeURIComponent(match.slice(match.indexOf("=") + 1));
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(token);
    return null;
  }
  return session;
}

function setSession(res, user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 60 * 60}`);
  return token;
}

function clearSession(req, res) {
  const cookie = req.headers.cookie || "";
  const match = cookie.split(";").map(v => v.trim()).find(v => v.startsWith(`${SESSION_COOKIE}=`));
  if (match) sessions.delete(decodeURIComponent(match.slice(match.indexOf("=") + 1)));
  res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return sendError(res, 401, "Please sign in.");
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(session.userId);
  if (!user) return sendError(res, 401, "Please sign in.");
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") return sendError(res, 403, "Admin access required.");
  next();
}

function seedListings() {
  const count = db.prepare("SELECT COUNT(*) AS count FROM listings").get().count;
  if (count > 0) return;

  const seedUser = db.prepare(
    "INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'seller')"
  ).run("VaultBW Demo Seller", "demo@vaultbw.local", bcrypt.hashSync(crypto.randomBytes(32).toString("hex"), 10));
  const sellerId = seedUser.lastInsertRowid || db.prepare("SELECT id FROM users WHERE email = ?").get("demo@vaultbw.local").id;

  const insert = db.prepare(`
    INSERT INTO listings (seller_id, seller, title, type, stack, price, demo, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seeds = [
    ["Neo Kgosi", "School Management System", "Web apps", "PHP, MySQL", 2500, "https://example.com", "Student records, fees, timetables and report cards for primary and junior secondary schools."],
    ["Tebogo Molefe", "Salon Booking Website", "Websites", "HTML, CSS, JavaScript", 900, "https://example.com", "Clients pick a service and a time slot. The owner gets the booking by WhatsApp."],
    ["Kagiso Seretse", "Shop Stock and Sales Tracker", "Business tools", "Next.js, Supabase", 1800, "https://example.com", "Track stock, daily sales and low-stock alerts for a small retail shop."],
    ["Lorato Dube", "Bus Route Finder", "Mobile apps", "Flutter", 3200, "https://example.com", "Find combi and bus routes between towns, with stops and fares."],
    ["Thabo Mokgosi", "Church Website with Events", "Websites", "WordPress, PHP", 700, "https://example.com", "Service times, an events calendar, sermon uploads and a contact page."],
    ["Mpho Phiri", "Rental Property Manager", "Web apps", "Laravel, MySQL", 2200, "https://example.com", "Tenants, rent due dates, receipts and maintenance requests in one place."]
  ];
  for (const seed of seeds) insert.run(sellerId, ...seed);
}

function seedAdmin() {
  const email = clean(process.env.ADMIN_EMAIL).toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
    return;
  }
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
    .run("VaultBW Admin", email, bcrypt.hashSync(password, 12));
}

seedListings();
seedAdmin();

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/auth/me", (req, res) => {
  const session = getSession(req);
  if (!session) return res.json({ user: null });
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(session.userId);
  res.json({ user: user || null });
});

app.post("/api/auth/register", (req, res) => {
  const name = clean(req.body.name, 100);
  const email = clean(req.body.email, 254).toLowerCase();
  const password = String(req.body.password || "");
  const role = ["buyer", "seller", "both"].includes(req.body.role) ? req.body.role : "buyer";
  if (!name || !email || !password) return sendError(res, 400, "Name, email and password are required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendError(res, 400, "Enter a valid email address.");
  if (password.length < 8) return sendError(res, 400, "Use at least 8 characters for your password.");
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email)) return sendError(res, 409, "An account with this email already exists.");

  const result = db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)"
  ).run(name, email, bcrypt.hashSync(password, 12), role);
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(result.lastInsertRowid);
  setSession(res, user);
  res.status(201).json({ user });
});

app.post("/api/auth/login", (req, res) => {
  const email = clean(req.body.email, 254).toLowerCase();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return sendError(res, 401, "Email or password is incorrect.");
  }
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role };
  setSession(res, safe);
  res.json({ user: safe });
});

app.post("/api/auth/logout", (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

app.post("/api/auth/forgot", (req, res) => {
  res.json({ ok: true, message: "If an account exists for that email, reset instructions will be sent." });
});

app.get("/api/listings", (req, res) => {
  const type = clean(req.query.type, 50);
  const query = clean(req.query.q, 100).toLowerCase();
  let listings = db.prepare("SELECT id, seller, title, type, stack, price, demo, description AS desc FROM listings WHERE status = 'approved' ORDER BY id").all();
  if (type && type !== "All") listings = listings.filter(item => item.type === type);
  if (query) listings = listings.filter(item => [item.title, item.desc, item.stack, item.seller, item.type].join(" ").toLowerCase().includes(query));
  res.json({ listings });
});

app.post("/api/listings", requireAuth, (req, res) => {
  if (!["seller", "both", "admin"].includes(req.user.role)) return sendError(res, 403, "Seller access required.");
  const title = clean(req.body.title, 150);
  const type = clean(req.body.type, 50);
  const stack = clean(req.body.stack, 150);
  const description = clean(req.body.description || req.body.desc, 3000);
  const demo = clean(req.body.demo, 1000);
  const price = Number(req.body.price);
  if (!title || !type || !stack || !description || !Number.isFinite(price) || price < 1) {
    return sendError(res, 400, "Title, type, stack, description and a valid price are required.");
  }
  const result = db.prepare(`
    INSERT INTO listings (seller_id, seller, title, type, stack, price, demo, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, req.user.name, title, type, stack, Math.round(price), demo || null, description);
  const listing = db.prepare("SELECT id, seller, title, type, stack, price, demo, description AS desc FROM listings WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ listing });
});

app.post("/api/orders", requireAuth, (req, res) => {
  const listingId = Number(req.body.listingId);
  const name = clean(req.body.name, 100);
  const phone = clean(req.body.phone, 50);
  const payment = clean(req.body.pay || req.body.payment, 50);
  const listing = db.prepare("SELECT id FROM listings WHERE id = ? AND status = 'approved'").get(listingId);
  if (!listing) return sendError(res, 404, "Listing not found.");
  if (!name || !phone || !payment) return sendError(res, 400, "Name, phone and payment method are required.");
  const result = db.prepare(
    "INSERT INTO orders (listing_id, buyer_id, name, phone, payment) VALUES (?, ?, ?, ?, ?)"
  ).run(listingId, req.user.id, name, phone, payment);
  res.status(201).json({ order: { id: result.lastInsertRowid, listingId, status: "pending" } });
});

app.post("/api/requests", requireAuth, (req, res) => {
  const listingId = Number(req.body.listingId);
  const name = clean(req.body.name, 100);
  const email = clean(req.body.email, 254).toLowerCase();
  const brief = clean(req.body.brief, 3000);
  const budget = req.body.budget ? Number(req.body.budget) : null;
  const listing = db.prepare("SELECT id FROM listings WHERE id = ? AND status = 'approved'").get(listingId);
  if (!listing) return sendError(res, 404, "Listing not found.");
  if (!name || !email || !brief) return sendError(res, 400, "Name, email and project brief are required.");
  const result = db.prepare(
    "INSERT INTO requests (listing_id, buyer_id, name, email, brief, budget) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(listingId, req.user.id, name, email, brief, Number.isFinite(budget) ? budget : null);
  res.status(201).json({ request: { id: result.lastInsertRowid, status: "pending" } });
});

app.get("/api/seller/dashboard", requireAuth, (req, res) => {
  if (!["seller", "both", "admin"].includes(req.user.role)) return sendError(res, 403, "Seller access required.");
  const listings = db.prepare("SELECT * FROM listings WHERE seller_id = ? ORDER BY id DESC").all(req.user.id);
  res.json({
    listings,
    orders: db.prepare("SELECT o.*, l.title FROM orders o JOIN listings l ON l.id = o.listing_id WHERE l.seller_id = ? ORDER BY o.id DESC").all(req.user.id),
    requests: db.prepare("SELECT r.*, l.title FROM requests r JOIN listings l ON l.id = r.listing_id WHERE l.seller_id = ? ORDER BY r.id DESC").all(req.user.id)
  });
});

app.get("/api/buyer/dashboard", requireAuth, (req, res) => {
  res.json({
    orders: db.prepare(`
      SELECT o.id, o.status, o.payment, o.created_at, l.title, l.price
      FROM orders o
      JOIN listings l ON l.id = o.listing_id
      WHERE o.buyer_id = ?
      ORDER BY o.id DESC
    `).all(req.user.id),
    requests: db.prepare(`
      SELECT r.id, r.status, r.brief, r.budget, r.created_at, l.title
      FROM requests r
      JOIN listings l ON l.id = r.listing_id
      WHERE r.buyer_id = ?
      ORDER BY r.id DESC
    `).all(req.user.id)
  });
});

app.get("/api/admin/dashboard", requireAuth, requireAdmin, (_req, res) => {
  res.json({
    users: db.prepare("SELECT id, name, email, role, created_at FROM users ORDER BY id DESC").all(),
    listings: db.prepare("SELECT * FROM listings ORDER BY id DESC").all(),
    orders: db.prepare("SELECT * FROM orders ORDER BY id DESC").all(),
    requests: db.prepare("SELECT * FROM requests ORDER BY id DESC").all()
  });
});

app.patch("/api/admin/listings/:id", requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = clean(req.body.status, 20);
  if (!["pending", "approved", "hidden"].includes(status)) return sendError(res, 400, "Invalid listing status.");
  const result = db.prepare("UPDATE listings SET status = ? WHERE id = ?").run(status, id);
  if (!result.changes) return sendError(res, 404, "Listing not found.");
  res.json({ ok: true });
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) return sendError(res, 404, "API route not found.");
  next();
});

app.listen(port, () => {
  console.log(`VaultBW running at http://localhost:${port}`);
});
