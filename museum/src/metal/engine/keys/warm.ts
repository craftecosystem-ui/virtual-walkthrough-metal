import type { Camera, Material, Mesh, Object3D, Scene } from 'three'
import { within } from '../again'

/** So long a program may be waited for, ms; after that it is made at the first picture that needs it. */
const COMPILE = 30000
interface Card { compileAsync(o: Object3D, c: Camera, s?: Scene | null): Promise<unknown> }
/** Makes the programs of a room one after the other, one for each picture at most, so that no picture waits for several. `next` waits for the next picture. `same`: materials with the same word share a program. */
export async function oneByOne(gl: Card, root: Object3D, camera: Camera, scene: Scene, next: () => Promise<unknown>, over: () => boolean = () => false, same: (m: Material) => string = (m) => m.uuid) {
  const first = new Map<string, Mesh>()
  root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; for (const x of Array.isArray(m.material) ? m.material : [m.material]) { const k = same(x); if (!first.has(k)) first.set(k, m) } })
  for (const m of first.values()) { if (over()) return first.size; await within(COMPILE, gl.compileAsync(m, camera, scene), 'a program').catch(() => {}); await next() }
  return first.size
}
/** What the program of a raw shader material depends on. */
export const recipe = (m: Material) => { const r = m as Material & { defines?: Record<string, unknown>; vertexShader?: string; fragmentShader?: string }; return [r.type, r.vertexShader?.length, r.fragmentShader?.length, JSON.stringify(r.defines ?? {}), r.side, r.alphaToCoverage].join('|') }
/** Bytes of a shape on the card, each buffer counted once: a room's budget has to know them, and gets them back with the room. */
export function bytesOf(...levels: (Object3D | null)[]) {
  const seen = new Set<unknown>(); let n = 0
  for (const l of levels) l?.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) { if (!a) continue; const b = ('data' in a ? a.data.array : a.array) as ArrayBufferView; if (seen.has(b)) continue; seen.add(b); n += b.byteLength } })
  return n
}
