import * as THREE from 'three'
import { EYE, groundY, MUSEUM, parted, dockFor, raiseFor, THE_GONG, zoneIn, type ZoneId } from '../world/plan'
import { thingOf } from '../world/machines'
import { Stroll, Way, type Route, type Spot } from '../world/way'
import { Body, HARD, type Ask } from '../world/body'
import { twinId } from '../world/twins'
import type { Engine } from './engine'
import { tell, type Surface } from './events'
import { buzz } from './buzz'
import { closer, freeWay, LEAN, room, WITHIN } from './leaning'
import { openPad } from './pad'
import { SIGN, signFor } from './pointers'
import { overSill } from './sill'
import { beforeStation, beforeWork, type Pose } from '../world/before'
import { strikeBell } from './carillon'
import { strikeSand } from './sand'
import { STRIKERS } from '../world/figures'
import { strikeVoice } from './voice'
import { aimAt, FloorMarks, type Aim } from './walkto'
import type { Ware } from '../market/wares'
import { get, set, subscribe } from './state'
import type { Placed } from './works'
import { setting } from '../sutradhar/lines'
import { anyClosed, arriveAt, settled, shutAt } from '../sutradhar/shown'

const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) }
const UP = 1.45, clampPitch = (p: number) => Math.max(-UP, Math.min(UP, p)), ease = (k: number) => k * k * (3 - 2 * k), around = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const LOOK = 0.0032, FINGER = 1.5, FOLLOW = 14, WIDTH = 62
const STEADY = 6, FINGERTIP = 12
const REACH = 2.6
const THINK = 4
/** How long one looks for a way in one picture, milliseconds: a quarter of the time the last one took. With 4 ms in each, whoever clicked where few pictures come in a second stood still for seconds before the first step. */
export const share = (gap: number) => Math.max(THINK, Math.min(100, gap / 4))
const SETTLE = 700
const upright = (aspect: number, own: number) => Math.min(aspect < 0.7 ? 96 : 80, Math.max(own, (2 * Math.atan(Math.tan((WIDTH * Math.PI) / 360) / aspect) * 180) / Math.PI))
interface Trip { to: Spot; hit: THREE.Vector3 | null; n: THREE.Vector3 | null; search: Generator<void, Route | null> | null; walk: Stroll | null; blind: boolean; face: { yaw: number; pitch: number } | null; then: (() => void) | null; /** Instead of it, where the way is not free. */ else?: () => void; id: string; tries: number; quiet: boolean; told: boolean; thought?: number }
export function surfaceAt(x: number, y: number, z: number): Surface {
  if (THE_GONG.holds(x, z) && Math.abs(y - THE_GONG.y) < 0.12) return 'gong'
  return zoneIn(x, y + EYE, z) === 'chain' ? 'link' : 'plate'
}

