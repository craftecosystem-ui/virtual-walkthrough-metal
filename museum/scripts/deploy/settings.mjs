/**
 * The museum's settings, kept the same in every place that needs them. Prints names only, never a value.
 *
 *   node scripts/deploy/settings.mjs            .env.local → AWS Parameter Store, GitHub secrets, Vercel production
 *   node scripts/deploy/settings.mjs --check    says which names are missing where; changes nothing
 *   node scripts/deploy/settings.mjs NAME ...   only these names
 *
 * .env.local holds the live values as LIVE_<NAME>, which the app never reads, so a local run cannot open the live
 * database or bucket by accident. Needs the aws, gh and vercel command lines signed in, and the folder linked
 * to the Vercel project of this museum (npx vercel link; its root directory is `museum`). Run it in museum/. Another museum's folder is refused.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const PATH = '/iit/virtual-walkthrough-metal/', REPO = 'craftecosystem-ui/virtual-walkthrough-metal', REGION = 'ap-south-1'
/** name → where it goes besides Parameter Store: v = the running site, g = GitHub Actions. `plain` may be read by anyone. */
const WHERE = {
  DATABASE_URL: 'v', DIRECT_DATABASE_URL: 'g', METAL_REMOTE_DB: 'vg', S3_BUCKET: 'vg', S3_PUBLIC_BASE_URL: 'vg', S3_PREFIX: 'vg', METAL_REMOTE_MEDIA: 'v',
  AWS_REGION: 'vg', AWS_ACCESS_KEY_ID: 'vg', AWS_SECRET_ACCESS_KEY: 'vg', MASTER_ADMIN_EMAILS: 'v', GOOGLE_CLIENT_ID: 'v', GOOGLE_CLIENT_SECRET: 'v',
  NEXT_PUBLIC_SITE_URL: 'v', NEXT_PUBLIC_SUPABASE_URL: 'v', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'v', LIVE_TOKEN_SECRET: 'v', CRON_SECRET: 'v',
  SUTRADHAR_URL: 'v', NEXT_PUBLIC_SUTRADHAR_ORIGIN: 'v', SUTRADHAR_VALUES: 'v', SUTRADHAR_PREVIEW_SECRET: 'v',
  VERCEL_DEPLOY_HOOK_URL: 'g', VERCEL_ORG_ID: 'g', VERCEL_PROJECT_ID: 'g', ELEVENLABS_API_KEY: 'g',
  STRIPE_SECRET_KEY: 'v', STRIPE_WEBHOOK_SECRET: 'v', RAZORPAY_KEY_ID: 'v', RAZORPAY_KEY_SECRET: 'v', RAZORPAY_WEBHOOK_SECRET: 'v', PAYPAL_CLIENT_ID: 'v', PAYPAL_CLIENT_SECRET: 'v', PAYPAL_WEBHOOK_ID: 'v', PAYPAL_ENV: 'v',
}
/** Read while the site is built, and no secrets. As a sensitive value `vercel pull` would hand a build outside Vercel a placeholder. */
const atBuild = (n) => n.startsWith('NEXT_PUBLIC_') || n === 'SUTRADHAR_URL'
const args = process.argv.slice(2), check = args.includes('--check'), only = args.filter((a) => !a.startsWith('-'))
const read = (f) => Object.fromEntries(fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^(["'])(.*)\1$/, '$2')] }))
const local = read('.env.local'), value = (n) => local[`LIVE_${n}`] || local[n] || ''
const env = { ...process.env, MSYS_NO_PATHCONV: '1' }
const run = (cmd, a, input) => { const r = spawnSync(cmd, a, { input, env, encoding: 'utf8', shell: cmd === 'vercel' && process.platform === 'win32' }); if (r.status !== 0) throw new Error(`${cmd} failed for a setting: ${(r.stderr || '').split('\n').filter((l) => /error|denied|invalid/i.test(l)).slice(0, 2).join(' ') || r.status}`); return r.stdout }

// a folder copied from another museum brings that museum's link and values along: nothing is sent then
const wrong = []
if (JSON.parse(fs.readFileSync('package.json', 'utf8')).name !== 'virtual-walkthrough-metal') wrong.push('this is not the folder of the museum of metal')
if (value('S3_PREFIX') && !value('S3_PREFIX').startsWith('metal/')) wrong.push('S3_PREFIX does not begin with metal/')
if (/carved-mountain|clay|hand-?block/i.test(value('NEXT_PUBLIC_SITE_URL'))) wrong.push('NEXT_PUBLIC_SITE_URL is the address of another museum')
if (wrong.length) { console.error(`STOPPED, nothing was sent: ${wrong.join('; ')}`); process.exit(1) }

const names = Object.keys(WHERE).filter((n) => !only.length || only.includes(n))
if (check) {
  const ssm = new Set(JSON.parse(execFileSync('aws', ['ssm', 'describe-parameters', '--region', REGION, '--parameter-filters', `Key=Path,Values=${PATH.slice(0, -1)}`, '--query', 'Parameters[].Name', '--output', 'json'], { env, encoding: 'utf8' })).map((n) => n.slice(PATH.length)))
  const gh = new Set(run('gh', ['secret', 'list', '-R', REPO]).split('\n').map((l) => l.split(/\s/)[0]))
  const vc = new Set(run('vercel', ['env', 'ls', 'production']).split('\n').map((l) => l.trim().split(/\s/)[0]))
  for (const n of names) { const no = [!value(n) && '.env.local', !ssm.has(n) && 'Parameter Store', WHERE[n].includes('g') && !gh.has(n) && 'GitHub', WHERE[n].includes('v') && !vc.has(n) && 'Vercel'].filter(Boolean); console.log(no.length ? `missing  ${n}: ${no.join(', ')}` : `ok       ${n}`) }
  process.exit(0)
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-')), file = path.join(tmp, 'v.json')
try {
  for (const n of names) {
    const v = value(n); if (!v) { console.log(`skipped  ${n}: no value in .env.local`); continue }
    fs.writeFileSync(file, JSON.stringify({ Name: PATH + n, Value: v, Type: 'SecureString', Overwrite: true }), { mode: 0o600 })
    run('aws', ['ssm', 'put-parameter', '--region', REGION, '--cli-input-json', `file://${file.replace(/\\/g, '/')}`])
    if (WHERE[n].includes('g')) run('gh', ['secret', 'set', n, '-R', REPO], v)
    if (WHERE[n].includes('v')) run('vercel', ['env', 'add', n, 'production', '--force', ...(atBuild(n) ? ['--no-sensitive'] : ['--sensitive'])], v)
    console.log(`set      ${n}: Parameter Store${WHERE[n].includes('g') ? ', GitHub' : ''}${WHERE[n].includes('v') ? ', Vercel' : ''}`)
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }) }
