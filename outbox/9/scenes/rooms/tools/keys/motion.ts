import { Matrix4, Vector3, type Mesh, type Object3D } from 'three'

/** Moving parts: `turn` goes round without end (a slow one is only a long period), `swing` goes out by `angle` degrees and back, `stretch` grows along the height from `low`. */
export interface Moving { part: string; kind: 'turn' | 'swing' | 'stretch'; at: number[]; axis: number[]; period: number; angle?: number; low?: number; ease?: string; coals?: Coals }
/** Coals that brighten with a bellows: the meshes of `part` glow `low` to `high` times as much as their skin says. */
export interface Coals { part: string; low: number; high: number }
interface Job { p: Moving; axis: Vector3; there: Matrix4; back: Matrix4; nodes: { node: Mesh; base: Matrix4; up: Matrix4 }[] }

const soft = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
export const EASE: Record<string, (t: number) => number> = {
  sway: (t) => 0.5 - 0.5 * Math.cos(t * 2 * Math.PI),
  /** A ladle that tips, holds while the metal runs, and comes back. `stream` keeps its time: the metal falls once the ladle is over, and breaks off as it rises. */
  pour: (t) => soft(0.08, 0.2, t) - soft(0.55, 0.67, t),
  stream: (t) => soft(0.19, 0.2, t) - soft(0.56, 0.57, t),
  'lift and fall': (t) => (t < 0.68 ? Math.sin((t / 0.68) * (Math.PI / 2)) : Math.max(0, 1 - ((t - 0.68) / 0.17) ** 2)),
}
/** The air of a bellows that moves by `lift and fall`: it comes while the board falls, and what it wakes dims slowly after. `t` goes from 0 to 1. */
export function airOf(t: number) { const up = Math.min(1, Math.max(0, (t - 0.68) / 0.12)); return Math.max(t < 0.8 ? up * up * (3 - 2 * up) : 0, Math.exp(-((t + 0.2) % 1) / 0.2)) }
/** The heat of a cup under a `stream`: it comes with the metal and cools slowly after. */
export function heatOf(t: number) { return t < 0.56 ? soft(0.195, 0.24, t) : Math.exp(-(t - 0.56) / 0.12) }
/** How many times its own light the coals of a bellows give at `time`. */
export function glowOf(p: Moving, time: number) { return p.coals ? p.coals.low + (p.coals.high - p.coals.low) * (p.ease === 'stream' ? heatOf : airOf)((((time / p.period) % 1) + 1) % 1) : 1 }
/** The movement at `time` in seconds, in the room's own frame. */
export function movementOf(p: Moving, time: number, out: Matrix4, axis = new Vector3(p.axis[0], p.axis[1], p.axis[2]).normalize()) {
  const t = (((time / p.period) % 1) + 1) % 1, ease = EASE[p.ease ?? 'sway'] ?? EASE.sway
  if (p.kind === 'turn') return out.makeRotationAxis(axis, t * 2 * Math.PI)
  if (p.kind === 'swing') return out.makeRotationAxis(axis, (ease(t) * (p.angle ?? 0) * Math.PI) / 180)
  return out.makeScale(1, (p.low ?? 1) + (1 - (p.low ?? 1)) * ease(t), 1)
}
/** Moves meshes by their matrices alone: nothing is sent to the card but the matrix every mesh sends anyway. The mesh keeps its own matrix, and that of the groups around it, which hold the scale of packed shapes. */
export class Motion {
  private jobs: Job[]
  private m = new Matrix4()
  readonly missing: string[] = []
  constructor(parts: Moving[], levels: (Object3D | null)[], belongs: (o: Object3D, part: string) => boolean) {
    const meshes: Mesh[] = [], tops = new Set(levels); for (const l of levels) l?.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh) })
    const over = (o: Object3D) => { const m = new Matrix4(); if (tops.has(o)) return m; for (let g = o.parent; g; g = g.parent) { m.premultiply(g.matrix); if (tops.has(g)) break } return m }
    this.jobs = parts.map((p) => {
      const nodes = meshes.filter((o) => belongs(o, p.part)).map((node) => { node.updateMatrix(); node.matrixAutoUpdate = false; const g = over(node); return { node, base: node.matrix.clone().premultiply(g), up: g.invert() } }); if (!nodes.length) this.missing.push(p.part)
      return { p, nodes, axis: new Vector3(p.axis[0], p.axis[1], p.axis[2]).normalize(), there: new Matrix4().makeTranslation(p.at[0], p.at[1], p.at[2]), back: new Matrix4().makeTranslation(-p.at[0], -p.at[1], -p.at[2]) }
    })
  }
  get size() { return this.jobs.reduce((n, j) => n + j.nodes.length, 0) }
  /** Only what is shown is moved. */
  tick(time: number) {
    for (const j of this.jobs) { let m: Matrix4 | null = null; for (const { node, base, up } of j.nodes) { if (!node.visible) continue; m ??= movementOf(j.p, time, this.m, j.axis).premultiply(j.there).multiply(j.back); node.matrix.multiplyMatrices(m, base).premultiply(up); node.updateMatrixWorld(true) } }
  }
}
/** Embers breathe: a slow wave over the glow, by the place in metres. For the fragment program of a skin that `motion.embers.skin` names. */
export const EMBERS = `
float breathe(vec3 at,float time){vec2 p=at.xz/2.4;float a=sin(p.x*2.1+time*.315+1.7*sin(p.y*1.3))*sin(p.y*1.7-time*.1953+1.1*sin(p.x*1.9));return mix(.55,1.45,.5+.5*a);}
`
