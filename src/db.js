import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Prices are stored in kobo as whole numbers so totals never pick up rounding errors.
const schema = `
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    category TEXT NOT NULL,
    year INTEGER,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS books_category ON books (category);
`;

export const plain = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function openDb(file = process.env.DB_FILE || 'data/bookstore.db') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(schema);
  // Lets a search for "Adebayo" find "Adébáyọ̀".
  db.function('plain', { deterministic: true }, plain);
  return db;
}
