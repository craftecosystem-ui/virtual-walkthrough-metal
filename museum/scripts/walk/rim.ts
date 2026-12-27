// tsx --conditions=react-server scripts/walk/rim.ts <open|looked|whole> [every] [first]
// Runs, jumps, jumps slantwise and hops against every edge of a plan, and names each place where the net had to catch somebody. All edges in one row take hours: share them out, `10 0` to `10 9`.
import { FIRST, openOf, WHOLE } from '../../src/metal/world/plan'
import { LOOKED, PLAN, rim } from '../../tests/unit/metal-rim'
import { say } from '../../tests/unit/metal-robot'

const [which = 'open', every = '1', first = '0'] = process.argv.slice(2), parts = { open: FIRST, looked: openOf({ ...PLAN, finished: [...LOOKED] }), whole: WHOLE }, part = parts[which as keyof typeof parts]; if (!part) throw new Error(`no plan is called ${which}`)
const t = performance.now(), q = rim(part, { every: Number(every), first: Number(first) }); console.log(`${which}: ${q.edges} edges, ${q.tries} tries, ${q.tight} too tight to stand in, ${q.falls.length} caught by the net, ${((performance.now() - t) / 1000).toFixed(0)} s`)
for (const f of q.falls) console.log(`- ${f.how} ${f.degrees.toFixed(0)} from ${f.from}: nothing under ${say(f.at)}`)
if (q.falls.length) process.exitCode = 1
