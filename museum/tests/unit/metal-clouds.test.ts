import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { Clouds, FAR, FAR_AT, fanOf, Lens, partsBefore, SEA, skyWith, weightOf } from '../../src/metal/engine/clouds'
import { FS } from '../../src/metal/engine/sky'
import { TWEAKED, tweak } from '../../src/metal/sutradhar/tweak'

test('the clouds go into the sky once, before the line that gives the colour away, and leave the settings their places', () => {
  const fs = skyWith(FS); assert.equal(fs.split('c=clouded(').length, 2); assert.ok(fs.indexOf('c=clouded(') > fs.indexOf('c=covered(c,d)')); assert.ok(fs.includes('c=clouded(c,d);\no=give(c);}'))
  const far = fs.slice(fs.indexOf('vec3 farClouds('), fs.indexOf('vec3 clouded(')), own = fs.slice(fs.indexOf('vec3 cloudLight('), fs.indexOf('vec3 clouded(')); assert.ok(far.includes('uAcross')); assert.ok(!/fwidth|dFd[xy]|texture\(/.test(own)) /* behind a choice a card has no answer to any of them */
  for (const k of ['sun', 'glow', 'veil', 'wind'] as const) assert.ok(tweak(fs, TWEAKED[k], 0.5).includes('clouded('))
  assert.throws(() => skyWith('void main(){}'))
})
test('on Low the clouds weigh less than 20 MB', () => { assert.ok(weightOf('low') < 20e6, `${weightOf('low')}`) })
test('the sea lies under everything that is built', () => { const v = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')).rooms.outside.bounds; assert.ok(SEA.to < v.min[1], `${SEA.to} ${v.min[1]}`) })
test('the picture of the far clouds is there, as wide and high as the program thinks', () => {
  for (const at of Object.values(FAR_AT)) { const b = fs.readFileSync(`public${at}`); assert.equal(b.toString('latin1', 1, 7), 'KTX 20'); assert.deepEqual([b.readUInt32LE(20), b.readUInt32LE(24)], [FAR.wide, FAR.high]); assert.ok(b.length < 6e6) }
})
test('the fan of the sea fits its small numbers, looks up, and goes outward', () => {
  for (const tier of ['low', 'medium', 'high'] as const) for (const over of [false, true]) {
    const { at, index } = fanOf(tier, over); assert.ok(at.length / 2 < 65536); let last = 0
    for (let k = 0; k < index.length; k += 3) {
      const q = [0, 1, 2].map((i) => ({ r: at[index[k + i] * 2], x: Math.sin((at[index[k + i] * 2 + 1] * Math.PI) / 8) * at[index[k + i] * 2], z: -Math.cos((at[index[k + i] * 2 + 1] * Math.PI) / 8) * at[index[k + i] * 2] })), up = (q[1].z - q[0].z) * (q[2].x - q[0].x) - (q[1].x - q[0].x) * (q[2].z - q[0].z)
      const far = Math.max(...q.map((p) => p.r)); assert.ok(up >= -1e-3, `${tier} ${k}`); assert.ok(far >= last - 1e-3); last = far
    }
  }
})
test('only what lies before the eye is drawn of the sea, all of it looking straight down, and nothing looking up', () => {
  const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 14000), many = (yaw: number, pitch: number) => { c.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0, 'YXZ'); c.updateMatrixWorld(); const out: number[] = []; return { k: partsBefore(c, out), out } }
  assert.equal(many(0, 60).k, 0); assert.equal(many(0, -85).k, 16); const east = many(90, 0); assert.ok(east.k >= 5 && east.k <= 7, String(east.k)); assert.ok(east.out.slice(0, east.k).every((a) => Math.abs(a + 0.5 - 4) < 3.1)); assert.ok(many(350, -10).k <= 8)
})
test('how far apart two points of the picture look is what the picture itself says, in the middle and in its corners', () => {
  const cam = new THREE.PerspectiveCamera(62, 1920 / 1080, 0.1, 9000); cam.position.set(3, 2, 1); cam.rotation.set(0.35, 0.8, 0, 'YXZ'); cam.updateMatrixWorld(); const l = new Lens(); l.set(cam, 1920, 1080)
  const way = (x: number, y: number) => new THREE.Vector3((2 * x) / 1920 - 1, (2 * y) / 1080 - 1, 0.5).unproject(cam).sub(cam.position).normalize(), { uAcross: { value: a }, uUpward: { value: b }, uFore: { value: f } } = l.uniforms, abs = (v: THREE.Vector3) => new THREE.Vector3(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z))
  for (const [x, y] of [[960, 540], [10, 10], [1900, 1070], [300, 1000]] as const) { const d = way(x, y), seen = abs(way(x + 0.5, y).sub(way(x - 0.5, y))).add(abs(way(x, y + 0.5).sub(way(x, y - 0.5)))).length(), on = (v: THREE.Vector3) => abs(v.clone().addScaledVector(d, -d.dot(v))), said = d.dot(f) * on(a).add(on(b)).length(); assert.ok(Math.abs(said / seen - 1) < 0.002, `${x} ${y}: ${said} ${seen}`) }
})
test('no cloud is drawn under the cover, all of them are in the first picture that is seen, and they go on coming in meanwhile', () => {
  const shown = new THREE.Vector2(1, 1), c = Object.assign(Object.create(Clouds.prototype) as object, { shown, tier: 'low', uniforms: { uClouds: { value: shown } } }) as unknown as Clouds, sea = c.surface({}), cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 9000); cam.position.set(0, 20, 0); cam.rotation.set(-0.4, 0, 0); cam.updateMatrixWorld()
  const parts = () => sea.map((m) => { (m.onBeforeRender as unknown as (g: null, s: null, c: THREE.Camera) => void)(null, null, cam); return (m.geometry as THREE.InstancedBufferGeometry).instanceCount }), all = parts(); assert.ok(all.every((n) => n > 0))
  shown.set(0.4, 0.4); c.drawn(false); assert.deepEqual(parts(), [0, 0]); assert.deepEqual((c.uniforms.uClouds.value as THREE.Vector2).toArray(), [0, 0]); shown.set(1, 1); assert.deepEqual(parts(), [0, 0])
  c.drawn(true); assert.deepEqual(parts(), all); assert.deepEqual((c.uniforms.uClouds.value as THREE.Vector2).toArray(), [1, 1])
})
test('whether the clouds are drawn is asked in the very picture, after the cover has moved: never left out of the first picture, of a photograph or for two eyes', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'), frame = s.slice(s.indexOf('  frame(step?: number) {')), at = frame.indexOf('this.sky.clouds?.drawn(!under)'), asked = frame.indexOf('const under = step === undefined && this.hidden && this.seenOnce;'); assert.ok(asked > 0 && at > asked); assert.equal(s.split('clouds?.drawn(').length, 3)
  assert.ok(asked > frame.lastIndexOf('this.post.shut = ')); assert.ok(at < frame.indexOf('this.polish.draw(') && at < frame.indexOf('else draw(c, null)')); assert.ok(frame.includes('else draw(c, null); this.sky.clouds?.drawn(true)')); assert.match(s, /get hidden\(\) \{ return !this\.eyes && /)
})
