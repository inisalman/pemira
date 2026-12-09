import { Pool } from 'pg'

/**
 * Shared pool for migration/seed tooling and server services.
 * Pool maximum is 5 connections per SDD section 11 (app budget alongside
 * PostgreSQL max_connections 20). Never create a pool per request.
 */

let pool: Pool | null = null

export function getPool(databaseUrl?: string): Pool {
  if (!pool) {
    const url = databaseUrl ?? process.env.DATABASE_URL ?? process.env.NUXT_DATABASE_URL
    if (!url) {
      throw new Error('Missing DATABASE_URL (or NUXT_DATABASE_URL) for database connection')
    }
    const rawMax = Number(process.env.PG_POOL_MAX ?? '5')
    const max = Number.isInteger(rawMax) && rawMax >= 1 && rawMax <= 20 ? rawMax : 5
    pool = new Pool({
      connectionString: url,
      max,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    })
    pool.on('error', (err) => {
      console.error('[db] unexpected idle client error:', err.message)
    })
  }
  return pool
}

/** Close the shared pool (used by tests and CLI tools on exit). */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end()
    pool = null
  }
}
