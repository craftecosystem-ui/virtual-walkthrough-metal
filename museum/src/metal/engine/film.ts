import * as THREE from 'three'
import { paceAt, WAITS } from './afar'
import { lastByte } from './again'
import { cutAfter, gongAt, ridesOf } from '../content/course'
import { captionAt, FILM_STOPS, filmAt, linesOf, TOUR_STOPS } from '../content/film'
import type { FilmStop } from '../content/types'
import { openHour } from '../sky/sun'
import { closed } from '../sutradhar/shown'
import { arrival } from '../world/before'
import { EYE, groundY, raiseFor, SHAFT, THE_GONG, walkable, zoneIn, zoneOf } from '../world/plan'
import type { Engine } from './engine'
import { tell } from './events'
import type { InSight } from './works'
import { get, set, setWeather, weatherOf, type Hour, type Weather } from './state'

/** The stops of the film through the museum, replaced in place when the studio publishes a different one. */
export const KEYS: FilmStop[] = TOUR_STOPS.map((k) => ({ ...k }))
/** The flight on entering. It is the build's own. */
export const ARRIVAL: readonly FilmStop[] = FILM_STOPS
/** So long before the closed door of a bell that is still on its way the film stands still until it opens, seconds. */
const BEFORE = 0.8
/** So far ahead the film asks for its rooms, and at such steps it looks along its way, seconds. */
const AHEAD = 14, LOOK = 0.7
/** What comes later is asked for as far as there is memory for it, at fixed seconds, so that each of these views is looked up only once. */
const LATER = 90, EACH = 2, /* it looks so much farther with every look, to the end of the film: all at once would hold a picture up */ FARTHER = 6
/** The leaves on the way open so long before the eye comes, seconds; and so many places are looked at with one picture. */
const SOON = 3.2, AT_ONCE = 3
/** It looks again so often, and grows slower over so many seconds before a place that is not here yet. */
const AGAIN = 0.25, SLOWS = 2.5
/** The dark before a cut begins so long before it, seconds. */
const DUSK = 0.3
/** So long it stands still, seconds, while nothing at all comes. As long as rooms come in it waits; then it goes on at the end of the ride before it, or at the next place that is here. */
const STILL = 60
/** After so long in the dark it says that it is loading, ms. */
const SAYS = 3000
/** In the light it says so once it has lost two seconds, whether it stands or creeps, and no longer when it has made them good: at full pace it gains one and a half with each second. It never counts more than `most`. */
const LOST = { says: 2, quiet: 0.5, most: 3, gains: 1.5 }
/** Works are asked for so far ahead, seconds: they are small and many, and one after the other they held the pace up. */
const WORKS = 30
/** But never before it has stood still for so many seconds of its own, a twentieth for each picture at most: a slow machine opens no door in fifteen pictures. */
const DRAWN = 8
/** How far to every side of the eye a floor is looked for when somebody leaves the film, metres. */
const BESIDE = 9

/** A place of the film's way, and where it looks from there. */
export class Place extends THREE.Vector3 { to = new THREE.Vector3(); clone() { const p = new Place(this.x, this.y, this.z); p.to.copy(this.to); return p as this } }

