import * as THREE from 'three'
import { EDGE_OF } from './metal'

const VS = `precision highp float;in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`
const FS = `precision mediump float;out vec4 o;void main(){o=vec4(0.);}`
export const DEEP = 'depth first'
/** Before everything else of a picture. */
const FIRST = -1000

const CUT_VS = `precision highp float;in vec3 position;in vec2 uv;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec2 vUv;invariant gl_Position;void main(){vec4 w=modelMatrix*vec4(position,1.);vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`
const CUT_FS = `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uColour;uniform vec2 uTile;uniform vec2 uCut;void main(){vec4 c=texture(uColour,vUv*uTile);float edge=${EDGE_OF};if(edge<.02)discard;o=vec4(edge);}`

const stuff = new Map<THREE.Side, THREE.RawShaderMaterial>()
/** Only the depth, and that a little farther than it is: so the true surface always passes, and what lies behind it is not reckoned at all. */
const deep = (side: THREE.Side) => { let m = stuff.get(side); if (!m) stuff.set(side, (m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, colorWrite: false, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }))); return m }

/** The numbers of a picture tell what is lit; these are the same shapes once more. */
const uncounted: THREE.Object3D['onAfterRender'] = (gl, _s, _c, g) => { const r = gl.info.render, all = g.index?.count ?? g.getAttribute('position').count; r.calls--; r.triangles -= Math.min(all, g.drawRange.count) / 3 }
const MOVES = ['CUT', 'FOLK', 'SHAKES']
/** A surface without holes that stands where its file says: nothing cut out, nothing clear, nothing that the picture itself moves. Nor one that only a mirror shows, as the lamps over a polished floor: its depth would stand in the visitor's own picture as a black hole. */
export function isSolid(m: THREE.Mesh): boolean {
  const s = m.material as THREE.ShaderMaterial, g = m.geometry as THREE.InstancedBufferGeometry
  return (m.layers.mask & 1) === 1 && !Array.isArray(m.material) && !s.transparent && s.depthWrite && s.depthTest && s.colorWrite && !s.alphaToCoverage && !MOVES.some((k) => s.defines && k in s.defines) && !(m as THREE.InstancedMesh).isInstancedMesh && !g.isInstancedBufferGeometry && !!g.getAttribute('position')
}

/** A cut-out skin that stands where its file says: a field of corn, a fence, a lattice. Many of its sheets stand one behind the other, or before something else that is lit. */
export function isCut(m: THREE.Mesh): boolean {
  const s = m.material as THREE.ShaderMaterial
  return !Array.isArray(m.material) && !!s.defines && 'CUT' in s.defines && !s.transparent && !MOVES.some((k) => k !== 'CUT' && k in s.defines!) && !(m as THREE.InstancedMesh).isInstancedMesh && !(m.geometry as THREE.InstancedBufferGeometry).isInstancedBufferGeometry && !!m.geometry.getAttribute('uv')
}
const outlines = new WeakMap<THREE.Material, THREE.RawShaderMaterial>()
/** The outline of a cut-out skin is settled by its copy: point for point as it was before, and no farther than it is. The skin itself is then lit only where nothing stands before it, and has no hole of its own to look for. */
function outline(s: THREE.ShaderMaterial) {
  let m = outlines.get(s); if (m) return m
  const { uColour, uTile, uCut } = s.uniforms; m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CUT_VS, fragmentShader: CUT_FS, uniforms: { uColour, uTile, uCut }, colorWrite: false, side: s.side, alphaToCoverage: true }); outlines.set(s, m)
  s.defines.KEPT = ''; s.alphaToCoverage = false; s.depthFunc = THREE.EqualDepth; s.depthWrite = false; s.needsUpdate = true; s.addEventListener('dispose', () => m!.dispose()); return m
}

/** `single`: also a cut-out skin of a single sheet that is seen from both sides, such as a fence. That is measured on High alone, so it is asked for there alone; one with a back of its own, a field of corn, gets it everywhere. */
export const sheeted = (m: THREE.Mesh, single: boolean) => isCut(m) && (single || (m.material as THREE.Material).side === THREE.FrontSide)
/** Gives every solid surface under `root` a copy that is drawn first and writes only its depth. It is shown, moved and taken away with the surface. A cut-out skin gets one too, after them; that one is needed wherever the skin is seen, also in a mirror, and is not among those given back. */
export function depthFirst(root: THREE.Object3D, single = false): THREE.Mesh[] {
  const own: THREE.Mesh[] = [], cut: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.name === DEEP || m.children.some((c) => c.name === DEEP)) return; if (isSolid(m)) own.push(m); else if (sheeted(m, single)) cut.push(m) })
  const copy = (m: THREE.Mesh, stuff: THREE.Material, order: number) => {
    const d = new THREE.Mesh(m.geometry, stuff); d.name = DEEP; d.renderOrder = order; d.frustumCulled = m.frustumCulled; d.raycast = () => {}; d.onAfterRender = uncounted
    d.matrixAutoUpdate = d.matrixWorldAutoUpdate = false; d.matrixWorld = m.matrixWorld; m.add(d); return d
  }
  for (const m of cut) copy(m, outline(m.material as THREE.ShaderMaterial), FIRST + 1).layers = m.layers
  return own.map((m) => copy(m, deep((m.material as THREE.Material).side), FIRST))
}

const at = new THREE.Vector3()
/** A copy costs a call of its own and spares the reckoning of what lies behind it. What fills little of the picture hides little: far and small things go without, and the picture is the same with and without them. */
export const SMALL = 1 / 6
export function sparing(copies: readonly THREE.Mesh[], eye: THREE.Vector3) {
  for (const d of copies) { const g = d.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere!; d.visible = s.radius * d.matrixWorld.getMaxScaleOnAxis() > SMALL * at.copy(s.center).applyMatrix4(d.matrixWorld).distanceTo(eye) }
}
