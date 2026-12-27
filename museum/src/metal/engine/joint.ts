import * as THREE from 'three'

const VS = `precision highp float;in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`
const FS = `precision mediump float;out vec4 o;void main(){o=vec4(.010,.006,.004,1.);}`
/** How far the dark ring reaches under the floor, and how deep it lies under the top of the table. */
export const REACH_UNDER = 0.8, DEPTH = 0.045

/** The joint between a round table and the wider opening of the floor it stands in. Nothing was under it, and a visitor saw the bright sky through it as two pale pieces beside the ring of lamps. A dark ring just below closes it. `parts`: the pieces of the table, already in their places; what it returns lies in the space of the world. */
export function jointOf(parts: readonly THREE.Object3D[]): THREE.Mesh | null {
  const v = new THREE.Vector3(), box = new THREE.Box3(), at: THREE.BufferAttribute[] = [], own: THREE.Matrix4[] = []
  for (const p of parts) { p.updateMatrixWorld(true); p.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; at.push(m.geometry.attributes.position as THREE.BufferAttribute); own.push(m.matrixWorld) }) }
  if (!at.length) return null
  at.forEach((a, k) => { for (let i = 0; i < a.count; i++) box.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(own[k])) })
  const mid = box.getCenter(new THREE.Vector3()), r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2, g = new THREE.RingGeometry(r - 0.02, r + REACH_UNDER, 128, 1); g.rotateX(-Math.PI / 2); g.translate(mid.x, box.max.y - DEPTH, mid.z)
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS })); m.name = 'joint'; m.matrixAutoUpdate = false; return m
}