export class Film {
  playing = false
  t = 0
  end = 0
  /** The film through the museum, not the flight on entering. */
  tour = false
  private then: (() => void) | null = null
  private hour: Hour | null = null
  private pace = 1
  private waited = 0
  hours = false
  /** Makes a change under the soft dark, which stays until what one sees then is here (ui/session.ts, `cut`). */
  dips: (change: () => void) => void = (change) => change()
  /** Where the eye will be in the next seconds: the leaves there open before it comes. */
  soon: THREE.Vector3[] = []
  /** The next place of the way whose works are not here, for the works to be fetched there too. */
  next: Place | null = null
  /** Where the eye is now, and where it looks. */
  readonly place = new Place()
  /** The heights between which the gong carries the film now or in a moment, and where to. */
  ride: { way: readonly [number, number]; goal: string } | null = null
  /** Whether it has stood still, or been dark, for a while because something is on its way. */
  get waits() { const now = performance.now(); return this.playing && this.tour && (this.slow || (this.dark > 0 && now - this.dark > SAYS)) }
  private dark = 0
  /** Seconds lost of late by going slower than the film's own pace, and whether it says so. */
  private lost = 0
  private slow = false
  /** What is seen from the places of the next half minute whose works are not here, in the order of the way. */
  works: InSight[] = []
  /** Seconds ahead at which something was not here when they were looked at. */
  private gaps: number[] = []
  private reach = LATER
  /** Where it went on when nothing came any more. */
  private left = -Infinity
  /** Up to which second everything is here. */
  clear = 0
  private to: number | null = null
  private ending = false
  private looked = 0
  private looks: Generator<void> | null = null
  private since = 0
  private stoodFor = 0
  /** When something for the next seconds was last on its way. */
  private awaited = 0
  /** The way ahead leads into a room that is closed at present. */
  private shut = false
  private weather: { was: Weather; now: Weather } | null = null
  constructor(private e: Engine) {}
  get aerial() { return false }
  /** The eye flies over open ground: there the table of sights, which knows only floors, names nothing. */
  get flies() { return this.playing && (!this.tour || this.e.camera.position.y > 0 && Math.hypot(this.e.camera.position.x, this.e.camera.position.z) > 60 && !this.e.house.onFloor) }
  get stops(): readonly FilmStop[] { return this.tour ? KEYS : ARRIVAL }
  get length() { const l = this.stops; return l[l.length - 1].t }
  play(from = 0, to = ARRIVAL[ARRIVAL.length - 1].t, then: (() => void) | null = null) { this.tour = false; this.begin(from, to, then) }
  /** The film through all levels, from any second of it. Called under the dark. */
  show(from = 0, then: (() => void) | null = null) { this.tour = true; from = this.from(from) ?? 0; this.weather = { was: weatherOf(get()), now: weatherOf(get()) }; this.hours = true; this.begin(from, KEYS[KEYS.length - 1].t, then) }
  private begin(from: number, to: number, then: (() => void) | null) { this.t = from; this.end = to; this.playing = true; this.then = then; this.hour = null; this.pace = 1; this.waited = this.stoodFor = this.looked = 0; this.looks = null; this.to = null; this.ending = false; this.reach = LATER; this.left = -Infinity; this.dark = this.lost = 0; this.slow = false; this.works = []; this.gaps = []; this.clear = from; set({ phase: 'film', open: null }); if (this.tour) this.opens(); this.update(0) }
  stop() {
    if (!this.playing) return; this.playing = false; this.soon = []; this.works = []; this.next = this.ride = null; this.to = null; this.e.house.trip = []; this.e.house.worksFirst = false
    /* the visitor's own weather comes back, unless he has chosen another meanwhile */ const w = this.weather; this.weather = null; if (w && w.now !== w.was && weatherOf(get()) === w.now) setWeather(w.was)
    set({ caption: '', phase: 'walk' })
  }
  leave() { const at = this.tour ? this.floor() : arrival('link'); this.stop(); this.e.visitor.jump(...at) }
  /** The nearest floor on which one can walk, looking where the film looked; from the open air the entrance. */
  private floor(): ReturnType<typeof arrival> {
    const c = this.e.camera, d = new THREE.Vector3(), { x, z } = c.position, y = c.position.y - EYE; c.getWorldDirection(d); const posts = this.e.obstacles(), yaw = (Math.atan2(d.x, -d.z) * 180) / Math.PI, pitch = Math.max(-25, Math.min(25, (Math.asin(d.y) * 180) / Math.PI))
    for (let r = 0; r <= BESIDE; r += 0.5) for (let k = 0; k < (r ? 16 : 1); k++) {
      const u = x + Math.sin((k * Math.PI) / 8) * r, w = z - Math.cos((k * Math.PI) / 8) * r; if (Math.hypot(u, w) < SHAFT.r + SHAFT.wall + 1.2 || !walkable(u, w, y)) continue; const on = groundY(u, w, y); if (Math.abs(on - y) > 7) continue
      const open = (a: number, b: number) => walkable(a, b, on) && Math.abs(groundY(a, b, on) - on) < 0.5; if (![[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => open(u + a, w + b))) continue
      if (!posts.some((o) => (o.y0 ?? on) < on + 1.7 && (o.y1 ?? on) > on + 0.1 && Math.hypot(o.x - u, o.z - w) < o.r + 0.4)) return [u, w, yaw, pitch, on]
    }
    return arrival('link')
  }
  at(t: number, p: THREE.Vector3, l: THREE.Vector3) {
    const v = filmAt(this.stops, t); p.fromArray(v.p); l.fromArray(v.l); return v.i
  }
  /** Whether the room of this second is open at present: the museums' office may close any. */
  private open(t: number) { const [x, y, z] = filmAt(KEYS, t).p; return !closed(zoneOf({ x, y, z }, null)) }
  /** This second, or behind the next cut that leads into an open room; null when none does. */
  private from(t: number): number | null { while (!this.open(t)) { let k = 0; while (k < KEYS.length && !(KEYS[k].cut && KEYS[k].t > t)) k++; if (k === KEYS.length) return null; t = KEYS[k].t } return t }
  private ends(then: (() => void) | null = null) { this.ending = true; this.dips(() => { if (!this.playing) return; this.leave(); then?.() }) }
  /** To any second of the film, under the dark, also into a room that is not here yet. */
  go(t: number) { if (!this.playing) return; const was = this.to, at = this.from(Math.max(0, Math.min(this.end - 0.2, t))); if (at === null) return this.ends(); this.to = at; if (was === null) this.dips(() => this.lands()); else if (this.e.hidden) this.lands() }
  private lands() { if (!this.playing || this.to === null) return; this.t = this.clear = this.to; this.to = null; this.pace = 1; this.stoodFor = this.looked = 0; this.looks = null; this.opens(); this.update(0); this.e.post.snap = true; this.e.sight = null }
  /** The gong and the weather of this second at once: nobody sees them change. */
  private opens() { this.gong(); this.mood() }
  private mood() {
    let hr: Hour | null = null, sky: Weather | null = null; for (let k = 0; k < KEYS.length && KEYS[k].t <= this.t; k++) { if (KEYS[k].hour) hr = KEYS[k].hour!; if (KEYS[k].sky) sky = KEYS[k].sky! }
    if (hr && hr !== this.hour) { this.hour = hr; this.e.setHour(openHour(hr)) }
    if (this.weather) { const now = sky ?? this.weather.was; if (now !== this.weather.now) { this.weather.now = now; setWeather(now) } }
  }
  private gong() {
    const g = THE_GONG, { x, y, z } = this.e.camera.position, now = gongAt(KEYS, this.t); this.ride = null; if (!now) return
    const near = ridesOf(KEYS).find((r) => this.t > r.t0 - 6 && this.t < r.t1); if (near) this.ride = { way: [Math.min(near.y0, near.y1), Math.max(near.y0, near.y1)], goal: near.to }
    if (!now.ride) { const on = zoneIn(x, y - EYE + 0.2, z); if (on === 'dancer' || on === 'steps') { raiseFor(x, y - EYE, z); return } if (now.at && !(g.still && g.isOpen(now.at))) g.set(now.at); return }
    const k = (id: string) => g.stops.findIndex((s) => s.id === id), a = k(now.ride.from), b = k(now.ride.to); if (a < 0 || b < 0) return
    g.v = (gongAt(KEYS, this.t + 0.05)!.y - now.y) * 20 * this.pace; g.y = now.y; g.dy = 0; g.after = null; g.gate = now.gate; g.to = b; g.at = now.at === now.ride.to ? b : a; g.state = now.at === null ? 'moving' : now.at === now.ride.from ? 'closing' : 'opening'
  }
  /** Looks along the way: what is here, up to where, and what has to come. A few places with every picture, so that no picture is late for it; all at once only when the light comes back. */
  private look(now: number) {
    const dark = this.e.hidden; if (dark) { this.looks = null; this.looked = 0; for (const _ of this.along(true)); return }
    if (!this.looks) { if (this.looked && now - this.looked < AGAIN * 1000) return; this.looks = this.along(false); if (!this.looked) { this.looked = now; for (const _ of this.looks); this.looks = null; return } }
    this.looked = now; for (let k = 0; k < AT_ONCE; k++) if (this.looks.next().done) { this.looks = null; return }
  }
  private *along(dark: boolean): Generator<void> {
    const e = this.e, at = this.t, p = new Place(), l = p.to, was = new Place(), wish: Place[] = [], soon: THREE.Vector3[] = [], cut = cutAfter(KEYS, at), last = Math.min(this.end, at + (dark ? 0.1 : AHEAD) /* under the dark only the place itself */), rides = ridesOf(KEYS); let clear = last, first = Infinity, open = true, closes = false, next: Place | null = null, gate: string | null = null; this.at(at, was, was.to)
    /* a gap between two walls is in sight for half a second: found once, it is asked about again until all is here */ this.gaps = this.gaps.filter((u) => u > at && u <= last && !e.hereAt((this.at(u, p, l), p))); if (this.gaps.length) { first = Math.min(...this.gaps); this.at(first, p, l); next = p.clone(); wish.push(p.clone()) } const gap = next as Place | null; next = null
    for (let u = at; u <= last; u += LOOK) {
      /* what lies behind a cut is asked for, but only its own dark waits for it */ if (cut && u > cut.from) { open = false; if (u < cut.to) continue }
      this.at(u, p, l); wish.push(p.clone()); if (!open) { yield; continue } if (!this.open(u)) { closes = true; clear = Math.max(at, u - LOOK); open = false; continue } if (u - at < SOON) soon.push(p.clone())
      const ride = rides.find((r) => u >= r.t0 && u - LOOK < r.t0)
      if (u > at) gate = e.house.doors.closedOn(was, p); const lacks = ride ? this.lacking(ride.t0, ride.t1) : null, leaves = !!ride && !e.house.wayThere; if (gate || leaves || lacks || !e.hereAt(p)) { clear = Math.max(at, u - LOOK); open = false; next = e.hereAt(p) && lacks ? lacks : p.clone(); if (!e.hereAt(p) && !this.gaps.includes(u)) this.gaps.push(u) } was.copy(p); yield
    }
    const later: Place[] = []; if (!dark) for (let u = (Math.floor(last / EACH) + 1) * EACH; u <= Math.min(this.end, last + this.reach); u += EACH) if (this.open(u)) { this.at(u, p, l); later.push(p.clone()) }
    if (first - LOOK < clear) { clear = Math.max(at, first - LOOK); next = gap }
    if (!dark && last + this.reach < this.end) this.reach += FARTHER; this.clear = clear; this.shut = closes; this.soon = soon; this.next = next; e.house.wish(wish, later, gate)
    const works: InSight[] = []; if (!dark) for (let u = at, k = 0; u <= Math.min(this.end, at + WORKS); u += u < last ? LOOK * 2 : EACH) { if (!this.open(u)) continue; this.at(u, p, l); const v = e.lacksAt(p); if (v) works.push(v); if (++k % 2 === 0) yield }
    this.works = works; e.house.worksFirst = works.length > 0
  }
  /** The first place of a ride of which something is not here. It waits once, before the gong leaves, and not at every storey. */
  private lacking(t0: number, t1: number): Place | null { const p = new Place(), l = p.to; for (let u = t0; ; u = Math.min(t1, u + LOOK)) { this.at(u, p, l); if (!this.e.hereAt(p)) return p; if (u >= t1) return null } }
  /** Where it goes on when nothing comes any more: the end of the ride that waits, else the next place that is here, else behind the next cut; null at the end. */
  private beyond(): number | null {
    const ride = ridesOf(KEYS).find((r) => this.t < r.t1 - 0.1 && this.clear + LOOK * 1.5 >= r.t0); if (ride) return ride.t1 + 0.05
    const cut = cutAfter(KEYS, this.t), last = cut?.from ?? this.end, p = new Place(), l = p.to, again = Math.abs(this.t - this.left) < 6 /* the way is closed there too */; if (!again) for (let u = this.clear + LOOK * 2; u < last - 1; u += LOOK) { this.at(u, p, l); if (this.open(u) && this.e.hereAt(p) && !ridesOf(KEYS).some((r) => u > r.t0 && u < r.t1)) return (this.left = u) }
    return cut?.to ?? null
  }
  update(dt: number) {
    if (this.tour) return this.through(dt)
    /* While the great Bell is seen in its light form only, the flight stays far away from it, slower and slower. */ const here = this.e.arrived !== 'afar'; if (!here && dt > 0 && (this.waited += dt) > WAITS) this.t = this.end; this.pace += (paceAt(this.t, here) - this.pace) * (1 - Math.exp(-dt * 1.5)); dt *= Math.min(this.pace, here ? 1 : paceAt(this.t, false))
    const next = new THREE.Vector3(), c = this.e.camera, l = new THREE.Vector3(); if (dt > 0 && this.t > 0) this.at(Math.min(this.end, this.t + BEFORE), next, l)
    if (!(dt > 0 && this.t > 0) || this.e.house.doors.lets(c.position, next)) this.t = Math.min(this.end, this.t + dt)
    const i = this.at(this.t, c.position, l)
    c.up.set(0, 1, 0); c.lookAt(l); c.updateMatrixWorld()
    let hr: Hour | null = null /* a film that names no hour is shown at the one the visitor has */; for (let k = 0; k <= i; k++) if (ARRIVAL[k].hour) hr = ARRIVAL[k].hour!
    if (this.hours && hr && hr !== this.hour) { this.hour = hr; this.e.setHour(openHour(hr)) }
    set({ caption: captionAt(linesOf(ARRIVAL), this.t), filmT: this.t / this.length })
    if (this.t >= this.end) { const f = this.then; this.leave(); f?.() }
  }
  /** The film through the museum. It goes no faster than its rooms come, and never into one that is not here. */
  private through(dt: number) {
    const e = this.e, c = e.camera, l = new THREE.Vector3(), now = performance.now(), dark = e.hidden, was = this.t; this.look(now)
    /* it stands still under the dark, and begins again with the first light */ if (dark) { dt = 0; this.dark ||= now; this.lost = 0; this.slow = false } else this.dark = 0; if (!dt) this.stoodFor = 0
    if (dt > 0) {
      const ahead = this.clear - this.t, end = this.clear >= Math.min(this.end, this.t + AHEAD) - LOOK * 1.5, may = end ? 1 : Math.max(0, Math.min(1, (ahead - 0.2) / SLOWS)); this.pace += (may - this.pace) * (1 - Math.exp(-dt * 2)); this.pace = Math.min(this.pace, end ? 1 : Math.max(0, ahead / 0.4))
      this.lost = Math.max(0, Math.min(LOST.most, this.lost + dt * (1 - this.pace - LOST.gains * this.pace))); this.slow = this.lost > (this.slow ? LOST.quiet : LOST.says)
      const cut = cutAfter(KEYS, this.t), stop = cut?.from ?? this.end; this.t = Math.min(stop, this.t + dt * this.pace)
      if (this.to === null && !this.ending) {
        if (cut && this.t >= cut.from - DUSK) this.go(cut.to)
        else if (!cut && this.t >= this.end - DUSK) this.ends(this.then)
        else if (ahead <= 0 && this.pace < 0.02 && !e.hereAt(this.place)) this.go(this.t) /* what one stood in has gone: the dark comes over it, and stays until it is back */
        else if (this.pace < 0.03) { if (!this.stoodFor) this.since = now; this.stoodFor += dt; const lacks = e.house.lacksTrip || (!!this.next && e.house.hereFor(this.next) && !e.hereAt(this.next)) /* a room, or a work of the next place */; if (lacks) this.awaited = now; const long = now - this.since, silent = now - (lacks ? lastByte() : this.awaited) /* when all has come, what still comes is for later: nothing of it opens this way, but it has the same time to open */; if (this.shut || (this.stoodFor > DRAWN && Math.min(long, silent) > STILL * 1000)) { this.stoodFor = 0; const on = this.shut ? cut?.to ?? null : this.beyond(); if (on !== null) this.go(on); else this.ends() } } else this.stoodFor = 0
      }
    }
    this.at(this.t, c.position, l); this.place.copy(c.position); this.place.to.copy(l); c.up.set(0, 1, 0); if (c.position.distanceToSquared(l) > 1e-6) c.lookAt(l); c.updateMatrixWorld(); this.gong(); if (this.hours) this.mood()
    if (this.t > was) for (const k of KEYS) if (k.strike && k.t > was && k.t <= this.t) tell({ k: 'struck' })
    set({ caption: this.to !== null && dark ? '' : captionAt(linesOf(KEYS), this.t), filmT: (this.to ?? this.t) / this.length })
  }
}
