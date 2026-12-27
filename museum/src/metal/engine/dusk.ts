import * as THREE from 'three'
import { HEAD, raw } from './glsl'
import { inAir, openingIn, type End } from './shut'

/** Where a finished room leads to one that is still on its way, its doorway shows a quiet dark until that room is there: no plain walls, and no hole in the building. */
const HIGH = 2.6, BACK = 0.12, LONG = 0.7
/** Ways into the open air stay open, for the sky and the valley are what one sees there. A bell is no open air: its doorway is dark. */
export const dusky = (from: string, to: string, open: (id: string) => boolean) => to !== 'gong' && from !== 'gong' && (inAir(to) || !open(to))
/** How dark a doorway is after `dt` seconds more: at once while its room is missing, and softly gone when it has come. */
export const dusk = (now: number, here: boolean, dt: number, still = false) => (here ? (still ? 0 : Math.max(0, now - dt / LONG)) : 1)
/** The doorway as the room's own shapes leave it free, or as the plan tells it where no frame closes it; null where a wall stands there. */
export function doorway(end: End, floor: number, each: Parameters<typeof openingIn>[0]): number[] | null {
  const o = openingIn(each, end, floor); if (o === 'shut') return null
  const { at, out } = end, w = (typeof o === 'object' ? o.half : end.wide / 2) + 0.03, high = typeof o === 'object' ? o.high + 0.03 : HIGH, p = (x: number, y: number) => [at[0] - out[1] * x + out[0] * BACK, floor + y, at[1] + out[0] * x + out[1] * BACK]
  return [...p(-w, -0.02), ...p(w, -0.02), ...p(w, high), ...p(-w, high)]
}
export function duskOf(corners: number[], to: string, turned: THREE.Matrix4, tone: readonly [number, number, number] = [0.006, 0.005, 0.004]): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.applyMatrix4(turned); g.computeBoundingSphere()
  const m = new THREE.Mesh(g, raw(`${HEAD}in vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `${HEAD}uniform float uDusk;uniform vec3 uTone;out vec4 o;void main(){o=vec4(uTone*uDusk,uDusk);}`, { uDusk: { value: 1 }, uTone: { value: new THREE.Vector3(...tone) } }, { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide }))
  m.name = `dark way to ${to}`; m.renderOrder = 6; m.userData.dusk = to; return m
}
