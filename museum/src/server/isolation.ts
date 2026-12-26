import 'server-only'
import { SITE } from '../site'

export type Env = Record<string, string | undefined>

export function databaseName(url: string): string {
  try { const u = new URL(url); return u.host ? `${decodeURIComponent(u.username)}@${u.host}${u.pathname}` : '' } catch { return '' }
}

export function isolationProblem(what: 'database' | 'media', target: string, prefix: string, env: Env, site: string = SITE.id): string | null {
  if (site !== 'metal') return `src/site.ts says this build is "${site}", not "metal"`
  if (env.USE_REMOTE) return 'USE_REMOTE is set. This museum never uses the shared production settings'
  if (!target) return null
  const flag = what === 'database' ? 'METAL_REMOTE_DB' : 'METAL_REMOTE_MEDIA'
  const name = what === 'database' ? databaseName(target) : target
  if (!env[flag]) return `${what === 'database' ? 'DATABASE_URL' : 'S3_BUCKET'} is set, but ${flag} is not. It may belong to another museum`
  if (!name || !env[flag].split(',').some((x) => x.trim() === name)) return `${flag} must name this museum's own ${what === 'database' ? 'database, as user@host/name' : 'bucket'}, and it names a different one`
  if (what === 'media' && !/^\/?metal[/-]/.test(`${prefix}/`)) return 'S3_PREFIX must start with "metal/", so files never land among another museum’s'
  return null
}

export function checkIsolation(what: 'database' | 'media', target: string, prefix = '') {
  const why = isolationProblem(what, target, prefix, process.env)
  if (why) throw new Error(`[metal] refusing to open the ${what}: ${why}.`)
}
