
import { config } from 'dotenv';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { getPool, closePool } from '../packages/shared/src/db/pool.ts';

config({ path: resolve(process.cwd(), '.env') });

const BASELINE_NAME = 'BASELINE_EXISTING_NEON_SCHEMA';
const BASELINE_VERSION = 12;

const REQUIRED_COLUMNS: Record<string, string[]> = {
  users: [
    'id', 'name', 'email', 'password_hash', 'role',
    'created_at', 'updated_at',
  ],
  categories: [
    'id', 'name', 'description', 'created_at',
  ],
  products: [
    'id', 'title', 'description', 'price', 'condition',
    'category_id', 'seller_id', 'status',
    'created_at', 'updated_at',
  ],
  product_images: [
    'id', 'product_id', 'image_url', 'public_id',
    'uploaded_by', 'created_at',
  ],
  product_workflows: [
    'id', 'product_id', 'event_type', 'message',
    'created_by', 'created_at', 'event_id',
  ],
  orders: [
    'id', 'buyer_id', 'product_id', 'amount',
    'status', 'expires_at', 'created_at', 'updated_at',
  ],
  payments: [
    'id', 'order_id', 'provider', 'amount', 'currency',
    'status', 'provider_reference', 'checkout_request_id',
    'created_at', 'updated_at',
  ],
  outbox_events: [
    'id', 'event_id', 'topic', 'message_key', 'payload',
    'status', 'attempts', 'last_error', 'created_at',
    'published_at', 'locked_at',
  ],
  seller_verifications: [
    'id', 'seller_id', 'verification_reference',
    'business_name', 'description', 'status',
    'reviewed_by', 'review_notes', 'submitted_at',
    'reviewed_at', 'updated_at',
  ],
};

