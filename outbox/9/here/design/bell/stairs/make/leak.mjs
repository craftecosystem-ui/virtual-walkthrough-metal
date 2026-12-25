import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const here = path.dirname(new URL(import.meta.url).pathname.slice(1)), src = path.join(here, '../../room-check-next.mjs')
let t = fs.readFileSync(src, 'utf8')
const swap = (a, b) => { if (t.split(a).length !== 2) throw new Error(`not once: ${a}`); t = t.replace(a, () => b) }
swap("new URL('./plan.json', import.meta.url)", `new URL(${JSON.stringify(pathToFileURL(path.join(here, '../../plan.json')).href)})`)
swap("fs.writeFileSync(path.join(dir, 'check.txt'), text + '\\n'); ", '')
swap('gone++; if (d[1]', 'gone++; tell(e, d); if (d[1]')
swap('const see = []\n', `const see = []
const owner = (k) => { let n = k; for (const p of still) { if (n < p.index.length / 3) return [p.name || p.mesh, n]; n -= p.index.length / 3 } }
const tell = (e, d) => { const r = (v, n = 5) => [...v].map((x) => Number(x.toFixed(n)))
  console.log('look from', r(e), 'to', r(d))
  for (const w of ways) { const v = d[0] * w.n[0] + d[2] * w.n[1], k = ((w.c[0] - e[0]) * w.n[0] + (w.c[2] - e[2]) * w.n[1]) / v, a = (e[0] + d[0] * k - w.c[0]) * w.u[0] + (e[2] + d[2] * k - w.c[2]) * w.u[1], y = e[1] + d[1] * k
    if (k > 0 && Math.abs(a) < 3) console.log('  door plane after', k.toFixed(3), 'm: across', a.toFixed(5), 'up', (y - w.c[1]).toFixed(5), 'outline', JSON.stringify(w.shape.map(([p, q]) => [Number(p.toFixed(3)), Number((q - w.c[1]).toFixed(3))]))) }
  const D = new THREE.Vector3(...d), S = new THREE.Vector3(0, 1, 0).cross(D).normalize(), U2 = new THREE.Vector3().crossVectors(D, S)
  for (const m of [1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 5e-3]) { const seen = {}; let miss = 0
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = D.clone().addScaledVector(S, m * Math.cos(a)).addScaledVector(U2, m * Math.sin(a)).normalize().toArray(), h = cast(e, q); if (!h) { miss++; continue } const [n, f3] = owner(h.faceIndex), key = n + ' #' + f3 + ' at ' + h.distance.toFixed(4); seen[key] = (seen[key] ?? 0) + 1 }
    console.log('  spread', m, 'out', miss, 'of 16;', Object.entries(seen).map(([k, c]) => k + ' x' + c).join(' | ')) }
  const near = []; for (let i = 0; i < P3.length; i += 9) { const v = [0, 3, 6].map((j) => new THREE.Vector3(P3[i + j] - e[0], P3[i + j + 1] - e[1], P3[i + j + 2] - e[2])), c = v.map((p) => [p.dot(S), p.dot(U2), p.dot(D)]); if (c.every((p) => p[2] < 0)) continue
    let m = 1e9, at = 0, in_ = false; for (let j = 0; j < 3; j++) { const a = c[j], b = c[(j + 1) % 3], x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, k = l ? Math.min(1, Math.max(0, -(a[0] * x + a[1] * y) / l)) : 0, q = Math.hypot(a[0] + k * x, a[1] + k * y); if (q < m) { m = q; at = a[2] + k * (b[2] - a[2]) } if (a[1] > 0 !== b[1] > 0 && a[0] - (a[1] * x) / y > 0) in_ = !in_ }
    if (at > 0) near.push([m, at, in_, ...owner(i / 9), [0, 3, 6].map((j) => r([P3[i + j], P3[i + j + 1], P3[i + j + 2]]))]) }
  near.sort((a, b) => a[0] - b[0]); for (const q of near.slice(0, 8)) console.log('  edge', (q[0] * 1000).toFixed(6), 'mm off at', q[1].toFixed(4), 'm', q[2] ? 'inside' : 'outside', q[3], '#' + q[4], JSON.stringify(q[5])) }
`)
if (process.argv[3] === 'dense') { swap('const M = 420,', 'const M = 30000,'); swap("const tell = (e, d) => {", "let told = 0; const tell = (e, d) => { if (++told > 4) return;"); swap('sum += l; lit++ }', "sum += l; lit++ }\nconsole.log('looks that go out:', told, 'of', shot)") }
const out = path.join(here, '../shapes/leak-run.mjs')
fs.writeFileSync(out, t)
await import(pathToFileURL(out).href)
