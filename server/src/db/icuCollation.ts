import type Sqlite from 'better-sqlite3';
import type { AnyColumn } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { existsSync } from 'node:fs';
import path from 'node:path';

let collation = 'NOCASE';

const extension =
  process.platform === 'win32'
    ? 'dll'
    : process.platform === 'darwin'
      ? 'dylib'
      : 'so';

const osName =
  process.platform === 'win32'
    ? 'win'
    : process.platform === 'darwin'
      ? 'macos'
      : 'linux';

// The release archives hold `sqlite_icu.<ext>` beside the executable. Docker
// runs straight from server/bin, where files keep their target suffix.
function findIcuExtension(): string | undefined {
  const dir = path.dirname(process.execPath);
  return [
    process.env['TUNARR_SQLITE_ICU_PATH'],
    path.join(dir, `sqlite_icu.${extension}`),
    path.join(dir, `sqlite_icu-${osName}-${process.arch}.${extension}`),
  ].find((candidate) => candidate && existsSync(candidate));
}

// Prototype. Without the extension, sorting falls back to ASCII-only NOCASE.
export function loadIcuCollation(sqlite: Sqlite.Database): string {
  const extensionPath = findIcuExtension();
  if (!extensionPath) return 'not found';
  try {
    sqlite.loadExtension(extensionPath, 'sqlite3_icu_init');
    sqlite
      .prepare(`SELECT icu_load_collation('root@colNumeric=yes', 'NAME_SORT')`)
      .run();
    collation = 'NAME_SORT';
    return `loaded from ${extensionPath}`;
  } catch (e) {
    return `failed: ${String(e)}`;
  }
}

export const byName = (column: AnyColumn) =>
  sql`${column} collate ${sql.raw(collation)}`;
