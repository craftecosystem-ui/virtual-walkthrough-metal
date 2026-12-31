import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { theRough } from '../../src/metal/engine/plain'
import { ROOFLESS, roofs } from '../../src/metal/engine/roofs'
import { AWNINGS, OVER } from '../../src/metal/engine/wet'
import { outline, polar } from '../../src/metal/world/outline'
import { LAYOUT, PLAN } from '../../src/metal/world/plan'

/** The rooms and ways that lie under the open sky, as they are built. Every other room of the plan is closed or lies under the great bell or the Lip: a new one is held to be dry until it is named here. */
const OPEN = ['crown', 'start', 'chain', 'lip-east', 'lip-west'], HIGH = [0.05, 0.6, 1.2, 1.62, 2.2, 2.6, 2.9]
/** Partly open: over the bridges and landings of the Lip the wall of the bell is cut away from 57.3 m on and its ceiling is 2.5 m high before that, and the gate reaches out from under the Lip at 64.8 m. */
const EDGE: Record<string, number> = { 'span-north': 56, 'span-south': 56, 'landing-west': 56, 'landing-east': 56, gate: 64 }
const trees = [theRough().places, roofs()].map((l) => new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(l, 3)), { indirect: true })), ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
/** What the map of heights holds over a spot, and so where a drop ends (rain.ts, `p.y<t`). A few millimetres beside it: a ray along the seam of two triangles meets neither. */
const top = (x: number, z: number) => { ray.origin.set(x + 0.0037, 130, z + 0.0023); return Math.max(...trees.map((t) => t.raycastFirst(ray, THREE.DoubleSide)?.point.y ?? -99)) }
/** The line of the wet floor as the picture reckons it, read as plain arithmetic. */
const over = new Function('p', `const {sin,cos,abs,sign,floor,min,max}=Math,atan=Math.atan2,length=(v)=>Math.hypot(v[0],v[1]),clamp=(v,a,b)=>min(max(v,a),b),mix=(a,b,k)=>a+(b-a)*k,degrees=(v)=>v*180/Math.PI,radians=(v)=>v*Math.PI/180,smoothstep=(a,b,v)=>{const k=clamp((v-a)/(b-a),0,1);return k*k*(3-2*k)};${OVER.replace(/^float over\(vec3 p\)\{/, '').replace(/\}\s*$/, '').replaceAll('p.xz', '[p.x,p.z]').replace(/\bfloat /g, 'let ')}`) as (p: { x: number; y: number; z: number }) => number