async function main() {
  const pool = getPool();
  let client;

  try {
    client = await pool.connect();

    await client.query('BEGIN');

    // Serialize baseline registration.
    await client.query(
      'SELECT pg_advisory_xact_lock($1, $2)',
      [20261225, 12]
    );

    // Refuse to overwrite existing migration history.
    const existing = await client.query(`
      SELECT to_regclass('public.schema_migrations') AS tracking_table;
    `);

    if (existing.rows[0].tracking_table) {
      throw new Error(
        'schema_migrations already exists. Registration stopped.'
      );
    }

    // Read actual database columns.
    const columnResult = await client.query(`
      SELECT
        table_name,
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = ANY($1::text[])
      ORDER BY table_name, ordinal_position;
    `, [Object.keys(REQUIRED_COLUMNS)]);

    const existingColumns = new Map<string, Set<string>>();

    for (const row of columnResult.rows) {
      if (!existingColumns.has(row.table_name)) {
        existingColumns.set(row.table_name, new Set());
      }

      existingColumns.get(row.table_name)!.add(row.column_name);
    }

    const missingColumns: string[] = [];

    for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
      const actual = existingColumns.get(table);

      if (!actual) {
        missingColumns.push(`${table} (table missing)`);
        continue;
      }

      for (const column of columns) {
        if (!actual.has(column)) {
          missingColumns.push(`${table}.${column}`);
        }
      }
    }

    if (missingColumns.length > 0) {
      throw new Error(
        `Missing required schema objects: ${missingColumns.join(', ')}`
      );
    }

    // Read database constraints.
    const constraintResult = await client.query(`
      SELECT
        c.relname AS table_name,
        con.conname AS constraint_name,
        con.contype AS constraint_type,
        pg_get_constraintdef(con.oid) AS definition
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
      AND c.relname = ANY($1::text[])
      ORDER BY c.relname, con.conname;
    `, [Object.keys(REQUIRED_COLUMNS)]);

   const hasCheckConstraint = (
  tableName: string,
  requiredFragments: string[]
) =>
  constraintResult.rows.some(
    (row) =>
      row.table_name === tableName &&
      row.constraint_type === 'c' &&
      requiredFragments.every((fragment) =>
        row.definition.includes(fragment)
      )
  );

const requiredConstraintChecks = [
  {
    name: 'payments status constraint',
    table: 'payments',
    fragments: [
      'PENDING',
      'SUCCESS',
      'FAILED',
      'CANCELLED',
      'RECONCILIATION_REQUIRED',
    ],
  },
  {
    name: 'orders status constraint',
    table: 'orders',
    fragments: [
      'PENDING',
      'CONFIRMED',
      'CANCELLED',
      'COMPLETED',
      'EXPIRED',
    ],
  },
  {
    name: 'products status constraint',
    table: 'products',
    fragments: ['AVAILABLE', 'RESERVED', 'SOLD', 'REMOVED'],
  },
  {
    name: 'products condition constraint',
    table: 'products',
    fragments: ['NEW', 'USED'],
  },
  {
    name: 'seller_verifications status constraint',
    table: 'seller_verifications',
    fragments: ['PENDING', 'VERIFIED', 'REJECTED'],
  },
  {
    name: 'outbox_events status constraint',
    table: 'outbox_events',
    fragments: ['PENDING', 'PROCESSING', 'PUBLISHED'],
  },
  {
    name: 'users role constraint',
    table: 'users',
    fragments: ['USER', 'ADMIN'],
  },
];

for (const check of requiredConstraintChecks) {
  if (!hasCheckConstraint(check.table, check.fragments)) {
    throw new Error(
      `Baseline validation failed: ${check.name} is missing or incomplete.`
    );
  }
}



    // Read actual database indexes.
    const indexResult = await client.query(`
      SELECT tablename, indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      AND tablename = ANY($1::text[])
      ORDER BY tablename, indexname;
    `, [Object.keys(REQUIRED_COLUMNS)]);

    const indexes = indexResult.rows;

        const requiredIndexes = [
      {
        name: 'idx_payments_one_active_or_uncertain_per_order',
        table: 'payments',
        requiredDefinition: [
          'CREATE UNIQUE INDEX',
          'ON public.payments',
          'USING btree (order_id)',
          "WHERE (status = ANY (ARRAY['PENDING'::text, 'SUCCESS'::text, 'RECONCILIATION_REQUIRED'::text]))",
        ],
      },
      {
        name: 'idx_payments_one_success_per_order',
        table: 'payments',
        requiredDefinition: [
          'CREATE UNIQUE INDEX',
          'ON public.payments',
          'USING btree (order_id)',
          "WHERE (status = ANY (ARRAY['SUCCESS'::text, 'RECONCILIATION_REQUIRED'::text]))",
        ],
      },
      {
        name: 'idx_product_workflows_event_id',
        table: 'product_workflows',
        requiredDefinition: [
          'CREATE UNIQUE INDEX',
          'ON public.product_workflows',
          'USING btree (event_id)',
        ],
      },
    ];

    const missingIndexes = requiredIndexes.filter((required) => {
      const actual = indexes.find(
        (index) =>
          index.indexname === required.name &&
          index.tablename === required.table
      );

      if (!actual) return true;

      return !required.requiredDefinition.every((fragment) =>
        actual.indexdef.includes(fragment)
      );
    });

    if (missingIndexes.length > 0) {
      throw new Error(
        `Missing or incorrectly defined indexes: ${
          missingIndexes.map((index) => index.name).join(', ')
        }`
      );
    }

    // Create a deterministic fingerprint of the existing schema.
    const schemaSnapshot = {
      columns: columnResult.rows,
      constraints: constraintResult.rows,
      indexes,
    };

    const schemaFingerprint = createHash('sha256')
      .update(JSON.stringify(schemaSnapshot))
      .digest('hex');

    // Create migration-history table.
    await client.query(`
      CREATE TABLE public.schema_migrations (
        migration_name TEXT PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        baseline_version INTEGER,
        is_baseline BOOLEAN NOT NULL DEFAULT FALSE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT schema_migrations_checksum_check
          CHECK (checksum ~ '^[a-f0-9]{64}$'),

        CONSTRAINT schema_migrations_baseline_check
          CHECK (
            (is_baseline = TRUE AND baseline_version IS NOT NULL)
            OR
            (is_baseline = FALSE AND baseline_version IS NULL)
          )
      );
    `);

    // Record the existing database baseline.
    await client.query(`
      INSERT INTO public.schema_migrations (
        migration_name,
        checksum,
        baseline_version,
        is_baseline
      )
      VALUES ($1, $2, $3, TRUE);
    `, [
      BASELINE_NAME,
      schemaFingerprint,
      BASELINE_VERSION,
    ]);

    await client.query('COMMIT');

    console.log('Baseline registered successfully.');
    console.log(`Baseline: ${BASELINE_NAME}`);
    console.log(`Version: ${BASELINE_VERSION}`);
    console.log(`Schema fingerprint: ${schemaFingerprint}`);
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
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
  console.error('Baseline registration failed:', error);
  process.exitCode = 1;
});
