import * as THREE from 'three'

/** Pieces that stand in for another room and were given their light with things of that room in front of them: there their light picture is black. The wall round the pit stands until the Fire is here, and the furnace that pours and one of the iron trees stood before it in the east. The wall is round and the same all the way, and its western half is sound: so the spoiled part takes the light of the west, mirrored over the line from north to south. `from`, `to`: the spoiled part, degrees from the north over the east; it begins and ends where both sides are equally bright, or a thin upright line shows there. A packing without the fault needs no line here. */
export const RELIT: Readonly<Record<string, { piece: string; from: number; to: number }>> = { 'shaft-mouth': { piece: 'pit-lining', from: 15, to: 157.5 } }
const RAD = Math.PI / 180

/** Mends the light of such a piece in a form of a room. Returns how many triangles were changed. */
export function relight(room: string, form: THREE.Object3D, named: (o: THREE.Object3D) => string): number {
  const how = RELIT[room.replace(/-far$/, '')]; let n = 0; if (!how) return 0
  form.updateMatrixWorld(true); form.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (named(m) !== how.piece && named(m.parent ?? m) !== how.piece) || !m.geometry.getAttribute('uv1')) return
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), p = g.getAttribute('position'), l = g.getAttribute('uv1'), v = new THREE.Vector3(), uv = new Float32Array(p.count * 2), at: number[] = [], of: string[] = [], light = new Map<string, number>()
    const key = (a: number, i: number) => `${Math.round(a * 4)} ${of[i]}`
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); at.push(Math.atan2(v.x, -v.z) / RAD); uv[i * 2] = l.getX(i); uv[i * 2 + 1] = l.getY(i); of.push(l.getY(i).toFixed(4)); light.set(key(at[i], i), l.getX(i)) }
    for (let t = 0; t + 2 < p.count; t += 3) {
      const a = (at[t] + at[t + 1] + at[t + 2]) / 3; if (a < how.from || a > how.to) continue; const us = [0, 1, 2].map((k) => light.get(key(-at[t + k], t + k)))
      if (us.some((u) => u === undefined)) continue; us.forEach((u, k) => { uv[(t + k) * 2] = u! }); n++
    }
    if (!n) { g.dispose(); return } g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2)); m.geometry.dispose(); m.geometry = g
  })
  return n
}
