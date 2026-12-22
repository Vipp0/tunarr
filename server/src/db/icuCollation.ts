import type Sqlite from 'better-sqlite3';
import type { AnyColumn } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

let collation = 'NOCASE';

// Prototype. Without the extension, sorting falls back to ASCII-only NOCASE.
export function loadIcuCollation(sqlite: Sqlite.Database): string | undefined {
  const path = process.env['TUNARR_SQLITE_ICU_PATH'];
  if (!path) return 'TUNARR_SQLITE_ICU_PATH not set';
  try {
    sqlite.loadExtension(path, 'sqlite3_icu_init');
    sqlite
      .prepare(`SELECT icu_load_collation('root@colNumeric=yes', 'NAME_SORT')`)
      .run();
    collation = 'NAME_SORT';
    return;
  } catch (e) {
    return String(e);
  }
}

export const byName = (column: AnyColumn) =>
  sql`${column} collate ${sql.raw(collation)}`;
