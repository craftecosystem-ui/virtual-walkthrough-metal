import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { wideOf } from '../../src/metal/engine/panes'
import { below, mirrors, OPENED, POLISH, SHARE } from '../../src/metal/engine/polish'
import { FLOORS, GONG, POST, THE_GONG, zoneOf } from '../../src/metal/world/plan'

const GONG_R = 7.6

const eye = () => { const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 14000); c.position.set(3, 1.62, 5); c.lookAt(1, 0.9, -2); c.updateMatrixWorld(true); return c }
const seen = (c: THREE.PerspectiveCamera, p: THREE.Vector3) => { const q = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); return { x: q.x / q.w, y: q.y / q.w, z: q.z / q.w } }

test('a thing stands in the mirrored picture where its reflection stands in the picture, turned left to right', () => {
  const c = eye(), m = below(c, 0, new THREE.PerspectiveCamera())
  for (const p of [[0, 1, -3], [2, 2.4, -1], [-1, 0.2, 0]]) { const a = seen(c, new THREE.Vector3(p[0], -p[1], p[2])), b = seen(m, new THREE.Vector3(...p)); assert.ok(Math.abs(a.x + b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6, JSON.stringify([a, b])) }
})
test('what lies under the floor is cut away, what stands on it is not, and faces keep their front', () => {
  const c = eye(), m = below(c, 0, new THREE.PerspectiveCamera())
  assert.ok(seen(m, new THREE.Vector3(1, -0.05, -2)).z < -1); assert.ok(seen(m, new THREE.Vector3(1, 0.05, -2)).z > -1); assert.ok(m.matrixWorld.determinant() > 0)
})
test('the smallest step of quality draws nothing twice', () => { assert.equal(SHARE.low, 0); const p = { skins: ['floor'], y: 0 }; assert.ok(!mirrors('low', p) && mirrors('medium', p) && !mirrors('medium', { ...p, from: 'high' }) && mirrors('high', { ...p, from: 'high' }) && !mirrors('high', undefined)); assert.ok(SHARE.medium < SHARE.high) })
test('the smaller steps of the mirrored picture are made from true light', () => {
  assert.ok(OPENED.includes('1.-max(c.r,max(c.g,c.b))') && !POLISH.includes('1.-max(')); const squeezed = (x: number) => x / (1 + x), open = (x: number) => x / (1 - x), dark = 0.1, lamp = 50
  const right = 0.99 * dark + 0.01 * lamp, wrong = open(0.99 * squeezed(dark) + 0.01 * squeezed(lamp)); assert.ok(wrong < right / 4, String([right, wrong]))
})

test('a flame covers in the mirrored picture no more than it shines, and shines there as bright as it is', () => {
  const glsl = readFileSync('src/metal/engine/glsl.ts', 'utf8'), flames = readFileSync('src/metal/engine/flames.ts', 'utf8'); assert.ok(glsl.includes('min(1.25*sqrt(max(l.r,max(l.g,l.b))),1.)') && flames.includes('o=only(give(c*k*own));'))
  /* as OPENED takes it out again */ const cover = (m: number) => Math.min(1.25 * Math.sqrt(m), 1), out = (m: number) => { const a = cover(m), c = Math.min(m / a, 0.985); return (c / (1 - c)) * a }
  assert.equal(cover(0), 0); for (const light of [0.01, 0.05, 0.3, 1, 4, 20]) { const m = light / (1 + light); assert.ok(out(m) >= light * 0.99 && out(m) < light * 1.3, `${light}: ${out(m)}`) }
})
test('a polished floor lies where its room lies, or it would mirror nothing', () => {
  const added = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')) as Record<string, { polished?: { y: number } }>, rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { bounds?: { min: number[]; max: number[] } }>
  for (const [id, a] of Object.entries(added)) { const b = rooms[id]?.bounds; if (a.polished && b) assert.ok(a.polished.y >= b.min[1] - 0.05 && a.polished.y <= b.max[1], `${id}: ${a.polished.y} is not in ${b.min[1]} to ${b.max[1]}`) }
})
test('lamps that stand in the mirrored picture give the floor no second gleam, and small ones stay out of it', () => {
  const b = (l: number, w: number) => ({ at: [0, 2, 0], to: [0, 0, 0], power: [9, 9, 9], size: [l, w], spread: 120 }) as never; assert.equal(wideOf([b(1, 0.3), b(0.05, 0.05), b(0.12, 0.12)]).length, 2)
  const m = readFileSync('src/metal/engine/metal.ts', 'utf8'); assert.match(m, /#ifdef MIRRORED\n {2}\{float seen_=1\.-step\(\.5,uBelowAt\.z\)/)
})
test('the plate of the gong is mirrored where the gong is, and found where its room holds it', () => {
  const p = readFileSync('src/metal/engine/polish.ts', 'utf8'), h = readFileSync('src/metal/engine/house.ts', 'utf8'), gong = JSON.parse(readFileSync('scripts/rooms/added.json', 'utf8')).gong.polished
  assert.ok(p.includes('if(uMix>=0.){vec3 go=p-eye;') && p.includes('a*=off/max(s+off,1e-3);'), 'what is near is sharp in the plate')
  assert.equal(gong.rides, true); assert.ok(p.includes('layers.set(rides ? RIDES : LAYER)') && p.includes('.set(1 / w, 1 / h, 1, held)')); assert.ok(h.includes('y: f.y + P.THE_GONG.y, held: f.y'))
})
test('the floor of the gong mirrors no more light than comes down to it, also between two storeys', () => {
  const m = readFileSync('src/metal/engine/metal.ts', 'utf8'); assert.ok(m.includes('if(uMix>=0.)L*=mix(1.,clamp(here,.2,1.),smoothstep(.9,.98,N.y)*(1.-rub));')); assert.ok(m.includes('if(uMix>0.)S7=mix(S7,textureLod(uCap2,N*4.+vP-uCapAt2,STEP2(7.)).rgb,uMix);'))
})
test('the floor and the plate of the gong give back the shares measured against the traced pictures, and no other room does', () => {
  const m = readFileSync('src/metal/engine/metal.ts', 'utf8'), at = m.indexOf('vec3(${PLATE_SHARE}):vec3(${FLOOR_SHARE})'); assert.ok(at > m.indexOf('L=polished(L,re,nv,N,vP,eye);'), 'after the mirror, or the plate would not have its share')
  assert.match(m.slice(m.lastIndexOf('\n', at), at), /if\(uMix>=0\.\)L\*=/); assert.match(m, /FLOOR_SHARE = '\.70,\.77,\.99', PLATE_SHARE = '\.56,\.63,\.80'/)
})
test('on the gong its plate has the one mirror, a step off it the floor of the storey', () => {
  const y = THE_GONG.y, r = GONG_R; assert.equal(zoneOf({ x: 0, y: y + 1.62, z: r }, { x: 0, y, z: r }), 'gong')
  for (const s of THE_GONG.stops) if (Math.abs(s.y - y) < 0.1) assert.notEqual(zoneOf({ x: 0, y: y + 1.62, z: 14 }, { x: 0, y, z: 14 }), 'gong')
})
test('the floor of the gong mirrors its table and pillar, and not the wall behind them', () => {
  /* as `core` in metal.ts reckons it */ const core = (p: number[], r: number[], R: number, low: number, top: number) => { const a = r[0] ** 2 + r[2] ** 2, b = p[0] * r[0] + p[2] * r[2], c = p[0] ** 2 + p[2] ** 2 - R * R, d = b * b - a * c; if (c < 0.02 || b >= 0 || d <= 0 || a < 1e-6) return 1e4; const t = (-b - Math.sqrt(d)) / a, y = p[1] + r[1] * t; return y > low && y < top ? Math.max(t, 0.05) : 1e4 }
  const m = readFileSync('src/metal/engine/metal.ts', 'utf8'); assert.ok(m.includes('core(p,r,${TABLE.r},-.1,${TABLE.top})') && m.includes('c<.02||b>=0.||d<=0.||a<1e-6'))
  assert.ok(Math.abs(core([0, 0, 6.4], [0, 0.1, -1], 4.4, -0.1, 1.05) - 2) < 1e-9, 'the side of the table'); assert.equal(core([0, 0, 6.4], [0, 1, -1], 4.4, -0.1, 1.05), 1e4, 'over the table'); assert.equal(core([0, 0, 6.4], [0, 0.1, 1], 4.4, -0.1, 1.05), 1e4, 'away from it'); assert.equal(core([0, 1.05, 3], [0, 0.1, -1], 4.4, -0.1, 1.05), 1e4, 'on the table')
})
test('the pillar over the plate ends where it really ends: under the open sky of the Crown the plate mirrors none', () => {
  const m = readFileSync('src/metal/engine/metal.ts', 'utf8'), h = readFileSync('src/metal/engine/house.ts', 'utf8'), over = (y: number) => POST.head - y - GONG.tableHigh
  assert.ok(m.includes('core(p,r,${TABLE.pillar},${TABLE.top},uPost)') && m.includes('uniform float uPost;')); assert.ok(h.includes('uPost.value = P.POST.head - y'))
  assert.equal(POST.head, FLOORS.crown); assert.ok(over(THE_GONG.dock!) < 0.05, 'in the Crown'); for (const s of THE_GONG.stops) assert.ok(over(s.y) > 7, `at ${s.id} it stands high over the plate`)
})
test('the oil shows the closed gate that stands on it, and the plate of the gong does not', () => {
  const s = readFileSync('src/metal/engine/house.ts', 'utf8'), at = s.indexOf('m.name = `closed gate to ${way.to}`'), line = s.slice(at, s.indexOf('\n', at)); assert.ok(at > 0); assert.match(line, /shine = mirrors\(this\.e\.tier, s\.info\.polished\) \? s\.info\.polished : undefined; if \(shine && !shine\.rides && floor < shine\.y \+ \(shine\.high \?\? HIGH\)\) m\.layers\.enable\(LAYER\)/); assert.ok(line.indexOf('p.root.add(m)') > line.indexOf('enable(LAYER)'))
})
