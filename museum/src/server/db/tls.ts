import 'server-only'
import { X509Certificate } from 'node:crypto'
import type { ConnectionOptions } from 'node:tls'
import { SUPABASE_ROOT_CA_2021 } from './supabaseCa'

export type SslMode = 'disable' | 'require' | 'verify-full'

export interface DatabaseTls {
  connectionString: string
  mode: SslMode
  ssl: false | ConnectionOptions
}

export interface TlsSettings {
  ssl?: string
  caCert?: string
  roots?: readonly string[]
}

const SUPABASE_HOST_RE = /\.supabase\.(com|co)$/
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const PEM_RE = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g

const PG_TLS_PARAMS = ['ssl', 'sslrootcert', 'sslcert', 'sslkey']

function extraRoots(pem: string | undefined): string[] {
  const text = pem?.replace(/\\n/g, '\n').trim()
  if (!text) return []
  const blocks = text.match(PEM_RE) ?? []
  if (!blocks.length) throw new Error('DATABASE_CA_CERT holds no PEM certificate (-----BEGIN CERTIFICATE----- … -----END CERTIFICATE-----)')
  blocks.forEach((block, i) => {
    try {
      void new X509Certificate(block)
    } catch {
      throw new Error(`DATABASE_CA_CERT: certificate ${i + 1} of ${blocks.length} cannot be read`)
    }
  })
  return blocks
}

export function databaseTls(connectionString: string, settings: TlsSettings = {}): DatabaseTls {
  let url = connectionString
  let sslmode = ''
  let host = ''
  const u = URL.canParse(connectionString) ? new URL(connectionString) : undefined
  if (u) {
    const own = PG_TLS_PARAMS.find((k) => u.searchParams.has(k)) ?? (u.searchParams.get('sslnegotiation') === 'direct' ? 'sslnegotiation=direct' : undefined)
    if (own) throw new Error(`The database URL carries "${own}", which pg would use in place of the TLS settings decided in src/server/db/tls.ts: take it out, and set DATABASE_SSL or DATABASE_CA_CERT instead`)
    sslmode = (u.searchParams.get('sslmode') ?? '').toLowerCase()
    host = (u.searchParams.get('host') || u.hostname).toLowerCase().replace(/\.$/, '')
    for (const k of ['sslmode', 'uselibpqcompat']) u.searchParams.delete(k)
    url = u.toString()
  }
  const extra = extraRoots(settings.caCert)
  const supabase = SUPABASE_HOST_RE.test(host)

  const off: DatabaseTls = { connectionString: url, mode: 'disable', ssl: false }
  const encrypted: DatabaseTls = { connectionString: url, mode: 'require', ssl: { rejectUnauthorized: false } }
  const verified = (): DatabaseTls => ({
    connectionString: url,
    mode: 'verify-full',
    ssl: supabase || extra.length ? { rejectUnauthorized: true, ca: [...(settings.roots ?? [SUPABASE_ROOT_CA_2021]), ...extra] } : { rejectUnauthorized: true },
  })

  const explicit = settings.ssl?.trim().toLowerCase()
  if (explicit) {
    if (explicit === 'disable') return off
    if (explicit === 'require') return encrypted
    if (explicit === 'verify-full') return verified()
    throw new Error(`DATABASE_SSL must be disable, require or verify-full, not "${settings.ssl}"`)
  }
  if (sslmode === 'disable') return off
  if (sslmode === 'verify-full' || sslmode === 'verify-ca') return verified()
  if (supabase) return verified()
  if (LOCAL_HOSTS.has(host) || host.startsWith('/')) return sslmode ? encrypted : off
  return extra.length ? verified() : encrypted
}
