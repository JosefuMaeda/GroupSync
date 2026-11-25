const fs = require('fs');
const path = require('path');


const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 5)) {
  console.error(`GroupSync backend needs Node 22.5 or newer (you have ${process.version}). Get it from https://nodejs.org`);
  process.exit(1);
}
const realEmit = process.emitWarning;
process.emitWarning = (w, ...rest) => (/SQLite/i.test(String(w?.message ?? w)) ? undefined : realEmit.call(process, w, ...rest));
const { DatabaseSync } = require('node:sqlite');

const dbPath = process.env.DB_PATH === ':memory:'
  ? ':memory:'
  : path.resolve(process.env.DB_PATH || './data/groupsync.db');
if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const raw = new DatabaseSync(dbPath);
raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');


const db = {
  exec: (sql) => raw.exec(sql),
  prepare: (sql) => raw.prepare(sql),
  transaction: (fn) => (...args) => {
    raw.exec('BEGIN');
    try {
      const result = fn(...args);
      raw.exec('COMMIT');
      return result;
    } catch (err) {
      raw.exec('ROLLBACK');
      throw err;
    }
  },
};

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT UNIQUE COLLATE NOCASE,          -- NULL for guests who joined by group code
  password_hash TEXT,                                -- optional: the current UI has no password field
  color         TEXT NOT NULL DEFAULT '#2563EB',
  settings      TEXT NOT NULL DEFAULT '{}',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  subtitle    TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  deadline    TEXT NOT NULL DEFAULT '',              -- free text, e.g. "Dec 15, 2026" (matches the UI)
  status      TEXT NOT NULL DEFAULT 'In Progress',
  color       TEXT NOT NULL DEFAULT '#2563EB',
  icon        TEXT NOT NULL DEFAULT 'folder',        -- lucide icon name
  group_code  TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_members (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'Member' CHECK (role IN ('Owner','Member')),
  joined_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id   INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  assignee_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  priority     TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High')),
  due_date     TEXT NOT NULL DEFAULT '',             -- free text, e.g. "Nov 28"
  status       TEXT NOT NULL DEFAULT 'Pending'  CHECK (status IN ('Pending','In Progress','Completed')),
  board_column TEXT NOT NULL DEFAULT 'To Do'    CHECK (board_column IN ('To Do','Doing','Done')),
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS resources (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  type        TEXT NOT NULL DEFAULT 'LINK',          -- PDF | PNG | XLSX | LINK ...
  category    TEXT NOT NULL DEFAULT 'Documents' CHECK (category IN ('Documents','Files','Links')),
  url         TEXT NOT NULL DEFAULT '',              -- a link, or a size note like "340 KB"
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  text       TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tasks_project   ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee  ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_members_user    ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_resources_proj  ON resources(project_id);
CREATE INDEX IF NOT EXISTS idx_notif_user      ON notifications(user_id, is_read);
`);

module.exports = { db };
