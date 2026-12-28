import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { lay, weightOf } from '../../src/metal/engine/fewer'

/** A card that only notes what it is told. `copies`: whether it can copy a picture. */
function card(copies = true) {
  const held = new Map<unknown, { __webglTexture?: object }>(), bySource = new Map<unknown, object>(), told: string[] = [], gone = new Set<object>(), sizes = new Map<object, [number, number]>(); let on: object | null = null
  const gl = new Proxy({ FRAMEBUFFER_COMPLETE: 1 } as Record<string, unknown>, { get: (o, k: string) => k in o ? o[k] : k === 'createTexture' || k === 'createFramebuffer' ? () => ({}) : k === 'checkFramebufferStatus' ? () => (copies ? 1 : 0) : k === 'getExtension' ? () => null : k === 'deleteTexture' ? (t: object) => { gone.add(t); told.push('gone') } : k === 'texStorage2D' ? (_: number, __: number, ___: number, w: number, h: number) => { sizes.set(on!, [w, h]) } : /^[A-Z]/.test(k) ? k : () => {} })
  const get = (t: unknown) => { let h = held.get(t); if (!h) held.set(t, (h = {})); return h }
  const by = { initTexture: (t: THREE.Texture) => { let x = bySource.get(t.source); if (!x) bySource.set(t.source, (x = {})); get(t).__webglTexture = x; told.push('laid') }, properties: { get }, getContext: () => gl, state: { activeTexture() {}, bindTexture: (_: number, t: object) => { on = t }, bindFramebuffer() {}, unbindTexture() {} }, capabilities: { getMaxAnisotropy: () => 1 } } as unknown as THREE.WebGLRenderer
  return { by, told, gone, sizes, on: (t: THREE.Texture) => get(t).__webglTexture! }
}
const picture = (w: number, h = w) => { const t = new THREE.Texture({ width: w, height: h } as unknown as HTMLImageElement); t.colorSpace = THREE.NoColorSpace; return t }

test('below High a picture longer than 4096 gives up its largest size before the next one is laid, and is counted as it lies there', () => {
  for (const tier of ['low', 'medium'] as const) {
    const c = card(), a = picture(8192), b = picture(8192, 2048), n = picture(4096); lay(c.by, [a, b, n], tier)
    assert.deepEqual(c.told, ['laid', 'gone', 'laid', 'gone', 'laid']); assert.deepEqual(a.userData.lies, { width: 4096, height: 4096 }); assert.deepEqual(b.userData.lies, { width: 4096, height: 1024 }); assert.deepEqual(n.userData.lies, { width: 4096, height: 4096 })
    assert.deepEqual(c.sizes.get(c.on(a)), [4096, 4096]); assert.equal(weightOf(a), weightOf(n)); assert.ok(![a, b, n].some((t) => c.gone.has(c.on(t))))
  }
})
test('on High every picture stays as it came', () => { const c = card(), a = picture(8192); lay(c.by, [a], 'high'); assert.deepEqual(c.told, ['laid']); assert.deepEqual(a.userData.lies, { width: 8192, height: 8192 }) })
test('a card that refuses the copy keeps the picture whole, and it is counted whole', () => {
  const c = card(false), a = picture(8192); lay(c.by, [a], 'low'); assert.deepEqual(a.userData.lies, { width: 8192, height: 8192 }); assert.ok(!c.gone.has(c.on(a)))
})
test('two pictures of one source are led to the same smaller one, and neither is left with one that is gone', () => {
  const c = card(), a = picture(8192), b = a.clone(), n = picture(1024); lay(c.by, [a, n, b], 'medium'); assert.equal(c.on(a), c.on(b)); assert.ok(!c.gone.has(c.on(a))); assert.deepEqual(b.userData.lies, { width: 4096, height: 4096 })
})
test('colour and relief stay as they came, and so does a picture that shares its source with one of them', () => {
  const c = card(), colour = picture(8192), relief = picture(8192), shine = picture(8192), same = colour.clone(); lay(c.by, [colour, relief, shine, same], 'medium', new Set([colour, relief]))
  for (const t of [colour, relief, same]) assert.deepEqual(t.userData.lies, { width: 8192, height: 8192 }); assert.deepEqual(shine.userData.lies, { width: 4096, height: 4096 }); assert.equal(c.on(colour), c.on(same)); assert.equal(c.told.filter((w) => w === 'gone').length, 1)
})
