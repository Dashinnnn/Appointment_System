import 'dotenv/config'
import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { pool } from '../config/database.js'

const migrationDir = fileURLToPath(new URL('../../database/migrations/', import.meta.url))
await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')
for (const name of (await readdir(migrationDir)).filter((entry) => entry.endsWith('.sql')).sort()) {
  const { rowCount } = await pool.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name])
  if (rowCount) continue
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(await readFile(path.join(migrationDir, name), 'utf8'))
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name])
    await client.query('COMMIT')
    console.log(`Applied migration ${name}`)
  } catch (error) { await client.query('ROLLBACK'); throw error } finally { client.release() }
}
await pool.end()
