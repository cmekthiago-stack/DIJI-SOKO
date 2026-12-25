import { config } from "dotenv";
import { resolve } from "node:path";
import { getPool, closePool } from "../packages/shared/src/db/pool.ts";

config({ path: resolve(process.cwd(), ".env") });

async function main() {
  try {
    const result = await getPool().query(`
      SELECT
        migration_name,
        checksum,
        baseline_version,
        is_baseline,
        applied_at
      FROM public.schema_migrations
    `);

    console.table(result.rows);
  } catch (error) {
    console.error("Baseline verification failed:", error);
  } finally {
    await closePool();
  }
}

main();