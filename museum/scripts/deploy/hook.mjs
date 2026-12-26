/** Once: a Vercel deploy hook for this project (its address can start a build of `main` and nothing else), kept in .env.local. */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
const id = JSON.parse(fs.readFileSync('.vercel/project.json', 'utf8')).projectId
const api = (...a) => { const r = spawnSync('vercel', ['api', ...a], { encoding: 'utf8', shell: process.platform === 'win32' }), s = r.stdout ?? ''; try { return JSON.parse(s.slice(s.indexOf('{'))) } catch { return { error: { message: (r.stderr || s).split('\n').filter((l) => /error/i.test(l))[0] } } } }
let p = api(`/v9/projects/${id}`)
if (!(p.link?.deployHooks ?? []).length) { const r = api(`/v2/projects/${id}/deploy-hooks`, '-X', 'POST', '-f', 'name=github', '-f', 'ref=main'); if (r.error) console.log('refused:', r.error.message); p = api(`/v9/projects/${id}`) }
const url = p.link?.deployHooks?.[0]?.url
console.log({ project: p.name, framework: p.framework, node: p.nodeVersion, branch: p.link?.productionBranch, protection: p.ssoProtection, hook: !!url })
if (url && !/^LIVE_VERCEL_DEPLOY_HOOK_URL=/m.test(fs.readFileSync('.env.local', 'utf8'))) fs.appendFileSync('.env.local', `LIVE_VERCEL_DEPLOY_HOOK_URL=${url}\n`)
