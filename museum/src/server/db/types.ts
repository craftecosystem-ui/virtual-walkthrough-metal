export type Param = string | number | null
export type Row = Record<string, unknown>

export interface Queryable {
  query<T = Row>(sql: string, params?: Param[]): Promise<T[]>
  one<T = Row>(sql: string, params?: Param[]): Promise<T | undefined>
  run(sql: string, params?: Param[]): Promise<number>
}

export interface Db extends Queryable {
  readonly dialect: 'postgres' | 'sqlite'
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export const parseJson = <T>(v: unknown): T => (typeof v === 'string' ? (JSON.parse(v) as T) : (v as T))

export const nowIso = () => new Date().toISOString()
