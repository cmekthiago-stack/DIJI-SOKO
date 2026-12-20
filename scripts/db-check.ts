import 'dotenv/config';
import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';

neonConfig.webSocketConstructor = ws;

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.on('error', (err: Error) => console.error('pool error:', err.message));
  const client = await pool.connect();

  client.on('error', (e) => console.error('client error:', e.message));

  console.log('connected:', (await client.query('select now() as now')).rows[0]);

  client.release();
  await pool.end();
}

main().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
