import 'server-only'
import { attachDatabasePool } from '@vercel/functions/db-connections'
import pg from 'pg'
import { databaseTls } from './tls'
import type { Db, Param, Queryable, Row } from './types'

pg.types.setTypeParser(20, (v) => Number(v))
pg.types.setTypeParser(1700, (v) => Number(v))
for (const oid of [1184, 1114]) {
  const parseDate = pg.types.getTypeParser(oid) as (v: string) => Date
  pg.types.setTypeParser(oid, (v) => {
    const d = parseDate(v)
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString() : v
  })
}

export interface PgOptions {
  connectionString: string
  ssl?: string
  caCert?: string
  max?: number
}

const STALE_RE = /Connection terminated unexpectedly|ECONNRESET|Client has encountered a connection error/i

const BROKEN_RE = /not queryable|EPIPE|ETIMEDOUT/i
const BROKEN_CODE_RE = /^(08...|57P0[1-3])$/

function isConnectionError(err: unknown): boolean {
  const e = err as { message?: unknown; code?: unknown } | null | undefined
  const message = String(e?.message ?? '')
  return STALE_RE.test(message) || BROKEN_RE.test(message) || BROKEN_CODE_RE.test(String(e?.code ?? ''))
}

const READ_RE = /^\s*(select|show|with)\b/i
const WRITE_RE = /\b(insert|update|delete|merge|into)\b|;\s*\S/i

const safeToRepeat = (sql: string) => READ_RE.test(sql) && !WRITE_RE.test(sql)

function wrap(client: pg.Pool | pg.PoolClient): Queryable {
  const once = (sql: string, params: Param[]) => (params.length ? client.query(sql, params) : client.query(sql))
  const exec = async (sql: string, params: Param[] = []) => {
    try {
      return await once(sql, params)
    } catch (err) {
      if (!(client instanceof pg.Pool) || !STALE_RE.test((err as Error).message ?? '') || !safeToRepeat(sql)) throw err
      return once(sql, params)
    }
  }
  return {
    query: async <T = Row>(sql: string, params?: Param[]) => (await exec(sql, params)).rows as T[],
    one: async <T = Row>(sql: string, params?: Param[]) => (await exec(sql, params)).rows[0] as T | undefined,
    run: async (sql: string, params?: Param[]) => (await exec(sql, params)).rowCount ?? 0,
  }
}

export class PostgresDb implements Db {
  readonly dialect = 'postgres' as const
  readonly pool: pg.Pool
  private readonly q: Queryable

  constructor(opts: PgOptions) {
    const tls = databaseTls(opts.connectionString, { ssl: opts.ssl, caCert: opts.caCert })
    this.pool = new pg.Pool({
      connectionString: tls.connectionString,
      ssl: tls.ssl,
      max: opts.max ?? 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
    })
    if (process.env.VERCEL) attachDatabasePool(this.pool)
    this.pool.on('error', (err) => console.error('[db] idle client error', err.message))
    this.q = wrap(this.pool)
  }

  query<T = Row>(sql: string, params?: Param[]) {
    return this.q.query<T>(sql, params)
  }
  one<T = Row>(sql: string, params?: Param[]) {
    return this.q.one<T>(sql, params)
  }
  run(sql: string, params?: Param[]) {
    return this.q.run(sql, params)
  }

  async tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T> {
    const client = await this.begin()
    let broken: Error | undefined
    try {
      const out = await fn(wrap(client))
      await client.query('COMMIT')
      return out
    } catch (err) {
      if (isConnectionError(err)) {
        broken = err as Error
      } else {
        await client.query('ROLLBACK').catch((rollbackErr: unknown) => {
          broken = rollbackErr instanceof Error ? rollbackErr : new Error(String(rollbackErr))
        })
      }
      throw err
    } finally {
      client.release(broken)
    }
  }

  private async begin(): Promise<pg.PoolClient> {
    for (let attempt = 1; ; attempt++) {
      let client: pg.PoolClient | undefined
      try {
        client = await this.pool.connect()
        await client.query('BEGIN')
        return client
      } catch (err) {
        client?.release(err instanceof Error ? err : true)
        if (attempt > 1 || !STALE_RE.test((err as Error | undefined)?.message ?? '')) throw err
      }
    }
  }

  async close() {
    await this.pool.end()
  }
}
