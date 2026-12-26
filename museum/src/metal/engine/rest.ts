import * as THREE from 'three'
import type { Uniforms } from './glsl'
import { HEAD, raw } from './glsl'
import { shadeOf } from './shade'
import { shineOf, workMaterial } from './metal'

const VS = `${HEAD}in vec3 position;in vec2 uv;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;out vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const FS = `${HEAD}in vec2 vUv;out vec4 o;uniform sampler2D uMap;void main(){o=vec4(vec3(texture(uMap,vUv).r),0.);}`
/** Darkens what lies under it and adds nothing. */
export const shadeMaterial = (map: THREE.Texture) => raw(VS, FS, { uMap: { value: map } }, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor })
const LIFT = 0.0008, dot = (...v: number[]) => { const t = new THREE.DataTexture(new Uint8Array(v.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255))), 1, 1); t.needsUpdate = true; return t }

/** Makes the support of a work ready to hang into the work's own group, with its soft shadow; so it moves, turns, grows and goes with the work. */
export function dress(scene: THREE.Object3D, root: THREE.Object3D, uniforms: Uniforms): THREE.Group {
  const out = new THREE.Group(), at: number[] = [], v = new THREE.Vector3(), turn = root.quaternion, k = root.scale.x || 1; out.name = 'rest'; scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const std = m.material as THREE.MeshStandardMaterial, g = m.geometry, p = g.attributes.position, ix = g.index, c = std.color.clone().convertLinearToSRGB()
    for (let i = 0, n = ix ? ix.count : p.count; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld).multiplyScalar(k).applyQuaternion(turn); at.push(v.x, v.y, v.z) }
    if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(p.count * 4).fill(255), 4, true)); if (!g.attributes.normal) g.computeVertexNormals()
    m.material = workMaterial(uniforms, { map: dot(c.r, c.g, c.b, 1), nrm: null, mr: dot(1, std.roughness, std.metalness, 1), up: true, shine: shineOf(std) }); std.dispose()
  })
  out.add(scene); const s = shadeOf(at); if (!s) return out
  const map = new THREE.DataTexture(s.data, s.size, s.size, THREE.RedFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true
  const back = turn.clone().invert(), g = new THREE.BufferGeometry(), y = s.low + LIFT, corner = (x: number, z: number) => v.set(x, y, z).applyQuaternion(back).divideScalar(k).toArray()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...corner(s.min[0], s.min[1]), ...corner(s.max[0], s.min[1]), ...corner(s.max[0], s.max[1]), ...corner(s.min[0], s.max[1])]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 2, 1, 0, 3, 2])
  const shade = new THREE.Mesh(g, shadeMaterial(map)); shade.name = 'shade'; shade.renderOrder = -1; out.add(shade); return out
}
