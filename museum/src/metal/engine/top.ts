/** The museum from straight above, as a picture of heights: where rain ends. Drawn once, from the shapes one walks on and against and the hull of the great bell. */
import * as THREE from 'three'
import { PLAN } from '../world/plan'
import { theRough } from './plain'
import { HEAD, raw } from './glsl'

export interface Top { depth: THREE.DepthTexture; from: THREE.Matrix4; dispose(): void }
const VS = `${HEAD}in vec3 position;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform mat4 modelMatrix;void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`, FS = `${HEAD}out vec4 o;void main(){o=vec4(1.);}`
/** Half the width of the map to each side, metres, and its middle: from the far rim of the bell to behind the place where one arrives. */
export const SPAN = { x: 72, z: 112, at: 46, high: 130, low: -30 } as const

export function topOf(gl: THREE.WebGLRenderer, n: number): Top {
  const depth = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); depth.minFilter = depth.magFilter = THREE.NearestFilter
  const to = new THREE.WebGLRenderTarget(n, n, { depthTexture: depth, generateMipmaps: false }), scene = new THREE.Scene(), skin = raw(VS, FS, {}, { side: THREE.DoubleSide }), rough = new THREE.BufferGeometry(); rough.setAttribute('position', new THREE.BufferAttribute(theRough().places, 3))
  const hull = new THREE.LatheGeometry(PLAN.profile.map(([y, r]) => new THREE.Vector2(r, y)), 160), cam = new THREE.OrthographicCamera(-SPAN.x, SPAN.x, SPAN.z, -SPAN.z, 0, SPAN.high - SPAN.low); cam.position.set(0, SPAN.high, SPAN.at); cam.up.set(0, 0, -1); cam.lookAt(0, SPAN.low, SPAN.at); cam.updateMatrixWorld()
  for (const g of [rough, hull]) { const m = new THREE.Mesh(g, skin); m.frustumCulled = false; scene.add(m) }
  const was = gl.getRenderTarget(); gl.setRenderTarget(to); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(was); rough.dispose(); hull.dispose(); skin.dispose()
  return { depth, from: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), dispose: () => { to.dispose(); depth.dispose() } }
}
