import initSqlJs from 'sql.js';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = resolve(__dirname, '../../data/meridian.db');

let db;
let saveTimer;

/**
 * Auto-save database to disk periodically and on changes
 */
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveDatabase();
  }, 1000);
}

function saveDatabase() {
  if (!db) return;
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    writeFileSync(DB_PATH, buffer);
  } catch (err) {
    console.error('Failed to save database:', err.message);
  }
}

export async function initDatabase() {
  // Ensure data directory exists
  mkdirSync(dirname(DB_PATH), { recursive: true });

  const SQL = await initSqlJs();

  // Load existing database or create new
  if (existsSync(DB_PATH)) {
    const fileBuffer = readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Enable foreign keys
  db.run('PRAGMA foreign_keys = ON;');

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT DEFAULT 'thought',
      source_thought TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      file_path TEXT,
      is_expanded INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL COLLATE NOCASE,
      color TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS note_tags (
      note_id TEXT REFERENCES notes(id) ON DELETE CASCADE,
      tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (note_id, tag_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS links (
      source_id TEXT REFERENCES notes(id) ON DELETE CASCADE,
      target_id TEXT REFERENCES notes(id) ON DELETE CASCADE,
      link_type TEXT DEFAULT 'related',
      strength REAL DEFAULT 0.5,
      ai_generated INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (source_id, target_id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS embeddings (
      note_id TEXT PRIMARY KEY REFERENCES notes(id) ON DELETE CASCADE,
      vector TEXT NOT NULL,
      model TEXT DEFAULT 'text-embedding-3-small',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create indexes
  db.run('CREATE INDEX IF NOT EXISTS idx_notes_type ON notes(type)');
  db.run('CREATE INDEX IF NOT EXISTS idx_notes_created ON notes(created_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name)');
  db.run('CREATE INDEX IF NOT EXISTS idx_links_source ON links(source_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_links_target ON links(target_id)');

  saveDatabase();

  // Save on exit
  process.on('exit', saveDatabase);
  process.on('SIGINT', () => { saveDatabase(); process.exit(); });

  console.log('  ✓ Database initialized');
  return createDbWrapper();
}

/**
 * Wrapper to provide a better-sqlite3-like API over sql.js
 */
function createDbWrapper() {
  return {
    prepare(sql) {
      return {
        run(...params) {
          db.run(sql, params);
          scheduleSave();
          return { changes: db.getRowsModified() };
        },
        get(...params) {
          const stmt = db.prepare(sql);
          stmt.bind(params);
          let result = null;
          if (stmt.step()) {
            const cols = stmt.getColumnNames();
            const values = stmt.get();
            result = {};
            cols.forEach((col, i) => { result[col] = values[i]; });
          }
          stmt.free();
          return result;
        },
        all(...params) {
          const results = [];
          const stmt = db.prepare(sql);
          stmt.bind(params);
          while (stmt.step()) {
            const cols = stmt.getColumnNames();
            const values = stmt.get();
            const row = {};
            cols.forEach((col, i) => { row[col] = values[i]; });
            results.push(row);
          }
          stmt.free();
          return results;
        }
      };
    },
    exec(sql) {
      db.exec(sql);
      scheduleSave();
    }
  };
}

export function getDb() {
  return createDbWrapper();
}
