import path from 'node:path'
import zlib from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import * as THREE from 'three'
import { type Beam, DRAWN, cellsIn, namesFile, namesOf } from '../../src/metal/engine/beams.ts'
import { sees } from './sees.ts'

type Skins = Record<string, { cut?: unknown; blend?: unknown }>
/** The names of the lamps for all cells of a room, chosen among those that something in the cell sees. A skin with holes and glass hide no lamp, nor does a part that stands only until its neighbour is built (`until:` in `moves`): the lamps of that neighbour are in the list too. */
export async function namesOfRoom(dir: string, beams: readonly Beam[], bounds: { min: number[]; max: number[] }, skins: Skins, moves: Record<string, unknown> = {}) {
  const walls: number[] = [], v = new THREE.Vector3(), m = new THREE.Matrix4()
  for (const node of (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(path.join(dir, 'room.glb'))).getRoot().listNodes()) {
    const how = moves[node.getName()]; if (typeof how === 'string' && how.startsWith('until:')) continue; m.fromArray(node.getWorldMatrix())
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const s = skins[(p.getMaterial()?.getName() ?? '').split('@')[0]]; if (s?.cut || s?.blend) continue; const at = p.getAttribute('POSITION')!, ix = p.getIndices(), n = ix ? ix.getCount() : at.getCount(), q = [0, 0, 0]
      for (let i = 0; i < n; i++) { at.getElement(ix ? ix.getScalar(i) : i, q); v.fromArray(q).applyMatrix4(m); walls.push(v.x, v.y, v.z) }
    }
  }
  const box = new THREE.Box3(new THREE.Vector3(...bounds.min), new THREE.Vector3(...bounds.max)), { low, size, cells } = cellsIn(box), s = sees(new Float32Array(walls), beams, low, size, cells), named = namesOf(beams, box, s.seen)
  return { named, file: zlib.gzipSync(namesFile(named), { level: 9 }), told: { ...s.told(), triangles: walls.length / 9, drawn: DRAWN } }
}
