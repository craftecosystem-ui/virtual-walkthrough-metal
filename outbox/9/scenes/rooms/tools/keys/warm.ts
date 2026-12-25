import type { Camera, Material, Mesh, Object3D, Scene } from 'three'

interface Card { compileAsync(o: Object3D, c: Camera, s?: Scene | null): Promise<unknown> }
/** Makes the programs of a room one after the other, one for each picture at most, so that no picture waits for several. `next` waits for the next picture. `same`: materials with the same word share a program. */
export async function oneByOne(gl: Card, root: Object3D, camera: Camera, scene: Scene, next: () => Promise<unknown>, over: () => boolean = () => false, same: (m: Material) => string = (m) => m.uuid) {
  const first = new Map<string, Mesh>()
  root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; for (const x of Array.isArray(m.material) ? m.material : [m.material]) { const k = same(x); if (!first.has(k)) first.set(k, m) } })
  for (const m of first.values()) { if (over()) return first.size; await gl.compileAsync(m, camera, scene).catch(() => {}); await next() }
  return first.size
}
/** What the program of a raw shader material depends on. */
export const recipe = (m: Material) => { const r = m as Material & { defines?: Record<string, unknown>; vertexShader?: string; fragmentShader?: string }; return [r.type, r.vertexShader?.length, r.fragmentShader?.length, JSON.stringify(r.defines ?? {}), r.side, r.alphaToCoverage].join('|') }
