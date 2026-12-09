import { config } from 'dotenv';
import { getPool, closePool } from '../packages/shared/src/db/pool.ts';

config({ path: '.env' });

async function main() {
  try {
    const pool = getPool();

    console.log('\n--- MARKETPLACE TABLES ---');

    const tables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN (
          'categories',
          'products',
          'product_images',
          'product_workflows',
          'orders',
          'payments'
        )
      ORDER BY table_name
    `);

    console.table(tables.rows);

    console.log('\n--- SEEDED CATEGORIES ---');

    const categories = await pool.query(`
      SELECT name, description
      FROM categories
      ORDER BY name
    `);

    console.table(categories.rows);

  } catch (error) {
    console.error('Verification failed:', error);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

main();