export class Visitor {
  pos = new THREE.Vector3(0, 0, 148)
  yaw = 0
  pitch = 0
  stick = { x: 0, y: 0 }
  hop = false
  body: Body | null = null
  lid = 1
  private keys = new Set<string>()
  private trip: Trip | null = null
  private way: Way | null = null
  marks: FloorMarks | null = null
  private to = { yaw: 0, pitch: 0 }
  private was = { yaw: 0, pitch: 0 }
  private mouse: THREE.Vector2 | null = null
  aim: Aim | null = null
  get over() { return this.aim?.k === 'work' ? this.aim.id : null }
  private lean2 = 1
  private into = 0
  private off_ = new THREE.Vector3()
  readonly upright = new THREE.Vector3()
  private leant: Placed | null = null
  private near = 1
  onStation: (id: string) => void = () => {}
  onWare: (w: Ware) => void = () => {}
  onGong: () => void = () => {}
  onBeside: () => void = () => {}
  private opened = 0
  private eye = setting('walking', 'eyes')
  private dip = 0
  private dipV = 0
  private lean = 0
  private wide = 0
  private bob = 0
  private wetFeet = 0
  private down = 0
  private drag: { id: number; x: number; y: number; x0: number; y0: number; far: boolean; look: number } | null = null
  private fingers = new Map<number, { x: number; y: number }>()
  private pinch = 0
  private off: (() => void)[] = []
  private glide: { p: THREE.Vector3; q: THREE.Quaternion; k: number } | null = null
  onStep: ((zone: ZoneId) => void) | null = null
  constructor(private e: Engine) {
    const c = e.canvas, on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (ev: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener)) }
    on(window, 'keydown', (ev) => { if (ev.code === 'Escape') this.halt(); if (typing() || ev.ctrlKey || ev.metaKey) return; this.keys.add(ev.code); if (/Arrow|Space|Page/.test(ev.code)) ev.preventDefault(); if (/Key[WASD]|Arrow|Space/.test(ev.code)) this.halt() })
    on(window, 'keyup', (ev) => this.keys.delete(ev.code)); on(window, 'blur', () => { this.keys.clear(); this.fingers.clear(); this.drag = null; this.pinch = 0 })
    const at = (ev: { clientX: number; clientY: number }) => { const r = c.getBoundingClientRect(); return new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2) }
    const span = () => { const [a, b] = [...this.fingers.values()]; return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
    const grip = (ev: PointerEvent, far = false) => { this.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, far, look: LOOK * (ev.pointerType === 'touch' ? FINGER : 1) } }
    on(c, 'pointerdown', (ev) => {
      if (get().held) return
      try { c.setPointerCapture(ev.pointerId) } catch { }
      if (ev.pointerType === 'touch') this.fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
      if (this.fingers.size === 2) { this.pinch = span(); this.drag = null } else if (!this.drag && this.fingers.size < 2) grip(ev)
    })
    on(c, 'pointermove', (ev) => {
      const s = get()
      if (s.held && ev.pointerType === 'mouse') { if (s.phase === 'walk') { this.hand(ev.movementX * LOOK, -ev.movementY * LOOK); if (Math.hypot(ev.movementX, ev.movementY) > 3) this.halt(); this.mouse = new THREE.Vector2(0, 0) } return }
      const n = at(ev), f = this.fingers.get(ev.pointerId); if (f) { f.x = ev.clientX; f.y = ev.clientY }
      if (this.pinch && this.fingers.size === 2) { const d = span(), k = this.pinch / d; this.pinch = d; if (s.phase === 'inspect') e.zoom(k); else if (s.phase === 'walk') this.closer(k); return }
      if (s.phase === 'inspect' && (!this.drag || ev.pointerType !== 'mouse')) e.lamp(n.x * 0.95, n.y * 0.95)
      if (!this.drag) { if (ev.pointerType === 'mouse') this.mouse = n; return }
      const g = this.drag; if (ev.pointerId !== g.id) return
      const dx = ev.clientX - g.x, dy = ev.clientY - g.y; g.x = ev.clientX; g.y = ev.clientY
      if (!g.far && Math.hypot(g.x - g.x0, g.y - g.y0) > (ev.pointerType === 'mouse' ? STEADY : FINGERTIP)) { g.far = true; if (s.phase === 'walk') { this.halt(); this.point(null); c.style.cursor = SIGN.turn } }
      if (s.phase === 'inspect') e.orbit(-dx * 0.006, dy * 0.004)
      else if (s.phase === 'walk') this.hand(-dx * g.look, dy * g.look)
    })
    on(c, 'pointerup', (ev) => {
      if (get().held && ev.pointerType === 'mouse') { if (ev.button === 0 && get().phase === 'walk') this.click(new THREE.Vector2(0, 0)); return }
      this.fingers.delete(ev.pointerId); if (this.pinch) { this.pinch = 0; const left = [...this.fingers][0]; if (left) this.drag = { id: left[0], x: left[1].x, y: left[1].y, x0: left[1].x, y0: left[1].y, far: true, look: LOOK * FINGER }; return }
      const g = this.drag; if (!g || g.id !== ev.pointerId) return; this.drag = null; if (ev.pointerType === 'mouse') { this.mouse = at(ev); c.style.cursor = SIGN.rest; if (get().phase === 'walk') this.point(aimAt(e, this.mouse)) }
      if (g.far || ev.button !== 0) return
      if (get().phase === 'walk') this.click(at(ev)); else if (get().phase === 'inspect' && performance.now() - this.opened > SETTLE && e.beside(at(ev))) this.onBeside()
    })
    on(document, 'pointerlockchange' as keyof WindowEventMap, () => { set({ held: document.pointerLockElement === c }); if (document.pointerLockElement !== c) this.mouse = null })
    on(c, 'pointercancel', (ev) => { this.fingers.delete(ev.pointerId); this.pinch = 0; if (this.drag?.id === ev.pointerId) this.drag = null })
    on(c, 'pointerleave', () => { this.mouse = null })
    on(c, 'wheel', (ev) => { const p = get().phase; if (p !== 'inspect' && p !== 'walk') return; ev.preventDefault(); const k = Math.exp(Math.max(-120, Math.min(120, ev.deltaMode ? ev.deltaY * 30 : ev.deltaY)) * (ev.ctrlKey ? 0.01 : 0.001)); if (p === 'inspect') e.zoom(k); else this.closer(k) }, { passive: false })
    this.off.push(openPad(e), subscribe(() => { const p = get().phase; if (p === this.phase) return; this.phase = p; if (p !== 'walk') { this.hold(false); this.halt(); this.point(null); this.marks?.clear(); this.lean2 = this.near = 1; this.rise() } if (p === 'inspect') { this.opened = performance.now(); this.level() } }))
  }
  private phase = get().phase
  private level() { const c = this.e.camera, a = c.fov, t0 = performance.now(), run = () => { if (get().phase !== 'inspect') return; const k = Math.min(1, (performance.now() - t0) / 450); c.fov = a + (this.e.fov - a) * ease(k); c.updateProjectionMatrix(); if (k < 1) requestAnimationFrame(run) }; if (Math.abs(a - this.e.fov) > 0.1) run() }
  hold(on: boolean) { const c = this.e.canvas; if (on) { this.drag = null; try { void Promise.resolve(c.requestPointerLock()).catch(() => {}) } catch { } } else if (document.pointerLockElement === c) document.exitPointerLock() }
  look(dyaw: number, dpitch: number) { this.to.yaw += dyaw / this.near; this.to.pitch = clampPitch(this.to.pitch + dpitch / this.near) }
  /** By hand: as quickly as the curators and the visitor want it. */
  private hand(dyaw: number, dpitch: number) { const k = get().sense * setting('walking', 'look'); this.look(dyaw * k, dpitch * k) }
  /** Nearer or further: before a work first the eye moves and then the lens, elsewhere the lens alone. */
  private closer(k: number) {
    if (this.e.eyes) return; const q = k < 1 ? this.seen() : null; if (q) this.leant = q
    const d = this.leant ? this.middle(this.leant).sub(this.upright) : null, away = d?.length() ?? 0, free = q && d ? freeWay(this.upright.toArray(), d.divideScalar(away || 1).toArray(), Math.min(LEAN, away), this.e.about(), this.space) : 0
    const l = closer({ into: this.into, lens: this.lean2 }, k, away, free); this.into = l.into; this.lean2 = l.lens
  }
  private middle(q: Placed) { return q.mid.clone() }
  private get space() { return room(upright(this.e.camera.aspect, this.e.fov) + Math.max(0, this.wide), this.e.camera.aspect) }
  /** The work that is looked at and within reach. An enlargement and its work share a name; the one nearer to the line of sight is meant. */
  private seen(): Placed | null {
    const at = this.mouse ?? new THREE.Vector2(), a = aimAt(this.e, at); if (a?.k !== 'work' || a.far) return null
    const r = new THREE.Raycaster(); r.setFromCamera(at, this.e.camera); let best: Placed | null = null, least = Infinity
    for (const q of this.e.works.aims) { if (q.piece.id !== a.id && q.piece.id !== twinId(a.id)) continue; const m = this.middle(q); if (m.distanceTo(this.upright) - q.radius > WITHIN) continue; const off = r.ray.distanceToPoint(m) / Math.max(q.radius, q.tall / 2); if (off < least) { least = off; best = q } }
    return best
  }
  /** The eye leans from where it stands upright, along a way that is free. The way is asked for again at every picture, because the feet may move. */
  private leaning(c: THREE.PerspectiveCamera, dt: number, calm: boolean) {
    this.upright.copy(c.position); if (this.e.eyes) this.into = 0; const want = new THREE.Vector3(), o = this.off_
    if (this.into && this.leant) { want.copy(this.middle(this.leant)).sub(this.upright); const away = want.length(); if (want.dot(c.getWorldDirection(new THREE.Vector3())) < away * 0.64) { this.into = 0; want.set(0, 0, 0) } else want.setLength(Math.min(this.into, away)) }
    o.lerp(want, calm || this.e.eyes ? 1 : 1 - Math.exp(-dt * 8)); const l = o.length(); if (l < 0.001) { o.set(0, 0, 0); if (!this.into) this.leant = null; return }
    o.setLength(Math.min(l, freeWay(this.upright.toArray(), o.clone().divideScalar(l).toArray(), l, this.e.about(), this.space))); c.position.add(o)
  }
  private point(a: Aim | null) {
    const was = this.over; this.aim = a; if (this.over && this.over !== was) set({ near: this.over })
    const swims = !!this.body && this.body.wet !== 'dry', floor = a?.k === 'floor' && (!a.wet || swims) && setting('walking', 'click') ? a : null
    this.marks?.hover(floor && floor.p, floor?.n); if (this.mouse && !this.drag) this.e.canvas.style.cursor = signFor(a, !!floor)
  }

  private click(n: THREE.Vector2) {
    const a = aimAt(this.e, n); if (!a) return
    if (a.k === 'work') { if (a.far) this.e.openPiece(a.id, a.of); else this.approach(a.id, a.of) } else if (a.k === 'station') this.approachStation(a.id)
    else if (a.k === 'ware') this.approachWare(a.ware)
    else if (a.k === 'gong') this.onGong()
    else if (a.k === 'chime') strikeBell(a.n)
    else if (a.k === 'sounder') strikeVoice(a.i, get().still)
    else if (a.k === 'striker') strikeSand(STRIKERS[a.n].id, STRIKERS[a.n].i, get().still)
    else if (setting('walking', 'click')) {
      const told = a.wet && this.body?.wet === 'dry'; buzz(told ? 'no' : 'floor'); if (told) this.marks?.no(a.p, a.n); this.set({ to: overSill({ x: a.p.x, y: a.p.y, z: a.p.z }, this.pos), hit: a.p, n: a.n, told })
    }
  }
  private set(t: Pick<Trip, 'to'> & Partial<Trip>) {
    const b = this.body; if (!b) return; const u: Trip = { hit: null, n: null, search: null, walk: null, blind: false, face: null, then: null, id: '', tries: 0, quiet: false, told: false, ...t }
    this.trip = u; if (!u.quiet) this.marks?.go(u.to, u.n ?? undefined); if (b.wet === 'dry') this.think(u)
  }
  private think(t: Trip) { const p = this.body!.p; t.walk = null; t.search = this.way!.search({ x: p.x, y: p.y, z: p.z }, t.to) }
  /** The way ends before its goal: what was pressed opens from where one stands. */
  private givesUp(t: Trip) { this.halt(); t.else?.() }
  halt() { if (this.trip) { this.trip = null; this.marks?.end() } }
  get going(): Spot | null { return this.trip?.to ?? null }
  approach(id: string, of?: Placed) {
    const e = this.e, q = of ?? e.stood(id); if (!q) return; const open = () => { buzz('work'); e.openPiece(id, of) }
    const foot = { x: q.slot.x, y: groundY(q.slot.x, q.slot.z, q.slot.y), z: q.slot.z }, near = (r: number) => Math.hypot(foot.x - this.pos.x, foot.z - this.pos.z) - q.radius < r && !parted(this.pos, foot)
    if (this.trip?.id === id || (near(REACH) && Math.abs(foot.y - this.pos.y) < 2)) return open()
    this.stand(beforeWork(e.obstacles(), q.slot, q.tall, q.piece.front), id, open, open)
  }
  approachStation(id: string) {
    const s = thingOf(id); if (!s) return; const open = () => { buzz('work'); this.onStation(id) }, near = (r: number) => Math.hypot(s.x - this.pos.x, s.z - this.pos.z) - s.r < r && !parted(this.pos, s)
    if (this.trip?.id === id || near(REACH)) return open()
    this.stand(beforeStation(this.e.obstacles(), id), id, () => { if (near(5)) open() }, open)
  }
  /** A ware on the table of the bazaar: the way goes to the table, and the panel opens with that ware. */
  approachWare(w: Ware) {
    const s = thingOf('market'); if (!s) return; const open = () => { buzz('work'); this.onWare(w) }, near = (r: number) => Math.hypot(s.x - this.pos.x, s.z - this.pos.z) - s.r < r && !parted(this.pos, s), id = `ware ${w}`
    if (this.trip?.id === id || near(REACH)) return open()
    this.stand(beforeStation(this.e.obstacles(), 'market'), id, () => { if (near(5)) open() }, open)
  }
  private stand(at: Pose | null, id: string, then: () => void, now: () => void) {
    if (!at) return now(); const [x, z, yaw, pitch, y] = at
    if (get().still && this.e.house.doors.lets(this.pos, { x, y, z })) { this.place(...at); return now() }
    this.set({ to: { x, y, z }, face: { yaw: (yaw * Math.PI) / 180, pitch: (pitch * Math.PI) / 180 }, then, id, else: now })
  }
  walkTo(to: Spot) { const p = this.body?.p; if (!p) return; const on = this.trip?.quiet ? this.trip.walk?.time ?? 0 : 0; this.trip = { to, hit: null, n: null, search: null, walk: new Stroll([to], p, on), blind: false, face: null, then: null, id: '', tries: 1, quiet: true, told: false } }
  private travel(t: Trip, dt: number, ask: Ask) {
    const b = this.body!, p = b.p
    if (b.wet !== 'dry') {
      const dx = t.to.x - p.x, dz = t.to.z - p.z, d = Math.hypot(dx, dz); t.search = t.walk = null; if (d < 0.5 || b.jammed > 1.5) return this.halt()
      const s = Math.min(1, d / 0.8 + 0.2); ask.x = (dx / d) * s; ask.z = (dz / d) * s; ask.pitch = 0; return
    }
    if (!t.search && !t.walk) { if (b.onFloor) this.think(t); return }
    if (t.search) {
      const t0 = performance.now(), most = share(t0 - (t.thought ?? t0)); t.thought = t0; let r = t.search.next(); while (!r.done && performance.now() - t0 < most) r = t.search.next()
      if (!r.done) return; t.search = null; const way = r.value
      if (!way) { if (!t.quiet && !t.told) { buzz('no'); tell({ k: 'noway', nearer: true }) } t.walk = new Stroll([t.to], p); t.blind = true }
      else {
        const end = way.path[way.path.length - 1], off = (q: Spot) => Math.hypot(q.x - t.to.x, q.z - t.to.z) + Math.abs(q.y - t.to.y)
        if (!way.whole && !t.tries && !t.quiet) { const nearer = off(p) - off(end) >= 0.6; if (!t.told) { if (t.hit && t.n) this.marks?.no(t.hit, t.n); buzz('no'); if (nearer || !t.else) tell({ k: 'noway', nearer }) } if (!nearer) return this.givesUp(t) }
        if (!t.quiet && (!way.whole || Math.hypot(end.x - t.to.x, end.z - t.to.z) > 0.05)) this.marks?.shift(end); t.walk = new Stroll(way.path, p)
      }
    }
    const w = t.walk!; if (t.blind && b.onFloor && w.left(b) > 0.9) { const q = w.end, d = Math.hypot(q.x - p.x, q.z - p.z); if (b.c.floor(p.x + ((q.x - p.x) / d) * 0.8, p.y + 0.9, p.z + ((q.z - p.z) / d) * 0.8, 2.1) === -Infinity) return this.givesUp(t) }
    const is = w.step(b, dt, ask)
    if (is === 'stuck' && this.e.house.doors.stops) { this.think(t); return }
    if (is === 'stuck') { if (t.tries++ || t.blind) this.givesUp(t); else this.think(t); return }
    const turn = (yaw: number, k: number) => { this.to.yaw += around(yaw - this.to.yaw) * (1 - Math.exp(-dt * k)) }
    if (t.face && w.last) { turn(t.face.yaw, 4); this.to.pitch += (t.face.pitch - this.to.pitch) * (1 - Math.exp(-dt * 4)) }
    else if (!get().still && (w.path.length > 1 || t.face) && w.left(b) > 1.2) { const q = w.ahead(b), yaw = Math.atan2(q.x - p.x, -(q.z - p.z)); if (Math.abs(around(yaw - this.to.yaw)) > 0.12) turn(yaw, 2.6) }
    if (is === 'there' && (!t.face || Math.abs(around(t.face.yaw - this.yaw)) < 0.03)) { const then = t.then; this.halt(); then?.() }
  }
  /** Every way of being set down ends here, and nobody is set down where no room is built. */
  place(...pose: Pose) { this.land(pose, raiseFor) }
  /** By the map, a link, the tour, or in beginning: the picture is dark meanwhile, and the gong comes along to that storey. */
  jump(...pose: Pose) { this.land(pose, dockFor) }
  private land(pose: Pose, gong: typeof dockFor) {
    const [x, z, yaw, pitch, y] = settled(pose, this.e.obstacles()); gong(x, y, z)
    this.yaw = (yaw * Math.PI) / 180; this.pitch = (pitch * Math.PI) / 180; this.halt(); this.lean2 = this.near = 1; this.rise(); this.dip = this.dipV = this.lean = this.down = 0; this.lid = 1; this.glide = null; this.eye = setting('walking', 'eyes'); this.inside = null
    if (this.body) { this.body.place(x, y, z); this.pos.copy(this.body.p) } else this.pos.set(x, y, z)
    this.update(0)
  }
  goTo(z: ZoneId) { if (z === 'gong' && (!THE_GONG.still || THE_GONG.aloft)) THE_GONG.set('mouth'); const [x, q, yaw, pitch, y] = arriveAt(z, this.e.obstacles()); this.jump(x, q, yaw, pitch, z === 'gong' ? THE_GONG.y : y) }
  /** A room that is closed at present is not entered: one stays where one was, and is told why. */
  private bar(b: Body) {
    const z = zoneIn(b.p.x, b.p.y + 1, b.p.z); const shut = shutAt(b.p.x, b.p.z, b.p.y); if (!shut || !this.inside || (this.loose && z === this.inside)) { this.inside = z; this.loose = shut; this.open.copy(b.p); return }
    b.p.copy(this.open); b.v.x = b.v.z = 0; this.halt(); const now = performance.now(); if (now - this.told > 4000) { this.told = now; tell({ k: 'shut', zone: z }) }
  }
  private inside: ZoneId | null = null
  /** Someone stands in a room while it is being closed: they may walk about in it and out of it. */
  private loose = false
  private open = new THREE.Vector3()
  private told = 0
  from(c: THREE.Camera) { if (!get().still) this.glide = { p: c.position.clone(), q: c.quaternion.clone(), k: 0 } }

  private want(dt: number, act: boolean): Ask {
    const k = this.keys, ask: Ask = { x: 0, z: 0, run: false, jump: false, down: false, pitch: this.pitch }; if (!act || typing()) return ask
    const has = (...a: string[]) => a.some((q) => k.has(q)), fz = +has('KeyW', 'ArrowUp') - +has('KeyS', 'ArrowDown') - this.stick.y, fx = +has('KeyD') - +has('KeyA') + this.stick.x, len = Math.hypot(fx, fz)
    const turn = +has('ArrowRight') - +has('ArrowLeft'); if (turn) { this.halt(); this.look(turn * dt * setting('walking', 'turnKeys'), 0) }
    const nod = +has('PageUp') - +has('PageDown'); if (nod) this.look(0, nod * dt * setting('walking', 'turnKeys') * 0.6) // much hangs high; one may walk on meanwhile
    ask.run = has('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.97; ask.jump = (has('Space') || this.hop) && setting('walking', 'jump'); ask.down = has('KeyC')
    if (len > 0.05) { const a = Math.min(1, len) / len; this.halt(); this.lean2 = 1; this.into = 0; ask.x = (Math.cos(this.yaw) * fx + Math.sin(this.yaw) * fz) * a; ask.z = (Math.sin(this.yaw) * fx - Math.cos(this.yaw) * fz) * a; if (fz < 0) ask.pitch = -ask.pitch }
    else if (ask.jump) this.halt()
    else if (this.trip) { this.lean2 = 1; this.into = 0; this.travel(this.trip, dt, ask) }
    return ask
  }

  update(dt: number) {
    const s = get(), c = this.e.camera, act = s.phase === 'walk' && this.down <= 0, b = this.body
    if (this.yaw !== this.was.yaw || this.pitch !== this.was.pitch) { this.to.yaw = this.yaw; this.to.pitch = this.pitch }
    if (b && dt > 0) {
      const y0 = b.p.y, was = b.onFloor, ask = this.want(dt, act)
      if (!s.ghost) { this.e.house.doors.on = true; b.step(dt, ask); this.e.house.doors.on = false; if (anyClosed()) this.bar(b) }
      if (was && b.onFloor) this.eye -= b.p.y - y0 - b.carried
      if (b.fell) { this.down = 1.5; b.fell = 0 }
      this.pos.copy(b.p); if (s.wet !== b.wet) set({ wet: b.wet })
    }
    { const k = 1 - Math.exp((-dt * FOLLOW) / setting('walking', 'soft')); this.yaw += (this.to.yaw - this.yaw) * k; this.pitch += (this.to.pitch - this.pitch) * k; this.was.yaw = this.yaw; this.was.pitch = this.pitch }
    if (this.down > 0) { this.down -= dt; this.lid = this.down > 0.75 ? Math.max(0, this.lid - dt * 14) : Math.min(1, 1 - this.down / 0.75); if (this.down <= 0) this.lid = 1 }
    const speed = b ? Math.hypot(b.v.x, b.v.z) : 0, floor = !!b?.onFloor && b.wet !== 'swim' && b.wet !== 'under', calm = s.still
    { const tall = setting('walking', 'eyes'); this.eye += (tall - this.eye) * (dt ? 1 - Math.exp(-dt * 13) : 1); this.eye = Math.max(tall - 0.55, Math.min(tall + 0.55, this.eye)) }
    this.dipV += (-this.dip * 190 - this.dipV * 21) * dt; this.dip += this.dipV * dt
    if (floor) this.bob += speed * dt; const amp = calm ? 0 : Math.min(1, speed / 4) * (floor ? 1 : 0), ph = (this.bob / 0.78) * Math.PI
    const swim = b && (b.wet === 'swim' || b.wet === 'under'), t = performance.now() / 1000, float = swim && !calm ? Math.sin(t * 1.35) * 0.035 + Math.sin(t * 0.83 + 1) * 0.025 : 0
    const side = b ? (b.v.x * Math.cos(this.yaw) + b.v.z * Math.sin(this.yaw)) / 6 : 0, roll = calm ? 0 : swim ? Math.sin(t * 0.9) * 0.012 : -side * 0.018 + (b && b.climb >= 0 ? Math.sin(b.climb * Math.PI) * 0.045 : 0); this.lean += (roll - this.lean) * (1 - Math.exp(-dt * 7))
    c.position.set(this.pos.x + Math.cos(this.yaw) * Math.cos(ph) * 0.012 * amp, this.pos.y + this.eye + this.dip + float - Math.abs(Math.sin(ph)) * 0.024 * amp, this.pos.z + Math.sin(this.yaw) * Math.cos(ph) * 0.012 * amp)
    c.rotation.set(this.pitch + (calm ? 0 : this.dip * 0.22), -this.yaw, this.lean, 'YXZ'); this.leaning(c, dt, calm)
    if (this.glide) { const g = this.glide; g.k = Math.min(1, g.k + dt / 0.7); const q = ease(g.k); c.position.lerpVectors(g.p, c.position, q); c.quaternion.slerpQuaternions(g.q, c.quaternion, q); if (g.k >= 1) this.glide = null }
    const open = calm || !b ? 0 : Math.min(1, Math.max(0, (speed - 3.4) / 2.5)) * 5 + Math.min(9, Math.max(0, -b.v.y - 9) * 0.5); this.wide += (open - this.wide) * (1 - Math.exp(-dt * 4));
    this.near += (this.lean2 - this.near) * (calm ? 1 : 1 - Math.exp(-dt * 8)); const own = upright(c.aspect, this.e.usual ? this.e.fov + setting('walking', 'wide') - 60 : this.e.fov) + this.wide, fov = this.near > 1.001 ? (Math.atan(Math.tan((own * Math.PI) / 360) / this.near) * 360) / Math.PI : own; if (Math.abs(c.fov - fov) > 0.02) { c.fov = dt && !calm ? c.fov + (fov - c.fov) * (1 - Math.exp(-dt * 14)) : fov; c.updateProjectionMatrix() }
    c.updateMatrixWorld()
    if (act && this.mouse && !this.drag) this.point(aimAt(this.e, this.mouse)); else if (this.aim) this.point(null)
    this.marks?.update(dt)
  }
  attach(b: Body) {
    this.body = b; this.way = new Way(b.c); this.marks ??= new FloorMarks(this.e); b.surface = surfaceAt; b.stands = (x, y, z) => MUSEUM.floorsAt(x, z).some((f) => Math.abs(f - y) < 0.3)
    b.tell = (m) => {
      if (m.k === 'land') { this.dipV -= Math.min(3.4, m.speed * 0.17); if (m.speed > 6) buzz('land', Math.min(3, m.speed / 8)); if (m.speed > HARD && m.depth < 0.7) { this.to.yaw = this.yaw; this.to.pitch = this.pitch } }
      if (m.k === 'splash' && !m.out) { this.dipV -= Math.min(1.6, m.speed * 0.06); buzz('splash', 1 + Math.min(1.5, m.speed / 10)) }
      if (m.k === 'climb') buzz('climb'); if (m.k === 'mark') buzz('mark')
      if (m.k === 'step') { this.wetFeet = m.depth > 0.02 ? 24 : Math.max(0, this.wetFeet - 1); this.onStep?.(get().zone) }
      if (m.k === 'stroke' || m.k === 'under') this.wetFeet = 30
      tell(m)
    }
  }
  private rise() { this.into = 0; this.off_.set(0, 0, 0); this.leant = null }
  get drip() { return Math.min(1, this.wetFeet / 24) }
  dispose() { this.off.forEach((f) => f()) }
}
