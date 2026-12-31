/**
 * The unit tests on several machines at once (.github/workflows/site.yml): each file of tests/unit goes to one machine, and at the end it is counted that every one has run, once.
 *   node scripts/tests/parts.mjs run 2/6 rows.jsonl     runs the second part of six and writes a row for every file that has run
 *   node scripts/tests/parts.mjs count 6 rows           reads rows/part-1.jsonl to rows/part-6.jsonl; red when a file is missing, ran twice or was cut off, or when there are fewer tests than LEAST
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** So many tests pass at least; with new tests it may be raised, never lowered to let a run through. */
export const LEAST = 1438
/** The files that take long, in seconds as measured; every other one counts as one second. They only say how the files are dealt out: a wrong number costs time and nothing else. */
export const LONG = { 'metal-shaft-doors': 330, 'metal-sight': 178, 'metal-blades': 150, 'metal-with-room': 149, 'metal-edges': 96, 'deploy-pieces': 36, 'metal-shut-doors': 33, 'metal-walk': 26, 'metal-publish': 16, 'metal-bare': 15, 'metal-held': 13, 'metal-the-hold': 12, 'metal-over': 9, 'metal-paper': 9, 'metal-weather': 9, 'metal-ride': 8, 'metal-languages': 8, 'deploy-carry': 8 }

/** No file may take longer, in seconds: one that never ends is cut off and named, and the others go on. The runner's own time limit does not end a file whose tests are done while a timer still runs. */
export const LIMIT = 540
/** The files that have run for too long, out of what `ps -eo pid=,etimes=,args=` says. The runner itself names many files, each of its processes one. */
export const overdue = (ps, limit = LIMIT) => ps.split('\n').flatMap((l) => { const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l), f = m?.[3].match(/tests\/unit\/[\w.-]+\.test\.ts/g); return f?.length === 1 && +m[2] > limit ? [{ pid: +m[1], file: path.basename(f[0]) }] : [] })

export const filesOf = (dir = 'tests/unit') => fs.readdirSync(dir).filter((f) => f.endsWith('.test.ts')).sort()
const weight = (f) => LONG[f.replace(/\.test\.ts$/, '')] ?? 1
/** The files dealt out to `n` machines, the longest first and each to the machine with the least to do. */
export function deal(files, n) {
  const l = Array.from({ length: n }, () => ({ s: 0, files: [] }))
  for (const f of [...files].sort((a, b) => weight(b) - weight(a) || (a < b ? -1 : 1))) { const to = l.reduce((a, b) => (b.s < a.s ? b : a)); to.s += weight(f); to.files.push(f) }
  return l.map((p) => p.files.sort())
}

/** What is wrong with the rows of all parts: an empty list when every file has run once, whole and without a failure, and there are enough tests. `parts` holds the text of each part, undefined where it is not there. */
export function wrongIn(files, parts, least = LEAST) {
  const wrong = [], ran = new Map(), sum = { tests: 0, passed: 0, failed: 0, cancelled: 0, skipped: 0 }
  parts.forEach((text, i) => {
    const rows = (text ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l)); if (!rows.length) wrong.push(`part ${i + 1} has no rows`)
    for (const r of rows) {
      ran.set(r.file, (ran.get(r.file) ?? 0) + 1); for (const k of Object.keys(sum)) sum[k] += r[k]
      if (r.failed || r.cancelled) wrong.push(`${r.file}: ${r.failed} failed, ${r.cancelled} cut off`); if (!(r.passed + r.skipped)) wrong.push(`${r.file}: no test in it has run`)
    }
  })
  for (const f of files) if (!ran.has(f)) wrong.push(`${f} has not run`)
  for (const [f, n] of ran) { if (n > 1) wrong.push(`${f} ran ${n} times`); if (!files.includes(f)) wrong.push(`${f} is not among the files`) }
  if (sum.passed < least) wrong.push(`${sum.passed} tests passed, at least ${least} have to`)
  return { wrong, sum, files: ran.size }
}

const [, me, what, of, at] = process.argv
if (me && import.meta.url === pathToFileURL(path.resolve(me)).href) {
  if (what === 'run') {
    const [i, n] = of.split('/').map(Number), files = deal(filesOf(), n)[i - 1]; console.log(`part ${of}: ${files.length} files`)
    const r = spawn(process.execPath, ['--import', 'tsx', '--conditions=react-server', '--test', '--test-reporter=spec', '--test-reporter-destination=stdout', `--test-reporter=${new URL('rows.mjs', import.meta.url).href}`, `--test-reporter-destination=${at}`, ...files.map((f) => `tests/unit/${f}`)], { stdio: 'inherit' })
    const look = setInterval(() => { for (const { pid, file } of overdue(spawnSync('ps', ['-eo', 'pid=,etimes=,args='], { encoding: 'utf8' }).stdout ?? '')) { console.log(`::error::${file} has not ended after ${LIMIT} seconds and is cut off`); try { process.kill(pid, 'SIGKILL') } catch { /* it has just ended */ } } }, 5000)
    const status = await new Promise((ok) => r.on('close', (k) => ok(k ?? 1)).on('error', () => ok(1))); clearInterval(look); process.exit(status)
  }
  if (what === 'count') {
    const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : undefined), parts = Array.from({ length: Number(of) }, (_, i) => read(path.join(at, `part-${i + 1}.jsonl`))), all = filesOf(), { wrong, sum, files } = wrongIn(all, parts)
    console.log(`${files} of ${all.length} files, ${sum.tests} tests: ${sum.passed} passed, ${sum.failed} failed, ${sum.cancelled} cut off, ${sum.skipped} skipped`)
    const slow = parts.flatMap((t) => (t ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l))).sort((a, b) => b.seconds - a.seconds).slice(0, 12); console.log(`the longest: ${slow.map((r) => `${r.file.replace('.test.ts', '')} ${Math.round(r.seconds)} s`).join(', ')}`)
    for (const w of wrong) console.log(`::error::${w}`)
    process.exit(wrong.length ? 1 : 0)
  }
  console.error(`usage: ${path.basename(fileURLToPath(import.meta.url))} run <part>/<parts> <rows> | count <parts> <folder>`); process.exit(2)
}
