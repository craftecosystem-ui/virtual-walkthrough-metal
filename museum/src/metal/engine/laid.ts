import * as THREE from 'three'

/** What lies on the floor of a room and is missing in its light form, by the name of the piece. The floor beneath has no light, for nothing ever reaches it there: without them it shows as hard black patches, as round the machines of the Fire when one looks down from the House. A packing whose light form has them needs no line here. */
export const LAID: Readonly<Record<string, readonly string[]>> = { fire: ['plate', 'brickb', 'ash@e1', 'slag@w4', 'loam@w4', 'brickb@e2'] }
interface Of { lists: THREE.Object3D[][] }
/** Lends these pieces of the full form to the last, the light one, in place of its own of the same name. They share shape and skin and take no memory. Returns how many. */
export function lay(room: string, cells: Iterable<Of>, named: (m: THREE.Object3D) => string): number {
  const names = LAID[room]; let n = 0; if (!names) return 0
  for (const { lists } of cells) {
    const last = lists.length - 1; if (last < 1) continue; const from = lists[0].filter((m) => names.includes(named(m))) as THREE.Mesh[]; if (!from.length) continue
    lists[last] = lists[last].filter((m) => { const own = names.includes(named(m)); if (own) m.visible = false; return !own })
    for (const m of from) { const o = new THREE.Mesh(m.geometry, m.material); o.name = m.name; o.userData = m.userData; o.matrixAutoUpdate = false; o.matrix.copy(m.matrix); o.layers.mask = m.layers.mask; o.renderOrder = m.renderOrder; o.frustumCulled = m.frustumCulled; o.onBeforeRender = m.onBeforeRender; o.visible = false; m.parent!.add(o); o.matrixWorld.copy(m.matrixWorld); lists[last].push(o); n++ }
  }
  return n
}
