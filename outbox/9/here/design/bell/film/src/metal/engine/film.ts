import * as THREE from 'three'
import { captionAt, FILM_CUES, FILM_STOPS, filmAt, linesOf } from '../content/film'
import type { FilmStop } from '../content/types'
import { arrival, type Pose } from '../world/before'
import { zoneIn, type ZoneId } from '../world/plan'
import type { Engine } from './engine'
import { tell } from './events'
import { get, set, type Hour } from './state'

export const KEYS: FilmStop[] = FILM_STOPS.map((k) => ({ ...k }))
const look = new THREE.Vector3()
export function endOf(keys: readonly FilmStop[]): Pose {
  const { p, l } = keys[keys.length - 1], [x, z, yaw, , y] = arrival('link'); if (Math.hypot(p[0] - x, p[2] - z) > 0.5) return [x, z, yaw, 0, y]
  const d = [l[0] - p[0], l[1] - p[1], l[2] - p[2]]; return [x, z, (Math.atan2(d[0], -d[2]) * 180) / Math.PI, (Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI, y]
}
export class Film {
  playing = false
  t = 0
  end = 0
  home: Pose | null = null
  over: (() => void) | null = null
  private then: (() => void) | null = null
  private hour: Hour | null = null
  private heard = 0
  hours = false
  constructor(private e: Engine) {}
  get aerial() { return false }
  get zone(): ZoneId { const { x, y, z } = this.e.camera.position, q = zoneIn(x, y, z); return q === 'link' || q === 'chain' ? q : 'cymbals' }
  play(from = 0, to = KEYS[KEYS.length - 1].t, then: (() => void) | null = null) { this.t = this.heard = from; this.end = to; this.playing = true; this.then = then; this.hour = null; this.home = this.over = null; set({ phase: 'film', open: null }); this.update(0) }
  stop() { if (!this.playing) return; this.playing = false; this.e.post.fade = 1; set({ caption: '', phase: 'walk' }) }
  leave() { const to = this.home; this.home = this.over = null; this.stop(); if (to) this.e.teleport(...to); else this.e.visitor.place(...endOf(KEYS)) }
  at(t: number, p: THREE.Vector3, l: THREE.Vector3) {
    const v = filmAt(KEYS, t); p.fromArray(v.p); l.fromArray(v.l); return v.i
  }
  update(dt: number) {
    this.t = Math.min(this.end, this.t + dt); const c = this.e.camera, i = this.at(this.t, c.position, look)
    c.up.set(0, 1, 0); c.lookAt(look); c.updateMatrixWorld()
    if (get().phase === 'film') { if (Math.abs(this.t - this.heard) < 1) for (const q of FILM_CUES) if (q.t > this.heard && q.t <= this.t) tell({ k: q.cue }); this.heard = this.t }
    let hr: Hour = 'day'; for (let k = 0; k <= i; k++) if (KEYS[k].hour) hr = KEYS[k].hour!
    if (this.hours && hr !== this.hour) { this.hour = hr; if (get().hour !== hr) this.e.setHour(hr) }
    set({ caption: captionAt(linesOf(KEYS), this.t), filmT: this.t / KEYS[KEYS.length - 1].t })
    if (this.t >= this.end) { if (this.over) { const o = this.over; this.over = null; return o() } if (this.home) return; const f = this.then; this.leave(); f?.() }
  }
}
