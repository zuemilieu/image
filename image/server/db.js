const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'app.db'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  source_url TEXT,
  file_path TEXT NOT NULL,
  file_type TEXT,
  file_size INTEGER,
  hash TEXT,
  perceptual_hash TEXT,
  duplicate INTEGER DEFAULT 0,
  status TEXT DEFAULT 'needs_review',
  tags TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_images_hash ON images(hash);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  details TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

function log(action, details) {
  db.prepare('INSERT INTO logs (action, details) VALUES (?, ?)')
    .run(action, typeof details === 'string' ? details : JSON.stringify(details || {}));
}

module.exports = { db, log };
