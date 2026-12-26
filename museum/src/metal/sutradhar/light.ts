/**
 * The curators' settings for the light of a room and of a work, over what the engine has just worked out for this picture.
 * The light on this building was made with it, so a room is not lit anew: what is seen of it is given brighter or darker.
 * The engine asks `touched()` first: with nothing set none of this is made or run, and all share the one exposure.
 */
import * as THREE from 'three'
import type { Tier } from '../engine/state'
import { soft } from './glide'
import { held, setting, settingsTurn, touched } from './lines'
import { TWEAKED, tweak } from './tweak'

type RGB = [number, number, number]
const lum = (c: readonly number[]) => 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]
/** A colour as bright as white, from cool (-1) to golden (1). */
export const warmer = (k: number): RGB => { const c = [1 + 0.18 * k, 1, 1 - 0.3 * k], l = lum(c); return c.map((x) => x / l) as RGB }
const any = (key: string) => held().some((r) => r.key === key)

export class RoomLight {
  private own = new Map<string, THREE.IUniform>()
  private goal = new Map<string, number>()
  private now = new Map<string, number>()
  private turn = -1
  /** A value on its way to what is set. */
  private soft(key: string, of: () => number, dt: number) {
    let to = this.goal.get(key); if (to === undefined) this.goal.set(key, (to = of()))
    const next = dt ? soft(this.now.get(key) ?? to, to, dt) : to; this.now.set(key, next); return next
  }
  /** The exposure a room's things are given with: the common one, unless the curators have set a brightness. */
  expo(room: string | undefined, common: THREE.IUniform): THREE.IUniform {
    if (!room || !any('rooms.light')) return common
    let u = this.own.get(room); if (!u) this.own.set(room, (u = { value: (common.value as number) * setting('rooms', 'light', { room }) })); return u
  }
  /** Once a picture, after the common exposure is known. */
  frame(expo: number, room: string, wb: THREE.Vector3, works: Iterable<{ piece: { id: string }; slot: { zone: string }; lamps?: Record<'uKey' | 'uRim', RGB>; uniforms: Record<string, THREE.IUniform> }>, idOf: (id: string) => string, dt: number) {
    if (this.turn !== settingsTurn()) { this.turn = settingsTurn(); this.goal.clear() }
    for (const [r, u] of this.own) u.value = expo * this.soft(`light ${r}`, () => setting('rooms', 'light', { room: r }), dt)
    wb.fromArray(warmer(this.soft('colour', () => setting('rooms', 'colour', { room }), dt)))
    if (LAMP_LINES.some(any)) for (const q of works) {
      const id = idOf(q.piece.id), at = { room: q.slot.zone, work: { type: 'sculptures', id } }, k = this.soft(`lamp ${q.piece.id}`, () => (setting('works', 'lamp', at) ? setting('rooms', 'lamps', at) * setting('works', 'lampStrength', at) : 0), dt), t = warmer(this.soft(`warm ${q.piece.id}`, () => Math.max(-1, Math.min(1, setting('rooms', 'lampsWarmth', at) + setting('works', 'lampWarmth', at))), dt))
      for (const [n, usual] of LAMPS) { const made = q.lamps?.[n] ?? usual; (q.uniforms[n].value as THREE.Vector3).set(made[0] * k * t[0], made[1] * k * t[1], made[2] * k * t[2]) }
    }
  }
}
/** The two lamps on a work as made (engine/works.ts). */
export const KEY_LIGHT: RGB = [1.5, 1.24, 0.92], RIM_LIGHT: RGB = [0.2, 0.24, 0.32]
const LAMP_LINES = ['rooms.lamps', 'rooms.lampsWarmth', 'works.lamp', 'works.lampStrength', 'works.lampWarmth']
const LAMPS = [['uKey', KEY_LIGHT], ['uRim', RIM_LIGHT]] as const

/** The surface of a work: its colour, and how dull it is. null: as made, and it is drawn with the museum's one program. */
export function finishOf(id: string): THREE.Vector4 | null {
  if (!touched()) return null
  const at = { work: { type: 'sculptures', id } }, shine = setting('works', 'finish', at), tint = setting('works', 'tint', at); if (shine === 1 && !tint) return null
  const c = new THREE.Color(tint || '#ffffff'); return new THREE.Vector4(c.r, c.g, c.b, 1 / shine)
}
export const finished = (fs: string) => tweak(tweak(tweak(fs, TWEAKED.has, 1), TWEAKED.tint, 1), TWEAKED.rough, 1)

/** One level of quality with what is set for it. */
export const ofGrade = <T extends { dpr: number }>(t: T, quality: Tier): T => (touched() ? { ...t, dpr: t.dpr * setting('quality', 'sharp', { quality }) } : t)
/** The last pass with another contrast, round a middle grey; the text as it is when none is set. */
export function graded(fs: string, quality: Tier): string { const k = setting('quality', 'grade', { quality }); return k === 1 ? fs : tweak(fs, TWEAKED.grade, k) }
/** The sky's program with another sun, glow, veil or wind, asked once when the sky is made. */
export function skied(fs: string): string {
  if (!touched()) return fs
  const sun = setting('sky', 'sun'), glow = setting('sky', 'sunset'), veil = setting('sky', 'clouds'), wind = setting('sky', 'wind'); let out = fs
  if (glow !== 1) out = tweak(out, TWEAKED.glow, glow); if (sun !== 1) out = tweak(out, TWEAKED.sun, sun); if (veil) out = tweak(out, TWEAKED.veil, veil); if (wind !== 1) out = tweak(out, TWEAKED.wind, wind)
  return out
}
