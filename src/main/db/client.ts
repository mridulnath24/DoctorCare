import Database from 'better-sqlite3';
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from '../../../database/schema';
import { runMigrations } from './migrate';

export type DoctorCareDatabase = BetterSQLite3Database<typeof schema>;

export interface DatabaseContext {
  dbPath: string;
  sqlite: Database.Database;
  db: DoctorCareDatabase;
  close: () => void;
}

export function createDatabase(dbPath: string, migrationsDir?: string): DatabaseContext {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  runMigrations(sqlite, migrationsDir);

  const db = drizzle(sqlite, { schema });

  return {
    dbPath,
    sqlite,
    db,
    close: () => {
      sqlite.close();
    },
  };
}
