import * as THREE from 'three'
import { answersAfter, otherOf, sideOf, SOUNDERS } from '../world/voice'
import { tell } from './events'
import { raw, type Uniforms } from './glsl'
import { DEEP } from './deep'
import { ANSWERS, LIFE, MANY } from './waves'

const REST = 0.35
interface Stroke { i: number; at: number; still: boolean }
let strokes: Stroke[] = [], rings: { i: number; at: number }[] = []
const now = () => performance.now() / 1000
/** Strikes gong 0 or 1, or blows great horn 2 or 3. A wave runs from it through the leaves, the horns answer as it passes, and its fellow last. `still`: for whoever wants less motion the leaves only gleam. */
export function strikeVoice(i: number, still = false, at = now()) {
  if (!SOUNDERS[i] || strokes.some((s) => s.i === i && at - s.at < REST)) return false
  strokes = strokes.filter((s) => at - s.at < LIFE)
  if (strokes.length < MANY) strokes.push({ i, at, still })
  if (!still) rings = [...rings.filter((r) => at - r.at < 1), { i, at }, { i: otherOf(i), at: at + answersAfter(i) }]
  tell({ k: 'sounder', i }); return true
}
/** The gong or horn from which a ring of light is due now, if any. */
export function ringDue(at = now()): number | null { const r = rings.find((q) => q.at <= at); if (!r) return null; rings = rings.filter((q) => q !== r); return at - r.at < 0.5 ? r.i : null }

/** Seen by no camera. */
const NOWHERE = new THREE.Layers(); NOWHERE.disableAll()
/** No leaf leaves its place by more metres. */
const AWAY = 0.8
interface Part { m: THREE.Mesh; rest: THREE.Material; moved: THREE.RawShaderMaterial; /** Around the shape at rest, and around all places a leaf swings to. */ round: THREE.Sphere; wide: THREE.Sphere }
/** Swaps the skins of leaves and horns for their moving twins while a wave runs, and back. At rest nothing of this is drawn: the room has the programs and the picture it had. */
export class Waves {
  readonly u = { uWave: { value: Array.from({ length: MANY }, () => new THREE.Vector4(-1, 0, 0, 0)) } }
  private twins = new Map<THREE.Material, THREE.RawShaderMaterial>()
  private parts: Part[] = []
  private on = false
  /** Hidden shapes that carry the twins, so that their programs are made with those of the room. */
  readonly early = new THREE.Group()
  constructor() { this.early.name = 'waves'; this.early.visible = false }
  get running() { return this.on }
  add(m: THREE.Mesh, skin: string) {
    const rest = m.material as THREE.RawShaderMaterial, k = ANSWERS[skin]; if (!k || !m.geometry.getAttribute('uv2') || !m.geometry.getAttribute('uv3')) return
    let moved = this.twins.get(rest)
    if (!moved) {
      moved = raw(rest.vertexShader, rest.fragmentShader, { ...(rest.uniforms as Uniforms), ...this.u, uAnswer: { value: k } }, { defines: { ...rest.defines, WAVES: '' }, side: rest.side, alphaToCoverage: rest.alphaToCoverage }); moved.userData = { ...rest.userData }
      this.twins.set(rest, moved); const e = new THREE.Mesh(m.geometry, moved); e.visible = false; e.raycast = () => {}; this.early.add(e)
    }
    const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const known = this.parts.find((p) => p.m.geometry === g), round = known?.round ?? g.boundingSphere!, wide = known?.wide ?? new THREE.Sphere(round.center.clone(), round.radius + AWAY)
    this.parts.push({ m, rest, moved, round, wide }); if (this.on) this.put(this.parts[this.parts.length - 1], true)
  }
  private put(p: Part, on: boolean) {
    p.m.material = on ? p.moved : p.rest; p.m.geometry.boundingSphere = on ? p.wide : p.round
    for (const c of p.m.children) if (c.name === DEEP) { if (on && c.layers !== NOWHERE) { c.userData.layers = c.layers; c.layers = NOWHERE } else if (!on && c.userData.layers) { c.layers = c.userData.layers as THREE.Layers; delete c.userData.layers } } // a depth drawn beforehand would stand where the leaf hung; the copy of a cut-out skin shares its layers with the skin, so they are changed for others and never emptied
  }
  step(at = now()) {
    const live = strokes.filter((s) => at - s.at < LIFE), on = live.length > 0; if (!on && !this.on) return
    this.u.uWave.value.forEach((v, k) => { const s = live[k]; if (s) v.set(Math.max(0, at - s.at), SOUNDERS[s.i].way, sideOf(s.i), s.still ? 0 : 1); else v.set(-1, 0, 0, 0) })
    if (on !== this.on) { this.on = on; for (const p of this.parts) this.put(p, on) } else if (on) for (const p of this.parts) if (p.m.children.some((c) => c.name === DEEP && c.layers !== NOWHERE)) this.put(p, true)
  }
  dispose() { if (this.on) for (const p of this.parts) this.put(p, false); this.on = false; this.early.removeFromParent(); this.early.clear(); for (const t of this.twins.values()) t.dispose(); this.twins.clear(); this.parts = [] }
}
