import type { Material, Mesh, Object3D } from 'three'
import { recipe } from './keys/warm'

/** One mesh for each program in these rooms that is not among the known ones. */
export function freshOf(roots: readonly Object3D[], known: ReadonlySet<string>): Mesh[] {
  const had = new Set(known), out: Mesh[] = []
  for (const r of roots) r.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; const k = recipe(m.material as Material); if (!had.has(k)) { had.add(k); out.push(m) } })
  return out
}
