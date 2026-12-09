import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { getPool, closePool } from '../packages/shared/src/db/pool.ts';

config({ path: resolve(process.cwd(), '.env') });

async function main() {
  const file = process.argv[2];

  if (!file) {
    throw new Error(
      'Please provide a migration file, e.g. sql/001_marketplace.sql'
    );
  }

  const sqlDirectory = resolve(process.cwd(), 'sql');
  const sqlPath = resolve(process.cwd(), file);
  const relativePath = relative(sqlDirectory, sqlPath);

  if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
    throw new Error('Migration files must be inside the sql directory');
  }

  const sql = readFileSync(sqlPath, 'utf-8');
  const pool = getPool();

  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    await client.query(sql);

    await client.query('COMMIT');

    console.log(`Migration completed successfully: ${file}`);
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
        console.log('Migration changes rolled back.');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }

    throw error;
  } finally {
    if (client) {
      client.release();
    }

    await closePool();
  }
}

main().catch((error) => {
  console.error('Migration failed:', error);
  process.exitCode = 1;
});