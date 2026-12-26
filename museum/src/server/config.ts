import 'server-only'
import path from 'node:path'

const env = process.env
const flag = (v: string | undefined) => v === '1' || v === 'true'
const ROOT = process.cwd()

const useRemote = flag(env.USE_REMOTE)
const pick = (name: string): string | undefined => (useRemote ? env[`REMOTE_${name}`] : undefined) || env[name] || undefined
const adminEmailEnv = pick('ADMIN_EMAIL')
const adminPasswordEnv = pick('ADMIN_PASSWORD')

export const config = {
  isProduction: env.NODE_ENV === 'production',
  isVercel: Boolean(env.VERCEL),
  useRemote,

  databaseUrl: pick('DATABASE_URL') ?? '',
  databaseSsl: env.DATABASE_SSL,
  databaseCaCert: env.DATABASE_CA_CERT,
  databasePoolMax: Number(env.DATABASE_POOL_MAX ?? (env.VERCEL ? 2 : 5)),
  dbPath: path.resolve(/* turbopackIgnore: true */ ROOT, env.DB_PATH ?? '.data/museum.sqlite'),

  s3Bucket: pick('S3_BUCKET') ?? '',
  s3Region: env.AWS_REGION ?? env.AWS_DEFAULT_REGION ?? 'us-east-1',
  s3Endpoint: env.S3_ENDPOINT ?? '',
  s3PublicBaseUrl: pick('S3_PUBLIC_BASE_URL') ?? '',
  s3Prefix: env.S3_PREFIX ?? '',
  mediaDir: path.resolve(/* turbopackIgnore: true */ ROOT, env.MEDIA_DIR ?? '.data/media'),

  cookieSecure: env.COOKIE_SECURE !== undefined ? flag(env.COOKIE_SECURE) : env.NODE_ENV === 'production',
  extraOrigins: (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((o) => {
      try {
        return new URL(o).host
      } catch {
        return o
      }
    }),

  adminEmail: (adminEmailEnv ?? 'admin@museum.local').trim().toLowerCase(),
  adminPassword: adminPasswordEnv ?? 'admin12345',
  adminFromEnv: Boolean(adminEmailEnv && adminPasswordEnv),
  masterAdminEmails: (pick('MASTER_ADMIN_EMAILS') ?? pick('MASTER_ADMIN_EMAIL') ?? adminEmailEnv ?? (env.NODE_ENV === 'production' ? '' : 'admin@museum.local'))
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.includes('@')),

  googleClientId: (env.GOOGLE_CLIENT_ID ?? '').trim(),

  maxUploadBytes: 500 * 1024 * 1024,
  sessionDays: 30,
}

export const API_VERSION = '1'
