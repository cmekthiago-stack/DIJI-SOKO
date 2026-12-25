
import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, resolve, relative, isAbsolute } from 'node:path';
import { getPool, closePool } from '../packages/shared/src/db/pool.ts';

config({ path: resolve(process.cwd(), '.env') });

const BASELINE_LOCK_KEY = [20261225, 12];

async function main() {
  const file = process.argv[2];

  if (!file) {
    throw new Error(
      'Please provide a migration file, e.g. sql/013_example.sql'
    );
  }

  const sqlDirectory = resolve(process.cwd(), 'sql');
  const sqlPath = resolve(process.cwd(), file);
  const relativePath = relative(sqlDirectory, sqlPath);

  if (
    relativePath.startsWith('..') ||
    isAbsolute(relativePath) ||
    relativePath.includes('..' + '\\')
  ) {
    throw new Error('Migration files must be inside the sql directory.');
  }

  if (relativePath.includes('/') || relativePath.includes('\\')) {
    throw new Error('Migration files must be directly inside the sql directory.');
  }

  const migrationName = basename(sqlPath);

  if (!/^\d{3,}_[a-z0-9_-]+\.sql$/i.test(migrationName)) {
    throw new Error(
      'Migration filename must follow the format 013_description.sql'
    );
  }

  const migrationVersion = Number(migrationName.split('_')[0]);

  if (!Number.isSafeInteger(migrationVersion)) {
    throw new Error('Invalid migration version.');
  }

  const sql = readFileSync(sqlPath, 'utf-8');

  if (!sql.trim()) {
    throw new Error('Migration file is empty.');
  }

  const checksum = createHash('sha256')
    .update(sql)
    .digest('hex');

  const pool = getPool();
  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    // Serialize migration execution and baseline registration.
    await client.query(
      'SELECT pg_advisory_xact_lock($1, $2)',
      BASELINE_LOCK_KEY
    );

    const trackingTable = await client.query(`
      SELECT to_regclass('public.schema_migrations') AS table_name;
    `);

    if (!trackingTable.rows[0].table_name) {
      throw new Error(
        'Migration tracking table is missing. Register the existing schema baseline first.'
      );
    }

    const history = await client.query(`
      SELECT
        migration_name,
        checksum,
        baseline_version,
        is_baseline
      FROM public.schema_migrations
      ORDER BY applied_at, migration_name;
    `);

    const baselines = history.rows.filter(
      (row) => row.is_baseline === true
    );

    if (baselines.length !== 1) {
      throw new Error(
        'Expected exactly one registered baseline. Migration stopped.'
      );
    }

    const baseline = baselines[0];

    if (baseline.migration_name !== 'BASELINE_EXISTING_NEON_SCHEMA') {
      throw new Error('Unexpected migration baseline name.');
    }

    const baselineVersion = Number(baseline.baseline_version);

    if (!Number.isSafeInteger(baselineVersion) || baselineVersion !== 12) {
      throw new Error('The registered baseline version is invalid.');
    }

    const expectedBaselineChecksum =
      'b38a70d2c33130ad1417d8658805f6d690096c772fe103c42615ba66a99ddb09';

    if (baseline.checksum !== expectedBaselineChecksum) {
      throw new Error('The registered baseline checksum does not match.');
    }

    const appliedVersions = history.rows
      .filter((row) => row.is_baseline === false)
      .map((row) => {
        const match = /^(\d{3,})_[a-z0-9_-]+\.sql$/i.exec(
          row.migration_name
        );

        if (!match) {
          throw new Error(
            `Invalid migration name in history: ${row.migration_name}`
          );
        }

        const version = Number(match[1]);

        if (!Number.isSafeInteger(version) || version <= baselineVersion) {
          throw new Error(
            `Invalid migration version in history: ${row.migration_name}`
          );
        }

        if (!/^[a-f0-9]{64}$/.test(row.checksum)) {
          throw new Error(
            `Invalid checksum in migration history: ${row.migration_name}`
          );
        }

        return version;
      });

    const uniqueVersions = new Set(appliedVersions);

    if (uniqueVersions.size !== appliedVersions.length) {
      throw new Error(
        'Duplicate migration versions detected in migration history.'
      );
    }

    const existingMigration = history.rows.find(
      (row) => row.migration_name === migrationName
    );

    if (existingMigration) {
      if (existingMigration.checksum !== checksum) {
        throw new Error(
          `Migration ${migrationName} was already applied, but its checksum has changed.`
        );
      }


      await client.query('ROLLBACK');
      console.log(`Migration already applied: ${migrationName}`);
      return;
    }

    const currentVersion = Math.max(
      baselineVersion,
      ...appliedVersions
    );

    if (migrationVersion <= baselineVersion) {
      throw new Error(
        `Migration ${migrationName} is at or below the registered baseline version ${baselineVersion}.`
      );
    }

    if (appliedVersions.includes(migrationVersion)) {
      throw new Error(
        `Migration version ${migrationVersion} has already been used by another migration.`
      );
    }

    if (migrationVersion !== currentVersion + 1) {
      throw new Error(
        `Expected migration version ${currentVersion + 1}, but received ${migrationVersion}.`
      );
    }

    await client.query(sql);

    await client.query(
      `
        INSERT INTO public.schema_migrations (
          migration_name,
          checksum,
          baseline_version,
          is_baseline
        )
        VALUES ($1, $2, NULL, FALSE);
      `,
      [migrationName, checksum]
    );

    await client.query('COMMIT');

    console.log(`Migration completed successfully: ${migrationName}`);
    console.log(`Migration version: ${migrationVersion}`);
    console.log(`SHA-256: ${checksum}`);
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
