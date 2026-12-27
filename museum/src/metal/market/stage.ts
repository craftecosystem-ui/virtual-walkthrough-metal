import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { parsed } from '../engine/again'
import type { PublicListing } from './types'
import { drawnIn } from './wares'

export interface Stage { canvas: HTMLCanvasElement; turn: (radians: number) => void; spin: (on: boolean) => void; size: (w: number, h: number) => void; run: (on: boolean) => void; dispose: () => void }
const START = -0.32

function room(r: THREE.WebGLRenderer, bare: boolean): THREE.Texture {
  const s = new THREE.Scene(), add = (c: number, k: number, x: number, y: number, z: number, w: number, h: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  s.background = new THREE.Color(bare ? 0x2a231c : 0x1c1814)
  // bare metal shows nothing but what stands round it: a pale floor, tall windows and dark walls between them
  if (bare) { add(0x9c8468, 0.22, 0, -4, 0, 14, 14); add(0xffdcae, 0.95, -1.6, -3.6, 2.6, 2.6, 2.2); add(0xbfd0e6, 0.5, 2.6, -3.4, -1, 1.6, 4); add(0xffe4c4, 3.2, 2.2, 1.6, 6, 1.6, 5); add(0xfff4e6, 2, -6, 0.5, -2, 1.2, 6); add(0x0c0a08, 1, 5, 0, 4, 1.5, 7); add(0x0c0a08, 1, -3.2, 0, 5.5, 1.3, 7) }
  add(0xffd9ae, 9, -5, 4, 4, 4, 5); add(0xa9c2e6, 4, 6, 2, -3, 3, 6); add(0xfff1dc, 2.4, 0, 7, 0, 6, 6)
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.05).texture
  p.dispose(); s.traverse((o) => { if (o instanceof THREE.Mesh) { (o.geometry as THREE.BufferGeometry).dispose(); (o.material as THREE.Material).dispose() } })
  return t
}

export async function openStage(model: NonNullable<PublicListing['model']>, o: { alive?: () => boolean; onLost?: () => void } = {}): Promise<Stage | null> {
  const ware = drawnIn(model.src), body = ware ? (await import('./forms')).drawn(ware) : (await parsed(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), /\.glb$/i.test(model.src) ? model.src : `${model.src}.glb`)).scene, meshes: THREE.Mesh[] = []
  body.traverse((x) => { if (x instanceof THREE.Mesh) meshes.push(x) })
  if (model.src.includes('/pieces/')) for (const x of new Set(meshes.flatMap((m) => [m.material].flat() as THREE.MeshStandardMaterial[]))) if (x.normalMap) x.normalScale.y *= -1
  const drop = () => { for (const m of meshes) { m.geometry.dispose(); for (const mat of [m.material].flat() as THREE.MeshStandardMaterial[]) { mat.map?.dispose(); mat.normalMap?.dispose(); mat.dispose() } } }
  if (o.alive && !o.alive()) { drop(); return null }
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40), table = new THREE.Group(), env = room(renderer, !!ware)
  scene.environment = env; scene.environmentIntensity = ware ? 0.95 : 0.55
  const key = new THREE.DirectionalLight(0xffdcb4, 3.1), rim = new THREE.DirectionalLight(0xbcd2f2, 1.5)
  key.position.set(-2.4, 2.6, 2.2); rim.position.set(2.6, 1.8, -2.2); scene.add(key, rim, table); table.add(body)
  if (!ware) for (const m of meshes) {
    const mat = m.material as THREE.MeshStandardMaterial, c = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined
    if (c && mat.isMeshStandardMaterial) { for (let i = 0; i < c.count; i++) { const k = c.getX(i); c.setXYZ(i, k, k, k) } mat.vertexColors = true }
    if (mat.isMeshStandardMaterial) { mat.metalness = 0; mat.roughness = 0.86 - 0.5 * (model.polish ?? 0); if (model.tint && !mat.map) mat.color.set(model.tint); mat.needsUpdate = true }
  }
  const box = new THREE.Box3().setFromObject(body), mid = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3())
  body.position.sub(mid)
  const wide = Math.hypot(dim.x, dim.z), tan = Math.tan((cam.fov * Math.PI) / 360)
  let yaw = START, want = START, on = false, spinning = false, raf = 0, last = 0, dirty = true, dead = false
  const frame = (now: number) => {
    raf = 0; if (dead || !on) return
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now
    if (spinning) want += dt * 0.35
    const d = (want - yaw) * (1 - Math.exp(-dt * 9)); yaw += d
    if (dirty || Math.abs(d) > 1e-5) { table.rotation.y = yaw; renderer.render(scene, cam); dirty = false }
    if (spinning || Math.abs(want - yaw) > 1e-4) raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (on && !raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  const lost = (e: Event) => { e.preventDefault(); if (!dead) o.onLost?.() }
  renderer.domElement.addEventListener('webglcontextlost', lost)
  return {
    canvas: renderer.domElement,
    turn: (r) => { want += r; wake() },
    spin: (v) => { spinning = v; wake() },
    size: (w, h) => {
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); cam.aspect = w / h
      const z = Math.max((dim.y / 2) / tan, wide / 2 / (tan * cam.aspect)) * 1.12 + wide * 0.3
      cam.position.set(0, ware ? z * 0.3 : dim.y * 0.12, z); cam.lookAt(0, 0, 0); cam.near = z / 20; cam.far = z * 4; cam.updateProjectionMatrix(); dirty = true; if (!spinning) { table.rotation.y = yaw; renderer.render(scene, cam) } wake()
    },
    run: (v) => { on = v; if (v) { dirty = true; wake() } else { cancelAnimationFrame(raf); raf = 0 } },
    dispose: () => { dead = true; cancelAnimationFrame(raf); renderer.domElement.removeEventListener('webglcontextlost', lost); drop(); env.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove() },
  }
}
