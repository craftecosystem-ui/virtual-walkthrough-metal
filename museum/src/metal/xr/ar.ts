import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { parsed } from '../engine/again'
import type { Piece } from '../world/collection'

export const roomHeight = (p: Pick<Piece, 'real' | 'height'>) => p.real ?? Math.min(p.height, 0.45)

export async function alone(p: Piece): Promise<THREE.Group> {
  const url = p.model.endsWith('.glb') ? p.model : `${p.model}.glb`, g = (await parsed(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), url)).scene, out = new THREE.Group()
  g.rotation.y = Math.PI + (((p.front ?? 0) - (p.turn ?? 0)) * Math.PI) / 180
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const s = m.material as THREE.MeshStandardMaterial, bare = !s.map; m.material = new THREE.MeshStandardMaterial({ map: s.map ?? null, normalMap: s.normalMap ?? null, color: bare && p.tint ? p.tint : '#ffffff', roughness: 1 - 0.7 * (p.polish ?? 0.08), metalness: 0 }) })
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), k = 1 / Math.max(1e-3, b.max.y - b.min.y)
  g.position.set(-c.x, -b.min.y, -c.z); const w = new THREE.Group(); w.add(g); w.scale.setScalar(k); out.add(w); out.updateMatrixWorld(true); return out
}

export async function quickLookFile(p: Piece): Promise<string> {
  const [{ USDZExporter }, g] = await Promise.all([import('three/examples/jsm/exporters/USDZExporter.js'), alone(p)]); g.scale.setScalar(roomHeight(p)); g.updateMatrixWorld(true)
  const scene = new THREE.Scene(); scene.add(g); const data = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true, maxTextureSize: 1024 })
  return URL.createObjectURL(new Blob([data as unknown as BlobPart], { type: 'model/vnd.usdz+zip' }))
}

export interface Room { size: (h: number) => void; end: () => void }
export async function openRoom(p: Piece, overlay: HTMLElement, on: (s: 'looking' | 'found' | 'placed') => void, ended: (failed: boolean) => void): Promise<Room> {
  const session = await navigator.xr!.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: { root: overlay } })
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); let over = false, h = roomHeight(p), bad = false
  const stop = () => { if (over) return; over = true; gl.setAnimationLoop(null); scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const s = m.material as THREE.MeshStandardMaterial; s.map?.dispose(); s.normalMap?.dispose(); s.dispose() } }); gl.dispose(); gl.forceContextLoss(); ended(bad) }
  session.addEventListener('end', stop)
  try {
    gl.xr.enabled = true; gl.xr.setReferenceSpaceType('local'); gl.toneMapping = THREE.ACESFilmicToneMapping; await gl.xr.setSession(session)
    const sun = new THREE.DirectionalLight('#fff4e6', 2.4); sun.position.set(0.8, 2, 0.7); scene.add(new THREE.HemisphereLight('#fff6ea', '#6b5e50', 1.6), sun)
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.125, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2ac5c' })); ring.visible = false; ring.matrixAutoUpdate = false; scene.add(ring)
    const soft = document.createElement('canvas'); soft.width = soft.height = 128; const x = soft.getContext('2d')!, r = x.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgb(0 0 0 / .55)'); r.addColorStop(1, 'rgb(0 0 0 / 0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128)
    const work = await alone(p); if (over) return { size: () => {}, end: () => {} }
    const box = new THREE.Box3().setFromObject(work), shade = new THREE.Mesh(new THREE.PlaneGeometry((box.max.x - box.min.x) * 1.5, (box.max.z - box.min.z) * 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false })); shade.position.y = 0.002
    const stand = new THREE.Group(); stand.add(work, shade); stand.scale.setScalar(h); stand.visible = false; scene.add(stand)
    const eye = await session.requestReferenceSpace('viewer'), source = await session.requestHitTestSource!({ space: eye }); let seen = false; on('looking')
    session.addEventListener('select', () => { if (!ring.visible) return; stand.position.setFromMatrixPosition(ring.matrix); const c = new THREE.Vector3().setFromMatrixPosition(gl.xr.getCamera().matrixWorld); stand.rotation.y = Math.atan2(c.x - stand.position.x, c.z - stand.position.z); stand.visible = true; on('placed') })
    gl.setAnimationLoop((_, frame) => {
      const space = gl.xr.getReferenceSpace(), hit = frame && source && space ? frame.getHitTestResults(source)[0]?.getPose(space) : undefined
      ring.visible = !!hit; if (hit) { ring.matrix.fromArray(hit.transform.matrix); if (!seen) { seen = true; on('found') } }
      gl.render(scene, cam)
    })
    return { size: (v) => { h = v; stand.scale.setScalar(h) }, end: () => void session.end().catch(() => {}) }
  } catch (e) { bad = true; await session.end().catch(() => {}); stop(); throw e }
}
