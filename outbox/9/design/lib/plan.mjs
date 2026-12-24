/**
 * Test, score and draw a plan:  node plan.mjs <my-plan.mjs> [--out folder] [--against other-plan.mjs …]
 * The module exports `plan` (its form is described in plan-lib.mjs). Run from the project's folder: sharp is taken from there.
 * This draws a plain, correct sheet to think with. The final sheet deserves its own script on top of draw-lib.mjs.
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import * as K from './draw-lib.mjs'
import { inside, score, strip, table, verify } from './plan-lib.mjs'
const argv = process.argv.slice(2), outAt = argv.indexOf('--out'), out = outAt >= 0 ? argv.splice(outAt, 2)[1] : 'plan-out', vs = argv.indexOf('--against'), others = vs >= 0 ? argv.splice(vs).slice(1) : [], load = async (f) => (await import(pathToFileURL(path.resolve(f)).href)).plan
if (!argv[0]) { console.log('node plan.mjs <my-plan.mjs> [--out folder] [--against other-plan.mjs …]'); process.exit(2) }
const plan = await load(argv[0]), bad = verify(plan, plan.rules), all = [...(await Promise.all(others.map(load))), plan].map(score)
console.log(bad.length ? `${bad.length} to put right:\n- ${bad.join('\n- ')}` : 'The plan holds.'); console.log('\n' + table(all))
const P = plan.voids.flatMap((v) => v.poly), m = 14, x0 = Math.min(...P.map((p) => p[0])) - m, x1 = Math.max(...P.map((p) => p[0])) + m, z0 = Math.min(...P.map((p) => p[1])) - m, z1 = Math.max(...P.map((p) => p[1])) + m, k = 2400 / Math.max(x1 - x0, z1 - z0), W = (x1 - x0) * k, H = (z1 - z0) * k + 160, u = Math.min(W, H) / 1000
const v = K.view(k, x0, z0), shape = (q) => v.d(q.poly) + (q.hole ? v.d(q.hole) : ''), ways = plan.doors.map((d) => v.d(strip(d.p, d.q, d.w)))
/** Words go where there is most room round them. */
const seat = (q) => { let best = [q.poly[0], -1]; const X = q.poly.map((p) => p[0]), Z = q.poly.map((p) => p[1]), a = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const p = [a[0] + ((a[1] - a[0]) * i) / 24, a[2] + ((a[3] - a[2]) * j) / 24]; if (!inside(q.poly, ...p) || (q.hole && inside(q.hole, ...p))) continue; let r = 1e9; for (const o of [q.poly, q.hole ?? []]) for (const c of o) r = Math.min(r, Math.hypot((c[0] - p[0]) * 0.6, c[1] - p[1])); for (const s of plan.solids ?? []) if (inside(s, ...p)) r = -1; if (r > best[1]) best = [p, r] } return best[0] }
const named = plan.voids.filter((q, i, l) => l.findIndex((o) => o.name === q.name) === i), names = (size) => named.map((q) => { const w = q.name.split(' '), l = w.length > 2 ? [w.slice(0, Math.ceil(w.length / 2)).join(' '), w.slice(Math.ceil(w.length / 2)).join(' ')] : [q.name], p = q.label ?? seat(q); return l.map((s, i) => v.text(p, s, size, { halo: '#f6f0e3', dy: (i - (l.length - 1) / 2) * size + size * 0.3 })).join('') }).join('')
const foot = K.scaleBar(40 * u, H - 40 * u, k, [0, 5, 10, 20, 30], 20 * u) + `<g transform="translate(${W - 70 * u} ${H - 75 * u}) scale(.8)">${K.northArrow(0, 0, 40 * u)}</g>`
const walls = `<path d="${plan.voids.map(shape).join('')}" fill="none" stroke="${K.INK}" stroke-width="${3 * u}"/>${ways.map((d) => `<path d="${d}" fill="${K.ROOFED}"/>`).join('')}`, solids = v.paths(plan.solids ?? [], { fill: K.INK })
await K.save(path.join(out, 'plan'), W, H, K.poche([...plan.voids.map(shape), ...ways], k * Math.min(1, (x1 - x0) / 120)) + plan.voids.map((q) => `<path fill-rule="evenodd" d="${shape(q)}" fill="${q.h ? K.ROOFED : K.FLOOR}"/>`).join('') + walls + v.paths(plan.water ?? [], { fill: K.WATER, stroke: K.INK, strokeWidth: 2 * u }) + solids + plan.voids.filter((q) => !q.h).map((q) => K.shade(v, q.poly, [3, 3], { opacity: 0.14 })).join('') + v.circles((plan.stands ?? []).map((s) => [s.x, s.z]), 0.5, { fill: '#7b3b24' }) + (plan.route ? v.line(plan.route, { stroke: K.RED, strokeWidth: 2.4 * u, strokeDasharray: `${10 * u} ${6 * u}` }) : '') + names(15 * u) + foot, 1800)
const d = plan.voids.map(shape).join('') + ways.join('')
await K.save(path.join(out, 'map'), W, H - 160, `<defs><pattern id="r" width="${22 * u}" height="${22 * u}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="100%" height="100%" fill="#d9cbb6"/><path d="M0 0H${22 * u}" stroke="#a8917a" stroke-width="${3 * u}" opacity=".5"/></pattern></defs><rect width="100%" height="100%" fill="url(#r)"/><path d="${d}" fill="#4d443b" stroke="#4d443b" stroke-width="${9 * u}" stroke-linejoin="round"/>` + ways.map((q) => `<path d="${q}" fill="#fdf9f1"/>`).join('') + plan.voids.map((q) => `<path fill-rule="evenodd" d="${shape(q)}" fill="${q.h ? '#fdf9f1' : '#fff4e2'}"/>`).join('') + v.paths(plan.water ?? [], { fill: '#a9cdd4' }) + v.paths(plan.solids ?? [], { fill: '#93836f' }) + names(20 * u), 1200)
process.exitCode = bad.length ? 1 : 0
