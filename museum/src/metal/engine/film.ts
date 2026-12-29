import * as THREE from 'three'
import { paceAt, WAITS } from './afar'
import { captionAt, FILM_STOPS, filmAt, linesOf } from '../content/film'
import type { FilmStop } from '../content/types'
import { openHour } from '../sky/sun'
import { arrival } from '../world/before'
import type { Engine } from './engine'
import { set, type Hour } from './state'

export const KEYS: FilmStop[] = FILM_STOPS.map((k) => ({ ...k }))
/** So long before the closed door of a bell that is still on its way the film stands still until it opens, seconds. */
const BEFORE = 0.8
export class Film {
  playing = false
  t = 0
  end = 0
  private then: (() => void) | null = null
  private hour: Hour | null = null
  private pace = 1
  private waited = 0
  hours = false
  constructor(private e: Engine) {}
  get aerial() { return false }
  play(from = 0, to = KEYS[KEYS.length - 1].t, then: (() => void) | null = null) { this.t = from; this.end = to; this.playing = true; this.then = then; this.hour = null; this.pace = 1; this.waited = 0; set({ phase: 'film', open: null }); this.update(0) }
  stop() { if (!this.playing) return; this.playing = false; set({ caption: '', phase: 'walk' }) }
  leave() { this.stop(); this.e.visitor.jump(...arrival('link')) }
  at(t: number, p: THREE.Vector3, l: THREE.Vector3) {
    const v = filmAt(KEYS, t); p.fromArray(v.p); l.fromArray(v.l); return v.i
  }
  update(dt: number) {
    /* While the great Bell is seen in its light form only, the flight stays far away from it, slower and slower. */ const here = this.e.arrived !== 'afar'; if (!here && dt > 0 && (this.waited += dt) > WAITS) this.t = this.end; this.pace += (paceAt(this.t, here) - this.pace) * (1 - Math.exp(-dt * 1.5)); dt *= Math.min(this.pace, here ? 1 : paceAt(this.t, false))
    const next = new THREE.Vector3(), c = this.e.camera, l = new THREE.Vector3(); if (dt > 0 && this.t > 0) this.at(Math.min(this.end, this.t + BEFORE), next, l)
    if (!(dt > 0 && this.t > 0) || this.e.house.doors.lets(c.position, next)) this.t = Math.min(this.end, this.t + dt)
    const i = this.at(this.t, c.position, l)
    c.up.set(0, 1, 0); c.lookAt(l); c.updateMatrixWorld()
    let hr: Hour | null = null /* a film that names no hour is shown at the one the visitor has */; for (let k = 0; k <= i; k++) if (KEYS[k].hour) hr = KEYS[k].hour!
    if (this.hours && hr && hr !== this.hour) { this.hour = hr; this.e.setHour(openHour(hr)) }
    set({ caption: captionAt(linesOf(KEYS), this.t), filmT: this.t / KEYS[KEYS.length - 1].t })
    if (this.t >= this.end) { const f = this.then; this.leave(); f?.() }
  }
}
