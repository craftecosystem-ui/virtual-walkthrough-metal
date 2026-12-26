import fs from 'node:fs'

for (const f of ['.env.local', '.env']) if (fs.existsSync(f)) process.loadEnvFile(f)

const env = process.env
const remote = env.USE_REMOTE === '1' || env.USE_REMOTE === 'true'
const direct = env.DIRECT_DATABASE_URL || (remote ? env.REMOTE_DIRECT_DATABASE_URL : undefined)
if (direct) {
  env.DATABASE_URL = direct
  if (remote) env.REMOTE_DATABASE_URL = direct
}

const { getDb, migratePostgres } = await import('../src/server/db')
const { services } = await import('../src/server/services')
const { SITE } = await import('../src/site')

const schemaOnly = process.argv.includes('--schema-only')
const db = getDb()
await migratePostgres(db)
if (!schemaOnly) await services()
const row = await db.one<{ n: number }>('SELECT COUNT(*) AS n FROM content_items ci JOIN exhibitions e ON e.id = ci.exhibition_id WHERE e.site = $1', [SITE.id])
const staff = await db.one<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE role <> 'visitor'")
console.log(`[db:migrate] ${db.dialect} ready (site ${SITE.id}): ${Number(row?.n ?? 0)} content items, ${Number(staff?.n ?? 0)} staff account(s)`)
await db.close()
