import { DatabaseSync as Database } from "node:sqlite";
import bcrypt from "bcryptjs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_DIR = resolve(__dirname, "../data");
if (!existsSync(DB_DIR)) mkdirSync(DB_DIR, { recursive: true });
const DB_PATH = resolve(DB_DIR, "app.db");

export const db = new Database(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

try {
  db.exec("ALTER TABLE requests ADD COLUMN type TEXT NOT NULL DEFAULT 'price-change';");
} catch(e) {}

try {
  db.exec("ALTER TABLE requests ADD COLUMN proposed_overrides_json TEXT;");
} catch(e) {}

try {
  db.exec("ALTER TABLE portfolios ADD COLUMN draft_json TEXT;");
} catch(e) {}


db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT,
    role TEXT NOT NULL CHECK(role IN ('admin','employee','sales')),
    manager_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS portfolios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filters_json TEXT NOT NULL,
    overrides_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS portfolio_shares (
    portfolio_id INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access TEXT NOT NULL CHECK(access IN ('view','edit')),
    PRIMARY KEY (portfolio_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    portfolio_id INTEGER REFERENCES portfolios(id) ON DELETE SET NULL,
    filters_json TEXT NOT NULL,
    expected_discount REAL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in-progress','resolved')),
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS request_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

const now = () => Date.now();

const userCount = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
if (userCount === 0) {
  const insertUser = db.prepare(
    "INSERT INTO users (username, password_hash, name, email, role, manager_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  const hash = (p) => bcrypt.hashSync(p, 8);

  const adminId = insertUser.run("admin", hash("admin123"), "Anaya Sharma", "anaya@iclombard.com", "admin", null, now()).lastInsertRowid;
  const mgrId = insertUser.run("manager1", hash("manager123"), "Vikram Rao", "vikram@iclombard.com", "employee", adminId, now()).lastInsertRowid;
  insertUser.run("employee1", hash("employee123"), "Priya Nair", "priya@iclombard.com", "employee", mgrId, now());
  insertUser.run("sales1", hash("sales123"), "Rahul Verma", "rahul@iclombard.com", "sales", mgrId, now());

  const insertNews = db.prepare("INSERT INTO news (title, body, created_at) VALUES (?, ?, ?)");
  insertNews.run(
    "Q1 FY26 portfolio review",
    "Motor portfolio OR closed at 96.8% — best quarter in 4 years. Two-wheeler still trails four-wheeler by 2pp on combined SLR.",
    now() - 86400_000
  );
  insertNews.run(
    "IRDAI revises TP tariffs effective 1 June",
    "TP base rates up 6.4% across private cars and 8.1% for two-wheelers below 75cc. Pricing engine refresh deploying next week.",
    now() - 3 * 86400_000
  );
  insertNews.run(
    "EV book crosses ₹400 Cr GWP",
    "Electric vehicle book has crossed ₹400 Cr GWP, led by Maharashtra and Kerala. Claim cost trend remains 12% below ICE.",
    now() - 7 * 86400_000
  );

  console.log("[db] seeded users + news. admin/admin123, manager1/manager123, employee1/employee123, sales1/sales123");
}
