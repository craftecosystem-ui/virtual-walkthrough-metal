import { Object3D } from 'three'

/**
 * Where everything stands is reckoned before each picture, and twice where a floor mirrors. The museum holds some twenty thousand pieces and shows a few hundred: each room keeps up to four forms, each work up to three.
 * So the second time in a picture, when nothing has moved since the first, only those are placed that were passed over then and are shown now.
 * What is not shown, and all that hangs on it, is left out. If the thing it hangs on has moved meanwhile it bears the mark that three.js has for this, `matrixWorldNeedsUpdate`, and is caught up in the first picture that shows it again.
 */
function place(o: Object3D, moved: boolean, passed: Object3D[]) {
  if (!o.visible) { if (moved) o.matrixWorldNeedsUpdate = true; passed.push(o); return }
  if (o.updateMatrixWorld !== own) { o.updateMatrixWorld(moved); return } /* a camera, or a shape with bones, does more than this */
  if (o.matrixAutoUpdate) o.updateMatrix()
  if (o.matrixWorldNeedsUpdate || moved) {
    if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix) }
    o.matrixWorldNeedsUpdate = false; moved = true
  }
  const l = o.children; for (let i = 0, n = l.length; i < n; i++) place(l[i], moved, passed)
}
const own = Object3D.prototype.updateMatrixWorld
/** Draws the scene twice in one picture: `first`, which may leave it out after all, and `second`. Between the two nothing moves, though some of it may be shown that was not, and the other way round. */
export type Twice = (first: () => void, second: () => void) => void
/** From now on only what is shown under this scene is placed anew. Whoever asks a hidden piece for its place updates it himself, as with everything that does not stand in a scene. */
export function placesShown(scene: Object3D): Twice {
  let passed: Object3D[] = [], again = false, placed = false
  scene.updateMatrixWorld = (moved = false) => {
    if (again && !moved && !scene.matrixWorldNeedsUpdate) { const l = passed; passed = []; for (const o of l) place(o, false, passed); return }
    placed = true; passed = []; if (scene.matrixAutoUpdate) scene.updateMatrix(); if (scene.matrixWorldNeedsUpdate || moved) { scene.matrixWorld.copy(scene.matrix); scene.matrixWorldNeedsUpdate = false; moved = true } for (const o of scene.children) place(o, moved, passed)
  }
  return (first, second) => { placed = false; first(); again = placed; try { second() } finally { again = false } }
}
