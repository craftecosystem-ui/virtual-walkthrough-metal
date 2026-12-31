import * as THREE from 'three'
import { HEAD, raw } from './glsl'
import { inAir, openingIn, type End } from './shut'

/** Where a finished room leads to one that is still on its way, its doorway shows a quiet dark until that room is there: no plain walls, and no hole in the building. */
const HIGH = 2.6, /** So far behind the end of the way the plate stands, metres. */ DEPTH = 0.12, MORE = 0.8, UNDER = 0.3, /** Before the hall below the wall of the great Bell stands 0.4 m behind the end of the way, with an opening 2.8 m wide and 3.2 m high, and the arch of the landing 0.6 m behind it. The plate stands between the two and reaches a little past that opening: before the wall, and higher than its opening, it was a bare slab that hid the frame. */ PORCH = { half: 1.5, high: 3.4, back: 0.5 }
/** So long a door takes to open, seconds. */
export const LONG = 0.7
/** Ways into the open air stay open, for the sky and the valley are what one sees there. A bell is no open air: its doorway is dark. And from the landing under the great bell the way out is dark until the crossing is there: without its floor one looked past the porch into the air. */
export const dusky = (from: string, to: string, open: (id: string) => boolean) => to !== 'gong' && from !== 'gong' && (inAir(to) || from.startsWith('mouth-') || !open(to))
/** Behind the closed gate of a storey stands a second, darker plate: past the scallops of its arch one saw from the side between leaf and wall into the black. */
export const SECOND = { back: 0.4, keep: 0.35 }
/** The plate of a closed gate stands a little farther behind the end of its way than other plates. The wall of the core is round and falls away from the hall: at the two edges of the arch it lies 13 cm behind its middle, and the plate stood out of it there as two dark strips above the leaves. */
export const GATE = 0.17
/** Where the plate of a closed gate stands, metres from the middle of the shaft along the way. */
export const plateAt = ({ at }: Pick<End, 'at'>) => Math.hypot(at[0], at[1]) - GATE
/** The two doorways of the hall below. Through the bridge behind them one sees the Chain, the shore and the bells: with the bridge alone one looked past its end into the bare sky. So they stay closed until the open air is here too. */
export const toTheAir = (from: string, to: string) => /^mouth-(north|south)$/.test(from) && to.startsWith('cross-')
/** The doors of the Hold onto its three bridges, which hang in the open air too. */
export const overTheAir = (from: string, to: string) => /^hold-(engine|east|west)$/.test(from) && to.startsWith('hold-bridge')
/** Some rooms bring their own leaves for a way, which stay shut until the room behind is there: the Crown's stand in a portal over a low wall. The plain plate stood before them there, wider than the portal, as a dark door alone against the sky. It bars the way as ever, and is drawn only when that room will not come, for then the leaves open. Gives the room they wait for. */
export function ownLeaves(moves: Readonly<Record<string, unknown>> | undefined, { at }: Pick<End, 'at'>, floor: number, turned: THREE.Matrix4): string | null {
  const p = new THREE.Vector3(); for (const m of Object.values(moves ?? {})) { const { at: a, waits } = (typeof m === 'object' && m ? m : {}) as { at?: [number, number, number]; waits?: string }; if (!a || !waits) continue; p.set(...a).applyMatrix4(turned); if (Math.hypot(p.x - at[0], p.z - at[1]) < 2.5 && Math.abs(p.y - floor) < 1) return waits } return null
}
/** How dark a doorway is after `dt` seconds more: at once while its room is missing, and softly gone when it has come. */
export const dusk = (now: number, here: boolean, dt: number, still = false) => (here ? (still ? 0 : Math.max(0, now - dt / LONG)) : 1)
/** The doorway as the room's own shapes leave it free; null where a wall stands there. Where no frame closes it at the end of the way, the plate is larger than the plan's door on every side: the frame before it, the walls and the floor cover what is too much, and nothing is seen past its edge. */
export function doorway(end: End, floor: number, each: Parameters<typeof openingIn>[0], BACK = DEPTH): number[] | null {
  const o = openingIn(each, end, floor); if (o === 'shut') return null
  const { at, out } = end, free = typeof o === 'object' ? o : null, porch = end.from.startsWith('cross-') && end.to.startsWith('mouth-')
  /* The narrowest place of a frame lies before the plate, and past it one sees more than its width: the plate goes on behind the frame as far as the frame hides it. */
  let half = free ? free.half : end.wide / 2 + MORE, top = free ? free.high : HIGH + MORE
  if (free) {
    const covers = (x: number, y: number) => free.wall(x, y) < BACK - 0.03, up = Array.from({ length: Math.floor(top / 0.2) }, (_, i) => 0.1 + i * 0.2), across = Array.from({ length: Math.floor(half / 0.1) }, (_, i) => 0.05 + i * 0.1), w0 = half, t0 = top
    while (half < w0 + MORE && up.every((y) => covers(half + 0.02, y) && covers(-half - 0.02, y))) half += 0.04
    while (top < t0 + MORE && across.every((x) => covers(x, top + 0.02) && covers(-x, top + 0.02))) top += 0.04
    half = Math.max(w0 + 0.03, half - 0.04); top = Math.max(t0 + 0.03, top - 0.04)
  }
  /* From a crossing one looks into the landing through a second opening above the door as well. */
  if (porch) { half = PORCH.half; top = PORCH.high; BACK = PORCH.back }
  /* The floor ends a hand's breadth before the plate: whoever stands before it or comes down a flight towards it looks under an edge that ends at the floor. */
  const w = half, high = top, low = -UNDER, p = (x: number, y: number) => [at[0] - out[1] * x + out[0] * BACK, floor + y, at[1] + out[0] * x + out[1] * BACK]
  return [...p(-w, low), ...p(w, low), ...p(w, high), ...p(-w, high)]
}
/** So near before the closed leaf nobody comes: half a step on the eye would be in it, and what lies behind it is not here. `far`: farther behind it the border of the next room has been passed at every door. */
const LEAF = { near: 0.2, far: 2.5, side: 0.5 }
/** How far an eye is behind the place where it would touch the closed leaf at the end of a way, metres, below nought before it; null beside the way and on another storey. */
export function behindLeaf({ at, out, wide }: Pick<End, 'at' | 'out' | 'wide'>, floor: number, eye: { x: number; y: number; z: number }): number | null {
  const x = eye.x - at[0], z = eye.z - at[1], k = x * out[0] + z * out[1] - (DEPTH - LEAF.near); return Math.abs(z * out[0] - x * out[1]) < wide / 2 + LEAF.side && eye.y > floor && eye.y < floor + HIGH && k > -LEAF.far && k < LEAF.far ? k : null
}
/** Whether somebody who is set down at `p` and looks along `yaw` has this closed leaf before him, a few steps away: then he would see boards, and not the place he asked for. */
export function facesLeaf({ at, out }: Pick<End, 'at' | 'out'>, floor: number, p: { x: number; y: number; z: number }, yaw: number): boolean {
  const x = at[0] - p.x, z = at[1] - p.z, d = Math.hypot(x, z); return d < 8 && Math.abs(p.y - floor) < 1.5 && x * out[0] + z * out[1] > 0 && (d < 0.5 || (x * Math.sin(yaw) - z * Math.cos(yaw)) / d > 0.64)
}
/** The way into a bell: it has no frame, for the bell hangs over its gallery, and one goes in under its rim between the two ends of the railing. Measured on all sixteen ways: the gap is 2.48 m wide and the rim hangs 2.15 m over the deck, half a metre to a metre behind the edge of the gallery; at Gold it is 2.26 m and 2.1 m. The door fills this gap and nothing more. `back`: the door and the band beside it stand so far inside the edge of the gallery, just behind the railing. */
export const GAP = { half: 1.24, high: 2.15, back: 0.38 }, GOLD = { half: 1.13, high: 2.1 }
/** `depth`: how far its left and its right edge lie behind the middle of the way at the edge of the gallery, which seldom runs square to the bridge. */
export function underRim({ at, out, to }: End, floor: number, depth: readonly [number, number] = [GAP.back, GAP.back], rise = 0): number[] {
  const { half, high: gap } = to === 'gold' ? GOLD : GAP, high = gap + rise
  const p = (x: number, y: number) => { const k = depth[x < 0 ? 0 : 1]; return [at[0] - out[1] * x + out[0] * k, floor + y, at[1] + out[0] * x + out[1] * k] }
  return [...p(-half, -0.02), ...p(half, -0.02), ...p(half, high), ...p(-half, high)]
}
export function duskOf(corners: number[], to: string, turned: THREE.Matrix4, tone: readonly [number, number, number] = [0.006, 0.005, 0.004], index = [0, 1, 2, 0, 2, 3]): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex(index); g.applyMatrix4(turned); g.computeBoundingSphere()
  const m = new THREE.Mesh(g, raw(`${HEAD}in vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `${HEAD}uniform float uDusk;uniform vec3 uTone;out vec4 o;void main(){o=vec4(uTone*uDusk,uDusk);}`, { uDusk: { value: 1 }, uTone: { value: new THREE.Vector3(...tone) } }, { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, side: THREE.DoubleSide }))
  /* While it is wholly dark it hides what lies behind it from what is drawn later too: flames and sparks burnt in the dark there without their lamps. */
  m.onBeforeRender = () => { const s = m.material as THREE.RawShaderMaterial; s.depthWrite = (s.uniforms.uDusk.value as number) >= 1 }
  m.name = `dark way to ${to}`; m.renderOrder = 6; m.userData.dusk = to; return m
}