const spots = function* (id: string) {
  const r = LAYOUT.rooms.find((q) => q.id === id)!, o = outline(r.shape), b = o.box
  for (let x = b.x0 + 0.15; x < b.x1; x += 0.35) for (let z = b.z0 + 0.15; z < b.z1; z += 0.35) if (o.holds(x, z)) yield { x, z, y: typeof r.y === 'function' ? r.y(x, z) : r.y ?? 0, r: Math.hypot(x, z), h: r.h ?? (id in EDGE ? 2.45 : 3) }
}
test('no drop falls and no floor is wet in any closed room of the plan, at any height', () => {
  let rooms = 0
  for (const { id } of PLAN.rooms) {
    if (OPEN.includes(id)) continue; rooms++; let n = 0; const wet: string[] = []
    for (const s of spots(id)) { if (s.r > (EDGE[id] ?? Infinity)) continue; n++; const t = top(s.x, s.z); for (const h of HIGH) { if (h > s.h - 0.05) continue; const at = `${s.x.toFixed(2)}, ${s.z.toFixed(2)}, ${h} over the floor`; if (s.y + h > t) wet.push(`rain at ${at}`); if (over({ x: s.x, y: s.y + h, z: s.z }) > 0.01) wet.push(`wet at ${at}`) } }
    assert.ok(n > 5, `${id}: ${n} spots`); assert.equal(wet.length, 0, `${id}, ${wet.length} of ${n * HIGH.length}: ${wet.slice(0, 3).join('; ')}`)
  }
  assert.ok(rooms > 100, `${rooms}`)
})
test('the car of the gong is dry on its whole way up, and under the sky only in the crown', () => {
  for (let a = 0; a < 360; a += 15) for (let r = 0.2; r < 10.4; r += 0.8) { const [x, z] = polar([0, 0], r, a), t = top(x, z); assert.ok(Math.abs(t - PLAN.floors.crown) < 0.05, `${r}, ${a}: ${t}`) }
})
test('in the open it rains: the arrival, the chain, the crown and the whole of the Lip but its nine awnings', () => {
  assert.deepEqual([...ROOFLESS], ['crown'])
  for (const id of OPEN) { let n = 0, dry = 0; for (const s of spots(id)) { n++; const t = top(s.x, s.z); if (s.y + 1.62 < t || (id !== 'crown' && over({ x: s.x, y: s.y + 0.05, z: s.z }) < 0.99)) dry++ } assert.ok(n > 100); if (id === 'lip-west') assert.ok(dry / n < 0.35, `${id}: ${dry} of ${n}`); else assert.ok(dry / n < 0.03, `${id}: ${dry} of ${n}`) }
  for (const s of spots('crown')) assert.equal(over({ x: s.x, y: s.y, z: s.z }), 1)
})
test('before the doors of the four ways to the Lip it rains down to the floor from where the wall of the bell is cut away, and nowhere beside them', () => {
  for (const id of ['span-north', 'span-south', 'landing-west', 'landing-east']) {
    const b = outline(LAYOUT.rooms.find((r) => r.id === id)!.shape).box, mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, L = Math.hypot(mx, mz), aside = (s: { x: number; z: number }) => Math.abs(s.x * mz - s.z * mx) / L; let wet = 0, dry = 0
    for (const s of spots(id)) { if (aside(s) > 0.95) continue; const t = top(s.x, s.z), at = `${id}, ${s.r.toFixed(2)} m from the middle: ${t}`; if (s.r > 57.35) { wet++; assert.ok(Math.abs(t - s.y) < 0.05, at); assert.ok(over({ x: s.x, y: s.y, z: s.z }) > 0.1, at) } else if (s.r < 57.2) { dry++; assert.ok(t > s.y + 2.2, at) } }
    assert.ok(wet > 10 && dry > 10, `${id}: ${wet} spots under the sky, ${dry} under the bell`)
    /* and on through the door to the Lip, which leads off aslant from the two bridges: over the whole width of its floor */ const d = LAYOUT.doors.find((q) => (q.a === id && q.b.startsWith('lip-')) || (q.b === id && q.a.startsWith('lip-')))!, [p, q] = d.a === id ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; let through = 0
    for (let k = 0; k < l; k += 0.2) for (const u of [-1, -0.5, 0, 0.5, 1]) { const x = p[0] + ux * k - uz * u, z = p[1] + uz * k + ux * u, r = Math.hypot(x, z), t = top(x, z); if (r < 57.35 || r > 61.5) continue; through++; assert.ok(Math.abs(t - 15.4) < 0.05, `${id}, in its door, ${k.toFixed(1)} m on, ${u} m aside: ${t}`) } assert.ok(through > 50, `${id}: ${through}`)
    for (const r of [57.6, 58.5, 59.2]) for (const u of [-3.2, 3.2]) assert.ok(top((mx * r - mz * u) / L, (mz * r + mx * u) / L) > 15.9, `${id}, ${r} m from the middle, ${u} m beside the door the bell keeps the rain off`)
  }
})
test('under an awning goods and visitors stay dry, a step away they do not', () => {
  const { first, every, many, from, to, half } = AWNINGS
  for (let k = 0; k < many; k++) { const az = first + k * every, at = (r: number, u: number) => { const [x, z] = polar([0, 0], r, az), [a, b] = polar([0, 0], u, az + 90); return { x: x + a, z: z + b } }
    for (const r of [from + 0.3, (from + to) / 2, to - 0.3]) for (const u of [-half + 0.3, 0, half - 0.3]) { const q = at(r, u); for (const h of [0.02, 1, 2.1]) assert.ok(15.4 + h < top(q.x, q.z) && over({ ...q, y: 15.4 + h }) < 0.01, `stall ${k}, ${r}, ${u}, ${h}`) }
    for (const q of [at(from - 0.5, 0), at(63, half + 0.5)]) assert.ok(top(q.x, q.z) < 15.5 && over({ ...q, y: 15.42 }) > 0.99, `beside stall ${k}`) }
})
test('the outside of the bell is as wet as it was before its inside was made dry', () => {
  const was = (r: number, y: number) => { const mix = (a: number, b: number, k: number) => a + (b - a) * k, w = y < 13.2 ? 60 : y < 22 ? mix(60.3, 51, (y - 13.2) / 8.8) : y < 33 ? mix(51, 40, (y - 22) / 11) : y < 45 ? mix(40, 34.3, (y - 33) / 12) : y < 57 ? mix(34.3, 31, (y - 45) / 12) : mix(31, 25.4, Math.min((y - 57) / 7.8, 1)), k = Math.min(1, Math.max(0, (r - w + 0.6) / 1.1)); return y > 64.6 ? 1 : k * k * (3 - 2 * k) }
  for (const [y, r] of PLAN.profile) if (y > 15.5 && y < 67.2) for (const out of [0, 0.3, 1]) for (const az of [30, 90, 200, 300]) { const [x, z] = polar([0, 0], r + out, az); assert.ok(Math.abs(over({ x, y, z }) - was(r + out, y)) < 1e-9, `${y}, ${out} before the wall, ${az}`) }
})
