import * as THREE from 'three'

const VS = `precision highp float;in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`
const FS = `precision mediump float;out vec4 o;void main(){o=vec4(0.);}`
export const DEEP = 'depth first'
/** Before everything else of a picture. */
const FIRST = -1000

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

/** Gives every solid surface under `root` a copy that is drawn first and writes only its depth. It is shown, moved and taken away with the surface. */
export function depthFirst(root: THREE.Object3D): THREE.Mesh[] {
  const own: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name !== DEEP && isSolid(m) && !m.children.some((c) => c.name === DEEP)) own.push(m) })
  return own.map((m) => {
    const d = new THREE.Mesh(m.geometry, deep((m.material as THREE.Material).side)); d.name = DEEP; d.renderOrder = FIRST; d.frustumCulled = m.frustumCulled; d.raycast = () => {}; d.onAfterRender = uncounted
    d.matrixAutoUpdate = d.matrixWorldAutoUpdate = false; d.matrixWorld = m.matrixWorld; m.add(d); return d
  })
}
