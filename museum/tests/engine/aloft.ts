import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { set } from '../../src/metal/engine/state'
import type { ZoneId } from '../../src/metal/world/plan'

interface Cell { id: string; from: number[]; lists: THREE.Object3D[][]; box: null; at: number; ring: object | null }
interface Inside { e: object; raw: Set<string>; seen(s: object, p: object, sees: string[], sight: object | null): boolean; pick(s: object, p: object): void; away(): number }
test('who stands in the crown sees the great rings of the open air pass over it, and nothing else of the Outside', () => {
  const h = Object.create(House.prototype) as Inside, cam = new THREE.PerspectiveCamera(60); cam.position.set(0, 66.4, 8.6); Object.assign(h, { e: { camera: cam, post: { scene: { height: 720 } }, visitor: { pos: cam.position } }, raw: new Set(), inside: false }); Object.defineProperty(h, 'outdoors', { value: false })
  const cell = (id: string, ring: object | null): Cell => ({ id, from: [0, 10, 160], lists: [[new THREE.Object3D()], [new THREE.Object3D()], [new THREE.Object3D()]], box: null, at: -1, ring }), I = new THREE.Matrix4()
  const ring = cell('ring-house', { along: new Float32Array([0, 80, 0]), back: I }), core = cell('core', null), crown = cell('crown', null), cells = [ring, core, crown], p = { covers: ['chain'], zones: new Set(['chain']), cells, light: { uFrame: { value: I } } }, s = { id: 'outside', info: {} }, sight = { rooms: new Set(['crown']), zones: ['dancer'], low: 0, high: 0 }
  const shown = (c: Cell) => c.lists.flat().filter((o) => o.visible).length; h.away = () => 20; for (const c of cells) for (const o of c.lists.flat()) o.visible = false
  set({ zone: 'dancer' as ZoneId }); assert.ok(h.seen(s, p, ['dancer'], sight)); h.pick(s, p); assert.equal(shown(ring), 1); assert.equal(shown(core) + shown(crown), 0)
  assert.ok(!h.seen({ id: 'round', info: {} }, { covers: ['round'], zones: new Set(['round']) }, ['dancer'], sight), 'no other room comes with it')
  set({ zone: 'chain' as ZoneId }); h.pick(s, p); assert.equal(shown(core), 1); assert.equal(shown(crown), 1); set({ zone: 'steps' as ZoneId }); assert.ok(!h.seen(s, p, ['steps'], { ...sight, zones: ['steps'] }))
})
