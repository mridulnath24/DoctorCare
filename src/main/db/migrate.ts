import type Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export function resolveMigrationsDir(customDir?: string): string {
  if (customDir && fs.existsSync(customDir)) return customDir;

  const candidates = [
    typeof process.resourcesPath === 'string'
      ? path.join(process.resourcesPath, 'database', 'migrations')
      : '',
    path.resolve(process.cwd(), 'database/migrations'),
    path.resolve(__dirname, '../../../../database/migrations'),
    path.resolve(__dirname, '../../../database/migrations'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error('Could not locate database/migrations directory.');
}

export function runMigrations(sqlite: Database.Database, customDir?: string): string[] {
  const migrationsDir = resolveMigrationsDir(customDir);

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = sqlite
    .prepare('SELECT version FROM schema_migrations ORDER BY version ASC')
    .all() as { version: string }[];
  const applied = new Set(appliedRows.map((r) => r.version));

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const applyMigration = sqlite.transaction(() => {
      sqlite.exec(sql);
      sqlite
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(file, new Date().toISOString());
    });

    applyMigration();
    newlyApplied.push(file);
  }

  return newlyApplied;
}
