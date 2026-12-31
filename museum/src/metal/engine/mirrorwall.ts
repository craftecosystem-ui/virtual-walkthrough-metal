import * as THREE from 'three'

/** The skins of the wall of the great Bell that bar the view to the sky from under the rim of a small bell. The rims, the window frames and the hollows behind the panes stand before or behind these and hide nothing more. */
export const BARS = /^outside-(?:bell|core|pane|wall-high|wall-low)$/
/**
 * The wall as a polished floor shows it. In a mirrored picture of a third of the size, on a rough floor, its light form cannot be told from the full one, which cost three to six per cent of a picture on Medium.
 * The parts are the ones of the room's last form, with the same shapes and materials, and only the mirror sees them.
 */
export function wallBelow(form: THREE.Object3D, skin: (m: THREE.Mesh) => string, layer: number): THREE.Group {
  const all = new THREE.Group(), parts: THREE.Mesh[] = []; all.name = 'the wall in the floor'
  form.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && BARS.test(skin(m))) parts.push(m) })
  for (const m of parts) {
    const o = new THREE.Mesh(m.geometry, m.material); o.name = m.name; o.layers.set(layer); o.renderOrder = m.renderOrder; o.onBeforeRender = m.onBeforeRender
    o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; m.updateWorldMatrix(true, false); o.matrix.copy(m.matrixWorld); o.matrixWorld.copy(m.matrixWorld); all.add(o)
  }
  all.matrixAutoUpdate = all.matrixWorldAutoUpdate = false; return all
}
