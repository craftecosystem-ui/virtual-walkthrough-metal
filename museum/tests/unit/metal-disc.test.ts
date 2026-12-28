import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

type V = [number, number, number]
const text = readFileSync('src/metal/engine/metal.ts', 'utf8'), R = 0.75, C: V = [0, 4, 0]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], one = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }, plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const ggx = (a: number, nh: number) => { const a2 = a * a, d = nh * nh * (a2 - 1) + 1; return a2 / (Math.PI * d * d) }, seen = (a: number, nl: number, nv: number) => { const k = a * 0.5 + 0.0005; return 0.25 / ((nl * (1 - k) + k) * (nv * (1 - k) + k)) }
/** The lamp cut into small pieces, each a lamp of its own: what a surface truly mirrors of it. */
const whole = (p: V, n: V, v: V, rough: number) => { let sum = 0, k = 0; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const x = (i * R) / 40, z = (j * R) / 40; if (x * x + z * z > R * R) continue; k++; const d: V = [x - p[0], C[1] - p[1], z - p[2]], q = dot(d, d), l = one(d), nl = dot(n, l); if (nl > 0) sum += (nl * l[1] * ggx(rough * rough, dot(n, one(plus(l, v)))) * seen(rough * rough, nl, dot(n, v))) / q } return (sum * Math.PI * R * R) / k }
const wide = Number(text.match(/r\*r\*r\*r\+(\.\d+)\*uDisc\.w\*uDisc\.w\/d2/)![1])
const spread = (p: V, n: V, v: V, rough: number) => { const d: V = [C[0] - p[0], C[1] - p[1], C[2] - p[2]], q = dot(d, d), l = one(d), nl = dot(n, l); return nl <= 0 ? 0 : Math.PI * R * R * (l[1] / q) * nl * ggx(Math.min(1, Math.sqrt(rough ** 4 + (wide * R * R) / q)), dot(n, one(plus(l, v)))) * seen(Math.sqrt(rough ** 4 + (wide * R * R) / q), nl, dot(n, v)) }

test('a rough surface mirrors the round lamp as much as the whole lamp gives, seen flat or steep', () => {
  for (const n of [[0, 1, 0], [0, 0.7, 0.7], [0.3, 0.8, 0.5]] as V[]) for (const p of [[0, 0, 0.2], [0.8, 0, 0.3]] as V[]) for (const up of [6, 20, 45]) for (const rough of [0.5, 0.7, 0.86]) {
    const a = (up * Math.PI) / 180, v: V = [0, Math.sin(a), Math.cos(a)], m = one(n), t = whole(p, m, v, rough), s = spread(p, m, v, rough); assert.ok(Math.abs(s / t - 1) < 0.16, `${n} ${p} ${up} ${rough}: ${s} for ${t}`)
  }
})
test('the mirrored lamp and the spread one share the work, in rooms and on works', () => {
  assert.equal(text.match(/disc\((?:vP,r|p,R),rough\*rough\)\*\(1\.-dull\(rough\)\)/g)?.length, 2); assert.equal(text.match(/[^d ]\w*\+?=discSpread\(/g)?.length, 2); assert.match(text, /seen\(a,nl,nv\)\*dull\(r\)/)
})
test('the floor shows no burnt white image of the round lamp, and all that stands on it still mirrors the lamp', () => {
  const m = text.match(/L\+=disc\(vP,r,rough\*rough\)\*\(1\.-dull\(rough\)\)\*\(N\.y>(\.\d+)&&vP\.y<(\.\d+)\?0\.:1\.\);/); assert.ok(m)
  const share = (up: number, y: number) => (up > Number(m[1]) && y < Number(m[2]) ? 0 : 1); assert.equal(share(1, 0), 0); assert.equal(share(1, 0.007), 0, 'the gold line let into the floor'); assert.equal(share(1, 0.12), 1, 'a step of the stand'); assert.equal(share(0, 0), 1, 'the foot of a wall')
})
