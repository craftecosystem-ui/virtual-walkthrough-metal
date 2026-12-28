import * as THREE from 'three'

/** So long a work takes to appear in a room that is seen already, ms. */
export const APPEARS = 600

/** What a shape is drawn with: its own opaque materials. Glass is seen through as it is. */
const own = (o: THREE.Object3D) => { const l = new Set<THREE.Material>(); o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) for (const x of [m.material].flat()) if (!x.transparent || x.userData.appears) l.add(x) }); return l }

/** A work that comes later than its room does not spring up: it grows out of what stands behind it. Only the mixing on the card changes, not the program, so nothing is built for it. `k`: from 0, nothing, to 1, as it always is. */
export function appear(o: THREE.Object3D, k: number) {
  for (const m of own(o)) {
    if (k < 1) { m.userData.appears = true; m.transparent = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.ConstantAlphaFactor; m.blendDst = THREE.OneMinusConstantAlphaFactor; m.blendAlpha = Math.max(0, k) }
    else if (m.userData.appears) { delete m.userData.appears; m.transparent = false; m.blending = THREE.NormalBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendAlpha = 0 }
  }
}
