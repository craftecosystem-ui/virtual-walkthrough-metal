import * as THREE from 'three'
import { captionAt, FILM_STOPS, filmAt, linesOf } from '../content/film'
import type { FilmStop } from '../content/types'
import { openHour } from '../sky/sun'
import { arrival } from '../world/before'
import type { Engine } from './engine'
import { get, set, type Hour } from './state'

export const KEYS: FilmStop[] = FILM_STOPS.map((k) => ({ ...k }))
export class Film {
  playing = false
  t = 0
  end = 0
  private then: (() => void) | null = null
  private hour: Hour | null = null
  hours = false
  constructor(private e: Engine) {}
  get aerial() { return false }
  play(from = 0, to = KEYS[KEYS.length - 1].t, then: (() => void) | null = null) { this.t = from; this.end = to; this.playing = true; this.then = then; this.hour = null; set({ phase: 'film', open: null }); this.update(0) }
  stop() { if (!this.playing) return; this.playing = false; set({ caption: '', phase: 'walk' }) }
  leave() { this.stop(); this.e.visitor.place(...arrival('link')) }
  at(t: number, p: THREE.Vector3, l: THREE.Vector3) {
    const v = filmAt(KEYS, t); p.fromArray(v.p); l.fromArray(v.l); return v.i
  }
  update(dt: number) {
    this.t = Math.min(this.end, this.t + dt); const c = this.e.camera, l = new THREE.Vector3(), i = this.at(this.t, c.position, l)
    c.up.set(0, 1, 0); c.lookAt(l); c.updateMatrixWorld()
    let hr: Hour | null = null /* a film that names no hour is shown at the one the visitor has */; for (let k = 0; k <= i; k++) if (KEYS[k].hour) hr = KEYS[k].hour!
    if (this.hours && hr && hr !== this.hour) { this.hour = hr; this.e.setHour(openHour(hr)) }
    set({ caption: captionAt(linesOf(KEYS), this.t), filmT: this.t / KEYS[KEYS.length - 1].t })
    if (this.t >= this.end) { const f = this.then; this.leave(); f?.() }
  }
}
