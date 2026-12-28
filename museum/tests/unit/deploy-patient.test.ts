import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { patient, pause } from '../../scripts/deploy/patient.mjs'
import { chosen } from '../../scripts/deploy/skins.mjs'

const said = (status: number, headers: Record<string, string> = {}, body = '') => new Response(body, { status, headers })
test('used up questions are waited for until they are given anew; a real refusal is not', () => {
  const now = 1_000_000_000, reset = String(now / 1000 + 600)
  assert.equal(pause(said(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset }), '', now, 0), 605_000)
  assert.equal(pause(said(429, { 'retry-after': '30' }), '', now, 0), 35_000); assert.equal(pause(said(403), 'API rate limit exceeded for installation', now, 0), 65_000)
  assert.equal(pause(said(403, { 'x-ratelimit-remaining': '12' }), 'Resource not accessible', now, 0), 0); assert.equal(pause(said(404), 'rate limit', now, 0), 0)
})
test('the question is asked again after the wait, and not without end', async () => {
  let n = 0; const waits: number[] = [], wait = async (ms: number) => { waits.push(ms) }
  const r = await patient('x', undefined, { ask: async () => (++n < 3 ? said(403, {}, 'API rate limit exceeded') : said(200)), wait }); assert.equal(r.status, 200); assert.equal(waits.length, 2)
  n = 0; const no = await patient('x', undefined, { ask: async () => { n++; return said(429, { 'retry-after': '1' }) }, wait, most: 3 }); assert.equal(no.status, 429); assert.equal(n, 4)
})
test('earlier pictures: the largest and the newest of our branches', () => {
  const a = (id: number, size: number, branch = 'site/pack-6', expired = false) => ({ id, size_in_bytes: size, expired, workflow_run: { head_branch: branch } }), ours = ['site/pack-6', 'site/pack-7']
  assert.deepEqual(chosen([a(1, 900), a(2, 100, 'site/pack-7'), a(3, 5000, 'other'), a(4, 9999, 'site/pack-6', true)], ours), [1, 2]); assert.deepEqual(chosen([a(5, 7)], ours), [5]); assert.deepEqual(chosen([], ours), [])
})
test('a line that breaks off is tried three times more, any other fault not once more', { skip: process.platform === 'win32' }, () => {
  const tries = (says: string) => { const r = spawnSync('bash', ['scripts/deploy/patient.sh', 'bash', '-c', `echo "${says}" >&2; exit 1`], { encoding: 'utf8', env: { ...process.env, PATIENT_WAIT: '0' } }); assert.equal(r.status, 1); return r.stderr.split(says).length - 1 + (r.stderr.match(/broke off/g)?.length ?? 0) }
  assert.equal(tries('read tcp: connection reset by peer'), 4); assert.equal(tries('no such run'), 1)
})
