/** The sky alone, without the house, for looking at the clouds in a minute. See probe.mjs. */
import * as THREE from 'three'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { Clouds } from '../../src/metal/engine/clouds'
import { Hours } from '../../src/metal/engine/hours'
import { Post } from '../../src/metal/engine/post'
import { Sky } from '../../src/metal/engine/sky'
import { weatherUniforms } from '../../src/metal/engine/weather'
import type { Tier } from '../../src/metal/engine/state'

declare global { interface Window { ready: (tier: Tier, w: number, h: number, samples?: number) => Promise<string>; shot: (q: { y: number; yaw: number; pitch: number; fov: number; hour: string; wet: string; expo: number; on: boolean; time: number }) => string; cost: (q: { y: number; yaw: number; pitch: number; fov: number; hour: string; on: boolean }, many: number) => number; chip: () => string } }
window.ready = async (tier, w, h, samples = 0) => {
  const canvas = document.createElement('canvas'), gl = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(w, h, false); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.debug.checkShaderErrors = true
  const u = { uTime: { value: 0 }, uExpo: { value: 1.5 }, ...weatherUniforms() } as Record<string, THREE.IUniform>, scene = new THREE.Scene(), hours = new Hours(u, tier), clouds = new Clouds(gl, tier, u.uStorm as { value: THREE.Vector4 }), sky = new Sky(scene, u, hours), post = new Post(gl, tier, samples); await post.develop(); post.size(w, h)
  sky.cloud(clouds); while (!clouds.step());
  const ktx = new KTX2Loader().setTranscoderPath('/basis/').detectSupport(gl), picture = await ktx.loadAsync('/sky.ktx2'); const far = await (async () => { const set = (t: THREE.Texture) => { t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }; return { fair: set(await ktx.loadAsync('/far.ktx2')), storm: set(await ktx.loadAsync('/storm.ktx2')) } })(); sky.show(picture, 0); const cam = new THREE.PerspectiveCamera(60, w / h, 0.12, 14000)
  const house = { begun: false, ready: true, turn() {}, turned() {} }; hours.step('night', 0, house); for (let k = 0; k < 200 && hours.uniforms.uMoonOn.value !== 1; k++) await new Promise((f) => setTimeout(f, 50))
  window.chip = () => { const c = gl.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); return String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER)) }
  const px = new Uint8Array(4)
  /** Milliseconds for the sky alone, over the whole screen: the last point is read back, so the graphics card has finished. */
  window.cost = (q, many) => { window.shot({ ...q, wet: '', expo: 1.5, time: 0 }); const c = gl.getContext(), end = () => { gl.setRenderTarget(null); gl.render(post.s, post.cam); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px) }; for (let i = 0; i < 10; i++) { gl.setRenderTarget(post.scene); gl.render(scene, cam) } end(); const t = performance.now(); for (let i = 0; i < many; i++) { u.uTime.value = i * 0.016; gl.setRenderTarget(post.scene); gl.render(scene, cam) } end(); return (performance.now() - t) / many }
  window.shot = (q) => {
    hours.at.set(q.hour === 'night' ? 1 : 0, q.hour === 'day' ? 1 : 0); u.uExpo.value = q.expo * (q.hour === 'day' ? 0.8 : 1); u.uTime.value = q.time; clouds.uniforms.uFar.value = q.wet ? far.storm : far.fair; clouds.shown.setScalar(q.on ? 1 : 0); const wet = q.wet !== ''; u.uCloudy.value = wet ? 1 : 0; u.uRain.value = wet ? 1 : 0; const a = ((q.yaw + 14) * Math.PI) / 180; u.uStorm.value.set(wet ? 1 : 0, 0, q.wet === 'flash' ? 1 : 0, 0); u.uBolt.value.set(Math.sin(a) * 0.95, 0.3, -Math.cos(a) * 0.95, 14)
    cam.fov = (2 * Math.atan(Math.tan((q.fov * Math.PI) / 360) / cam.aspect) * 180) / Math.PI; cam.updateProjectionMatrix(); cam.position.set(0, q.y, 0); cam.rotation.set((q.pitch * Math.PI) / 180, (-q.yaw * Math.PI) / 180, 0, 'YXZ'); cam.updateMatrixWorld()
    gl.setRenderTarget(post.scene); gl.clear(); gl.render(scene, cam); post.snap = true; post.run(null); return canvas.toDataURL('image/png')
  }
  return `${gl.getContext().getError()} ${clouds.uniforms.uSeaH.value ? 'whole' : 'not whole'}`
}
