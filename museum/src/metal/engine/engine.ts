import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Light } from '../sky/sun'
import { Body } from '../world/body'
import type { Piece } from '../world/collection'
import { pointed, type Spot3 } from '../world/cases'
import { beside, faceOf, NEAR, nearOf, viewOf, wholeFrom, type View } from '../world/near'
import { best, crosses, SIDES, spread, type Place } from './clear'
import { ahead, CLEAR, great, LOOKS, reach, roundStep } from './round'
import { cornersOf, isHeld } from './seat'
import * as P from '../world/plan'
import { colliderOf } from '../world/rough'
import type { Seen } from '../world/sight'
import { plainId } from '../world/twins'
import { Film } from './film'
import { Afar } from './afar'
import afar from '../content/afar.json'
import { firstCorner, type Uniforms } from './glsl'
import { APART, House, onGong, OUT_OF_DOORS, type Spot } from './house'
import { Heavens } from './heavens'
import type { About } from './leaning'
import { pick, shapeOf } from './nearby'
import { tell } from './events'
import { hearsLeaf, Leaves } from '../world/gates'
import type { Live, LiveMaker } from './live'
import { OPEN_AIR, Plain, theRough } from './plain'
import { ownGleam } from './beams'
import { LAYER, Polish } from './polish'
import { CRAWL, Pace } from './pace'
import { Post } from './post'
import { Ready } from './ready'
import { groundIn, look } from './sight'
import { Card } from './card'
import { Door, Pause, Spare } from './pause'
import { CLOUDS, Clouds } from './clouds'
import { walledIn } from './walled'
import { Sky } from './sky'
import { DAY_EYE, Hours } from './hours'
import { Weather, weatherUniforms } from './weather'
import { Marks } from './marks'
import { moment, renew } from './moment'
import { placesShown, type Twice } from './placing'
import { Stall } from './stall'
import { get, set, type Hour, type Tier } from './state'
import { lastByte } from './again'
import { goOn, Patience, Vain, without } from './without'
import { Visitor } from './visitor'
import { percent, Shown, SLOW } from './cover'
import { BROAD, HIGH, STRIKERS } from '../world/figures'
import { Works, type Placed, type InSight } from './works'
import { ofGrade, RoomLight } from '../sutradhar/light'
import { setting, stand, touched } from '../sutradhar/lines'
import { pressOf } from '../sutradhar/shown'

export type { Placed } from './works'
const V = THREE.Vector3
export const TIERS: Record<Tier, { dpr: number; samples: number }> = { low: { dpr: 1, samples: 4 }, medium: { dpr: 1.25, samples: 4 }, high: { dpr: 2, samples: 4 } }
/** How strong the lamp in the hand is beside what the eye is used to. */
const TORCH = 3.2
const EXPO: Partial<Record<P.ZoneId, number>> = { link: 1.5, chain: 1.6, cymbals: 1.9 }, INSIDE = 2.2
const BELLS = new Set<string>(P.PLAN.bells.map((b) => b.id))

/** From where rain can be seen: the open air, and the crown under its open leaves. */
const OPEN_SKY: readonly P.ZoneId[] = [...OPEN_AIR, 'dancer']

/** How much stronger the visitor's own lamp is held to a work the more light that work has already: beside the strong lamps over the gold a small one was not to be seen, and over a dark bronze the same lamp would burn it pale. Silver and the other pale metals throw most of it back and would burn white: they get less. `material`: the first metal it names is the one most of the work is made of. Measured on four works. */
export const besideOwn = (own: number, material = '') => Math.min(PALE.test(material) ? 4 : 16, Math.max(2, 1.6 * Math.sqrt(own)))
const PALE = /^(nickel silver|silver|tin|pewter|platinum|palladium|alumini?um|chrom|nickel)\b/i
/** So long the gong waits with open gates for the storeys on its way, ms. Then it goes, and what is missing is waited for in the dark. */
const RIDE = 20000

export interface Signs { write(name: (z: P.ZoneId) => string, font: string): void; show(zones: readonly P.ZoneId[]): void; dispose(): void }
/** What a place outside the hall of a work counts, against one from which a part of the work is lost. */
const AWAY = 0.35, NONE: ReadonlySet<string> = new Set()
interface Hand { piece: Placed; /** From where it was last seen to that nothing stands before it. */ from?: THREE.Vector3; /** What of the height of the picture was free when its place was chosen; the visitor's own hand ends that. */ free?: number; own?: boolean; /** When its place was last chosen; the better place whose rooms are not here yet; and whether it was placed under the cover, before they were. */ chosen?: number; wish?: Place | null; blind?: boolean; view: View; yaw: number; pitch: number; dist: number; spin: number; to: number; /** How far the eye still has to go round a great work, radians, and for which side its rooms were last looked for. */ round?: number; looked?: number; on: number; more: number; lamp: THREE.Vector2; back: { p: THREE.Vector3; yaw: number; pitch: number } }

export class Engine {
  gl: THREE.WebGLRenderer
  private card: Card
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(60, 1, 0.12, 14000)
  visitor: Visitor
  post: Post
  polish: Polish
  film: Film
  house: House
  works: Works
  readonly stall: Stall
  readonly marks: Marks
  plain: Plain | null = null
  sky: Sky
  readonly hours: Hours
  readonly weather: Weather
  signs: Signs | null = null
  sight: Seen<P.ZoneId> | null = null
  private ready: Ready | null = null
  u: Uniforms = { uTime: { value: 0 }, uExpo: { value: 1 }, uTorch: { value: new THREE.Vector4() }, ...weatherUniforms() }
  readonly gong = P.THE_GONG
  private leaves = new Leaves(this.gong)
  readonly touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  private angle = 60
  /** The view from top to bottom, in degrees; a photograph may bring a lens of its own, until the window changes. */
  get fov() { return this.angle }
  set fov(v: number) { this.angle = v; this.usual = false }
  usual = true
  /** What the curators have set for the light of the rooms. */
  readonly lights = new RoomLight()
  expo = 1
  eyes: { cam: THREE.PerspectiveCamera; to: THREE.WebGLRenderTarget }[] | null = null
  rig: ((dt: number) => void) | null = null
  flight: P.ZoneId | null = null
  live = new Map<string, Live>()
  makers: Record<string, LiveMaker> = {}
  onSound: (cue: string) => void = () => {}
  onFrame = new Set<(dt: number) => void>()
  fixedScale = false
  stats = { calls: 0, triangles: 0, programs: 0, ms: 0, scale: 1 }
  private clock = new THREE.Timer()
  private raf = 0
  private sharp = new Pace()
  private get scale() { return this.sharp.scale }
  private set scale(k) { this.sharp.scale = k }
  private times: number[] = []
  private dead = false
  private stocked = false
  private patience = new Patience()
  private over = false
  /** What the visitor goes on without, by its address. Empty, or something is at fault. */
  readonly without = without
  private dark = 0
  private paused = false
  private blank = false
  private seenOnce = false
  private ro: ResizeObserver
  private inspect: Hand | null = null
  private last: Placed | null = null
  private unwind = new Map<Placed, number>()
  private bound = -1

  /** Whether each lamp of a room gives a highlight of its own: on the high step. */
  lone = false
  constructor(public canvas: HTMLCanvasElement, public tier: Tier) { this.twice = placesShown(this.scene)
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false }); firstCorner(this.gl); this.card = new Card(this.gl); this.door = new Door(this.card); this.gl.compileAsync = (o, c, s) => this.card.compile(o, c, s)
    this.gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping; this.gl.info.autoReset = false
    const own = ownGleam(tier, new URLSearchParams(location.search).get('gleam')); this.lone = !!own; if (own) APART.value.set(...own, APART.value.w); else this.u.uCalm = { value: 0 }; if (!own) this.u.uWide = { value: 0 }; this.post = new Post(this.gl, tier, TIERS[tier].samples); this.polish = new Polish(this.gl, tier); this.hours = new Hours(this.u, tier); this.weather = new Weather(this.scene, this.gl, this.u, tier); this.sky = new Sky(this.scene, this.u, this.hours); this.heavens = new Heavens(this.u); this.scene.add(this.heavens.beam, this.heavens.lamp); this.house = new House(this); this.works = new Works(this); this.stall = new Stall(this); this.marks = new Marks(this); this.visitor = new Visitor(this); this.film = new Film(this)
    if (CLOUDS[tier] && new URLSearchParams(location.search).get('clouds') !== 'off') this.sky.cloud(new Clouds(this.gl, tier, this.u.uStorm as { value: THREE.Vector4 }))
    this.works.onMoved = () => this.settlePosts()
    this.ro = new ResizeObserver(() => { this.resize(); if (this.blank && this.seenOnce && !this.paused) this.frame(0.0001); this.blank = false }); this.ro.observe(canvas.parentElement ?? canvas); this.resize()
  }
  readonly heavens: Heavens
  get placed() { return this.works.placed }
  get held(): Placed | null { return this.inspect?.piece ?? null }

  async load(pieces: Piece[], onProgress: (n: number) => void) {
    onProgress(0.02); await Promise.all([MeshoptDecoder.ready, this.house.open(), this.post.develop().catch((x) => console.warn('[metal] film', x))]); if (this.dead) return
    const far = this.sky.clouds?.bring((b) => this.house.pictures.unpack(b))
    while (this.sky.clouds?.step() === false) { await breath(); if (this.dead) return } /* before the museum opens: no cloud is ever seen half made */
    const rough = theRough(); onProgress(0.12); await breath(); if (this.dead) return
    const collider = colliderOf(rough); collider.movers = [this.gong, this.house.barred, this.house.doors, this.house.pit]; this.plain = new Plain(this.scene, this.u, rough); this.fromAfar(); this.visitor.attach(new Body(collider)); onProgress(0.3); await breath(); if (this.dead) return
    this.ready = new Ready(this.gl, this.u, this.house.first, this.house.pictures.helped, [this.house.flames.light(new Float32Array([0, 0, 0, 0.06]), 'first')]); await this.ready.draw(this.post.scene); if (this.dead) return; this.post.run(null); onProgress(0.4)
    this.works.set(pieces); await this.gl.compileAsync(this.scene, this.camera).catch(() => {}); if (this.dead) return; onProgress(0.5)
    const first = [...this.placed.values()].filter((q) => FIRST_SEEN.includes(q.slot.zone)); await this.works.furnish(first, (k) => onProgress(0.5 + 0.48 * k)); if (this.dead) return
    await Promise.race([far, new Promise((r) => setTimeout(r, 6000))]); if (this.dead) return; this.sky.clouds?.fade(0); this.sky.clouds?.fade(0) /* the far clouds were on their way beside all this, and are up when the museum opens */
    this.stocked = true; onProgress(1); void this.house.learn().catch((x) => console.warn('[metal] what is hidden', x))
  }

  private afar = new Afar(this.scene, afar)
  /** The light form of the great Bell is asked for before everything else, for whoever comes in through the film. */
  private fromAfar() { const l = this.house.afar; if (l && this.films) void this.afar.open(l.shapes, l.turns, this.plain!.small, l.outlines).catch((x) => console.warn('[metal] the Bell from afar', x)) }
  films = true
  /** What there is of the great Bell for the film: the true one, its light form, or nothing. */
  get arrived(): 'whole' | 'afar' | null { return this.house.airHere ? 'whole' : this.afar.here ? 'afar' : null }
  fresh(roots: readonly THREE.Object3D[]) { return this.ready?.fresh(roots) ?? [] }
  drawOnce(m: THREE.Mesh) { this.ready?.once(m, this.post.scene) }
  setPieces(list: Piece[]) { this.works.set(list) }
  obstacles() { return [...this.works.obstacles(), ...this.house.furniture, ...STRIKERS.map((s) => ({ x: s.x, z: s.z, r: BROAD, y0: s.y, y1: s.y + HIGH }))] }
  floorOf(q: Placed) { return this.works.floorOf(q) }
  stood(id: string) { return this.works.stood(id) }
  private close = { at: new THREE.Vector3(1e9, 0, 0), when: 0, of: [] as THREE.Mesh[], shape: null as ReturnType<typeof shapeOf> }
  /** All that an eye leaning in has to keep clear of: stands as they are drawn, furniture, works and the glass about them. */
  about(): About {
    const eye = this.visitor.upright, k = this.close, far = eye.distanceTo(k.at) > 0.25, now = performance.now()
    if (far || now - k.when > 4000) { const l = [...this.house.drawn(eye)]; k.when = now; if (far || l.length !== k.of.length || l.some((m, i) => m !== k.of[i])) { k.at.copy(eye); k.of = l; k.shape = shapeOf(pick(l, eye, 1.1)) } }
    const shape = k.shape, wall = (p: Spot3, most: number) => { at.set(...p); return Math.min(c ? c.away(at, most) : most, shape?.closestPointToPoint(at, undefined, 0, most)?.distance ?? most) }
    const all = this.works.bodies, own = [...this.placed.values()], c = this.visitor.body?.c, at = new THREE.Vector3()
    return {
      rounds: [...own.flatMap((q) => this.floorOf(q).map((o) => ({ ...o, r: o.r / 1.15, y1: q.slot.y }))), ...this.house.furniture],
      works: all.map((q) => ({ x: q.mid.x, z: q.mid.z, r: q.radius, y0: q.mid.y - q.tall / 2, y1: q.mid.y + q.tall / 2 })),
      cases: [...new Set(all.map((q) => P.SLOT_BY_ID[q.slot.id] ?? q.slot))].filter((s) => s.case), wall,
    }
  }
  /** What is seen from where the visitor stands; right after a jump the state still names the zone that was left. */
  private get seenHere() { const v = this.visitor.pos; return this.sees(P.zoneIn(v.x, v.y + 0.2, v.z)) }
  pick(ndc: THREE.Vector2, max = 16) { return this.works.pick(ndc, this.seenHere, max) }
  pickCase(o: Spot3, d: Spot3) { const sees = this.seenHere; const l = [...this.works.aims].filter((q) => sees.includes(q.slot.zone) && pressOf(plainId(q.piece.id)) !== 'none').map((q) => ({ q, slot: { ...q.slot, x: q.mid.x, y: q.mid.y - q.tall / 2, z: q.mid.z }, radius: q.radius, tall: q.tall })), hit = pointed(l, o, d, (k) => P.SLOT_BY_ID[k.slot.id] ?? k.q.slot); if (!hit) return null; const q = this.works.struck(new THREE.Ray(new THREE.Vector3(...o), new THREE.Vector3(...d)), sees)?.q; return { t: hit.t, q: q && q.slot.id === hit.q.q.slot.id && pressOf(plainId(q.piece.id)) !== 'none' ? q : hit.q.q } }
  /** The work a ray strikes, if one sees it: before the wall of the rough body, or behind it where the rooms are drawn open there. */
  strike(ray: THREE.Ray, wall: number, max = 40) { const sees = this.seenHere, w = this.works.struck(ray, sees, max); return !w || w.t <= wall + 0.3 || this.house.clearTo(ray, w.t - 0.05) ? w : this.works.struck(ray, sees, wall + 0.3) }
  /** Whether a point of the picture lies beside the work that is held close. */
  beside(ndc: THREE.Vector2) { const q = this.held; if (!q) return false; const r = new THREE.Raycaster(); r.setFromCamera(ndc, this.camera); return beside(q, { o: r.ray.origin.toArray(), d: r.ray.direction.toArray() }) }
  private settlePosts() { const c = this.visitor.body?.c; if (c) c.posts = this.obstacles().map((o) => ({ ...o, y0: o.y0 ?? 0, y1: o.y1 ?? 0 })) }
  sees(z: P.ZoneId): readonly P.ZoneId[] { const s = this.sight; return !s || z !== get().zone ? P.SEES[z] : s.zones.includes(z) ? s.zones : [...s.zones, z] }

  setHour(h: Hour) { if (get().hour !== h) set({ hour: h }) }
  shine(_light: Light, name: Hour, _slow = true) { this.setHour(name) }

  /** Where the visitor last walked in a room that was all here: the way back from one that is not. */
  get stoodWhole() { return this.dark ? this.stood_ : null }
  private stood_: [number, number, number, number, number] | null = null
  private stoodAt = 0

  /** When the order was given that the gong carries out with the visitor on it. */
  private asked = 0
  get whole() {
    if (this.film.playing || this.flight) return true
    const e = this.visitor.pos, sees = this.sees(P.zoneIn(e.x, e.y + 1, e.z)); return !this.works.bare(sees) && this.house.there(P.zoneIn(e.x, e.y + 1, e.z), this.sightIn(P.zoneIn(e.x, e.y + 1, e.z)))
  }
  /** Whether nothing that is seen from here is still to come: between two rooms that are brought one after the other the house rests for a moment and is not done. The pictures of the looks wait for it. */
  private cover = new Patience()
  private lifted = false
  /** Whether a work that can be seen from where one stands is still missing. Finer files, and works in halls that are not in sight, are waited for by nobody. */
  /** What is seen of a hall from behind its closed leaf, while the leaf waits for the works there: then they are the ones to fetch, once those where one stands are here. */
  private behindLeaf(z: P.ZoneId): InSight | null { const w = this.house.wanted; if (!w || !(this.house.halts || ((this.house.keeps || w.hall || (this.hidden && this.house.shutAhead)) && this.own(z)))) return null; const s = look(w.eye); return { eye: w.eye, zones: [w.zone], rooms: s ? this.house.waitedIn(s.rooms, w.zone, s) : null, only: null } }
  /** Where the visitor stands, or in the film the floor under its eye. */
  private get feet(): { x: number; y: number; z: number } { if (!(this.film.playing && this.film.tour)) return this.visitor.pos; const { x, y, z } = this.camera.position; return { x, y: y - P.EYE, z } }
  private viewAt(eye: Spot): InSight { const s = look(eye); return { eye: { x: eye.x, y: eye.y, z: eye.z }, zones: s ? s.zones : P.SEES[P.zoneIn(eye.x, eye.y - P.EYE + 1, eye.z)], rooms: s ? this.house.onLevel(s.rooms, eye) : null, only: null } }
  /** Whether everything is here that the film shows from this place, but for works too small to be seen from there. */
  hereAt(eye: Spot) { return this.house.hereFor(eye) && !this.lacksAt(eye) }
  /** What is seen from this place of the film, if works of it are not here. */
  lacksAt(eye: Spot): InSight | null { const v = this.viewAt(eye); return this.works.lacks(v.eye, v.zones, v.rooms, this.tiny) ? v : null }
  /** The share of its distance under which a work is too small for the film to wait for it: six points of the screen. */
  private get tiny() { return (6 * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / (this.post.scene.height || 720) }
  private viewFrom(z: P.ZoneId): InSight { if (this.flight) { const { x, y, z: far } = this.camera.position; return { eye: { x, y, z: far }, zones: [this.flight], rooms: null, only: null } } const e = this.feet, eye = { x: e.x, y: e.y + 1.62, z: e.z }, s = look(eye); return { eye, zones: s ? [...s.zones, z] : P.SEES[z], rooms: s ? this.house.waitedIn(s.rooms, z, s, true) : null, only: OUT_OF_DOORS.includes(z) ? z : null } }
  /** From the gong a work smaller than four points of the screen is not waited for. */
  private stands(z: P.ZoneId) { const { eye, zones, rooms } = this.viewFrom(z); return !this.works.lacks(eye, zones, rooms, z === 'gong' ? (4 * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / (this.post.scene.height || 720) : 0) }
  /** Whether the room goes dark for want of a work: only for one that can be seen from here, as the cover over an arrival waits for no other. A zone may have many rooms, and one that had just opened went black again for a work two rooms away. */
  private lacking(z: P.ZoneId) { return !get().eager && this.works.bare([z]) && (!!this.flight || !this.own(z)) }
  /** Whether the works of the bell one stands in are here, those in sight. On foot only they may hold the dark: a work in another bell, seen through two doors, comes when it comes. */
  private own(z: P.ZoneId) { const { eye, rooms } = this.viewFrom(z); return !this.works.lacks(eye, [z], rooms) }
  /** What the cover over an arrival waits for. In a room that is the room; on the gong it is everything in sight, for the gong has no walls of its own. `tube`: also what is needed one step on. */
  private round(z: P.ZoneId, tube = true): readonly [P.ZoneId, ReturnType<typeof look>, boolean, boolean] { if (this.flight) return [z, null, false, false]; const e = this.feet, all = onGong(z); return [z, z === 'gong' ? look({ x: e.x, y: e.y + 1.62, z: e.z }) : this.sightIn(z), all, tube] }
  /** Whether one may see where one stands: the room is there with its light, and every work in sight at least in its far form. */
  get fitToSee() {
    if (this.film.playing && this.film.tour) return this.hereAt(this.film.place)
    if (this.film.playing) return true
    if (this.flight) return this.reckoned === this.flight && !this.lacksHall.length && !this.lacking(this.flight) && this.house.there(...this.round(this.flight))
    const e = this.visitor.pos, z = P.zoneIn(e.x, e.y + 1, e.z); return !this.lacksHall.length && (get().eager ? this.house.there(...this.round(z, false)) : this.house.there(...this.round(z)) && this.stands(z) && !this.house.shutAhead)
  }
  /** For which flight the view was last reckoned: before that the eye is still where the feet are, and what is seen from there says nothing of the view from the air. */
  private reckoned: P.ZoneId | null = null
  /** The room the cover waits for, for the words over it. */
  get awaited() { if (this.flight) return this.flight; const e = this.feet, z = P.zoneIn(e.x, e.y + 1, e.z); return this.house.awaitedZone(z, this.round(z)[1]) }
  /** What is not here of the hall one stands in. */
  get lacksHall() { if (this.flight) return this.house.hollow(this.flight, null); const e = this.feet; return this.house.missing({ x: e.x, y: e.y + P.EYE, z: e.z }) }
  /** Whether the cover would have lifted by now and stays because the hall is not here: then it says so, and offers to ask again. */
  coverHeld = false
  /** Whether the visitor sees the museum just now. */
  get shows() { return this.seenOnce && this.post.fade > 0 && this.post.shut > 0 }
  /** Whether nothing more comes of what the cover over a jump waits for. Only silence ends the wait, never the time it takes, and not even that on a hall that is not here: nothing unfinished is shown while it is still coming. */
  coverEnded(): boolean {
    const e = this.feet, z = this.flight ?? P.zoneIn(e.x, e.y + 1, e.z), still = !this.fitToSee, sign = this.house.share(...this.round(z)) + this.house.steps(...this.round(z)) + this.works.settled, now = performance.now(), vain = this.vain?.look(still && this.house.nothingComes === true && this.works.idle === true, sign, lastByte(), now)
    if (vain === 'asks') { const l = this.house.asksFor(...this.round(z), now); if (l.length) console.warn(`[metal] the cover over ${z} waited for what nobody had asked for:`, l.join(', ')) } else if (vain === 'lifts' && !this.house.released) { console.warn(`[metal] the cover over ${z} waited in vain, nothing was on its way:`, this.house.awaits(...this.round(z)).join(', ') || 'its works'); this.house.released = true; renew() }
    const ended = this.cover.ended(still, z, sign, lastByte(), now) || (still && vain === 'lifts')
    const lacks = this.lacksHall; if (lacks.length) this.house.keepsAsking(lacks, performance.now()); if ((this.coverHeld = ended && lacks.length > 0)) return (this.lifted = false)
    if (ended && !this.lifted) goOn(`the view from ${z}`, `nothing more came of ${this.house.awaits(...this.round(z)).join(', ') || 'its works'}`); return (this.lifted = ended)
  }
  /** Nothing of the museum is on the screen: it is still being opened, or the dark lies over it. */
  get unseen() { return !this.stocked || this.hidden }
  /** Whether nothing of the picture is seen: the cover is down. Then nothing has to wait its turn for the sake of a steady picture, and the museum is not drawn behind the cover more often than now and then. */
  get hidden() { return !this.eyes && this.stocked && (this.post.shut <= 0 || this.post.fade <= 0) }
  private vain?: Vain = new Vain()
  private rest = new Pause(() => this.card.busy)
  private door: Door
  get settled() { return this.hours.settled(get().hour) && this.weather.settled(get().rain, get().storm) && this.house.idle && this.house.entire && this.works.idle && this.whole && !this.house.bare(this.sees(get().zone), this.sight) }
  /** How much of the room around the visitor is here, 0 to 1. Under a cover its works count too, for it stays until they are here. */
  get share() { const e = this.feet, z = this.flight ?? P.zoneIn(e.x, e.y + 1, e.z), hall = () => Math.min(this.house.share(...this.round(z)), this.house.hereOf(this.lacksHall)); return this.hidden ? (get().eager ? hall() : 0.8 * hall() + 0.2 * this.works.hereOf(this.viewFrom(z))) : this.house.share(z, this.sightIn(z)) }
  /** What is seen from here, as long as it was looked for in this very zone. */
  private sightIn(z: P.ZoneId) { return z === get().zone ? this.sight : null }

  /** Where the front of a work looks, in degrees. */
  faces(q: Placed) { return q.slot.yaw + (q.piece.turn ?? 0) + (q.piece.front ?? 0) }
  /** `of`: the very one that is meant, where an enlargement stands beside its work. */
  openPiece(id: string, of?: Placed) {
    const q = of ?? this.stood(id); if (!q) return
    if (this.scale < 1 && !this.eyes) { this.sharp.whole(); this.times.length = this.span = 0; this.fit() }
    const v = this.visitor, view = viewOf(q.tall, q.radius, this.fov, this.camera.aspect, q.dims ? faceOf([q.dims.w, q.dims.h, q.dims.d], q.slot.pose) : undefined); this.last = q; this.inspect = { piece: q, view, yaw: (this.faces(q) * Math.PI) / 180, pitch: view.pitch, spin: 0, to: 0, on: 0, more: 0, dist: view.dist, lamp: new THREE.Vector2(-0.62, 0.42), back: { p: v.pos.clone(), yaw: v.yaw, pitch: v.pitch } }
    this.placeEye(); if (this.covered) this.sight = null; q.used = performance.now(); set({ open: plainId(id), phase: 'inspect' })
  }
  /** How much of the height of the picture no panel covers: on a phone the label lies over its lower part, and the picture is moved up by half of that. */
  private get free() { const v = this.camera.view; return v?.enabled ? Math.max(0.2, 1 - (2 * v.offsetY) / v.fullHeight) : 1 }
  /** Where the eye goes before the opened work, so that the whole of it stands in what is free of the picture. Asked again when the label comes, grows or is put away, until the visitor comes nearer or turns the work. */
  private placeEye() {
    const i = this.inspect!, q = i.piece, free = (i.free = this.free); i.chosen = performance.now(); i.wish = null; i.blind = false; this.house.beside = NONE; if (!q.dims) return
    const view = viewOf(q.tall, q.radius, this.fov, this.camera.aspect, faceOf([q.dims.w, q.dims.h, q.dims.d], q.slot.pose)), k = q.piece.height / q.height, l = cornersOf(q.slot, [q.dims.w * k, q.dims.h * k, q.dims.d * k], q.piece.turn); i.view = view; i.yaw = (this.faces(q) * Math.PI) / 180; i.pitch = view.pitch; i.dist = view.dist
    const from = (part?: number) => wholeFrom(l, i.yaw, i.pitch, this.fov, this.camera.aspect, part, free) /* one that only stands is seen as ever, unless it would reach over an edge */
    if (isHeld(q.slot) || from(1) > view.dist) { i.dist = view.dist = Math.max(view.dist, from()); view.most = Math.max(view.most, view.dist) } if (!view.small) this.stance(l, q.slot); else this.putEye([{ yaw: i.yaw, dist: i.dist }], (p) => p[0])
  }
  /** Where walls or things that stand fast, such as posts and furniture, keep a work out of the picture, the eye goes to the side from which most of it is seen, or stays nearer. Other works are only taken away, see `clear`. */
  private stance(l: readonly THREE.Vector3[], slot: P.Slot) {
    const i = this.inspect!, c = this.visitor.body?.c, q = i.piece; if (!c) return
    const nearer = viewOf(q.tall, q.radius, this.fov, this.camera.aspect).dist, wide = (yaw: number) => Math.max(nearer, wholeFrom(l, yaw, i.pitch, this.fov, this.camera.aspect, undefined, i.free)), far = Math.max(i.dist, ...SIDES.map((k) => wide(i.yaw + (k * Math.PI) / 180))), own = this.works.within(q, far)
    const points = spread(q.mid, l), posts = c.posts.filter((p) => { const away = Math.hypot(p.x - q.mid.x, p.z - q.mid.z); return away > p.r + 0.02 && away < far + p.r && !own(p.x, p.z) && !(Math.hypot(p.x - slot.x, p.z - slot.z) < q.radius + p.r && p.y1 <= q.low + 0.05) }), at = new V(), d = new V()
    const ask = ({ yaw, dist }: Place) => {
      const from = this.eyeOf(yaw, dist, at).distanceTo(q.mid), need = wholeFrom(l, yaw, i.pitch, this.fov, this.camera.aspect, 1, i.free), cut = Math.max(0, 1 - from / need); let lost = 0
      for (const p of points) { const far = d.subVectors(at, p).length(), t = c.cast(p, d.divideScalar(far), far - 0.05); if ((t > 0.4 && t < far - 0.05) || posts.some((o) => crosses(o, p, at))) lost++ } return Math.min(1, cut + (1 - cut) * (lost / points.length)) + (this.fromOwnHall(slot, at) ? 0 : AWAY)
    }
    this.putEye([{ yaw: i.yaw, dist: i.dist }, ...(nearer < i.dist - 0.01 ? [{ yaw: i.yaw, dist: nearer }, { yaw: i.yaw, dist: (nearer + i.dist) / 2 }] : []), ...SIDES.slice(1).map((k) => ({ yaw: i.yaw + (k * Math.PI) / 180, dist: wide(i.yaw + (k * Math.PI) / 180) }))], (l) => best(l, ask))
  }
  /** The eye never goes on its own to where a room is lacking, or it would be dark there. Then it takes the best of the places that have all theirs, or stays where it is, and what the better one needs is fetched behind everything else. Under the cover of a jump it goes to the best at once, and the cover waits for it. */
  private putEye(places: Place[], pick: (l: Place[]) => Place) {
    const i = this.inspect!, first = pick(places), lacks = this.lackAt(first); let o: Place | null = first
    if (lacks.length && this.covered) i.blind = true; else if (lacks.length) { i.wish = first; this.house.beside = new Set(lacks); const l = places.filter((p) => !this.lackAt(p).length); o = l.length ? pick(l) : null }
    if (!o) { const d = new V().subVectors(this.camera.position, i.piece.mid), dist = Math.max(0.01, d.length()); o = { yaw: Math.atan2(d.x, -d.z), dist }; i.pitch = Math.asin(d.y / dist); i.view.least = Math.min(i.view.least, dist) }
    i.yaw = o.yaw; i.dist = i.view.dist = o.dist; i.view.most = Math.max(i.view.most, o.dist)
  }
  /** The rooms that are not here and are needed there, or on the way there. */
  private lackAt(p: Place) {
    const z = this.inspect!.piece.slot.zone, to = this.eyeOf(p.yaw, p.dist, new V()), at = new V()
    return [...new Set((this.covered ? [1] : [0.25, 0.5, 0.75, 1]).flatMap((k) => { at.lerpVectors(this.camera.position, to, k); return this.house.awaits(z, this.house.small ? look(at) : groundIn(at, look(at))) }))]
  }
  /** Whether nothing is to be seen but the cover of a jump. */
  private get covered() { return !!this.post && this.post.fade <= 0 }
  /** Whether a place for the eye is in the hall of the work: from the next one looks at it through a doorway. */
  private fromOwnHall({ zone: z, x, z: along }: P.Slot, at: THREE.Vector3) { return P.zoneIn(at.x, at.y, at.z) === z && P.hallAt(z, at.x, at.z) === P.hallAt(z, x, along) }
  /** Where the eye stands before the opened work: never under its floor, and before a wall that would be between. */
  private eyeOf(yaw: number, dist: number, at: THREE.Vector3): THREE.Vector3 {
    const i = this.inspect!, q = i.piece, mid = q.mid
    at.set(Math.sin(yaw) * Math.cos(i.pitch), Math.sin(i.pitch), -Math.cos(yaw) * Math.cos(i.pitch)).multiplyScalar(dist).add(mid); at.y = Math.max(i.view.small ? Math.max(q.slot.y, q.low) + i.view.lift : P.groundY(q.slot.x, q.slot.z, q.slot.y) + 0.15, at.y)
    const b = this.visitor.body, d = at.clone().sub(mid), l = d.length(), hit = b ? b.c.cast(mid, d.divideScalar(l), l + 0.25) : Infinity; if (hit < l + 0.25 && hit > 0.5) at.copy(mid).addScaledVector(d, hit - 0.25)
    return at
  }
  closePiece() {
    const i = this.inspect; if (!i) return; this.works.clear(null); this.house.beside = NONE
    this.works.lamp(i.piece); this.visitor.yaw = i.back.yaw; this.visitor.pitch = i.back.pitch; this.visitor.from(this.camera); this.unwind.set(i.piece, Math.atan2(Math.sin(i.spin), Math.cos(i.spin))); this.inspect = null; set({ open: null, phase: 'walk' })
  }
  /** On a weak machine a great work turns about itself like the others: there a room on the way round is thrown out for want of memory and does not come back while the work is open, and the eye was held between two places that lacked it. A visitor may be stopped, never held. */
  orbit(dx: number, dy: number) { const i = this.inspect; if (i) { i.own = true; if (great(i.piece) && !this.house.small) i.round = ahead(i.round, -dx); else i.to -= dx; i.pitch = Math.max(-0.35, Math.min(i.view.high, i.pitch + dy)) } }
  zoom(f: number) { const i = this.inspect; if (i) { i.own = true; i.dist = Math.max(i.view.least, Math.min(i.view.most, i.dist * f)) } }
  lamp(x: number, y: number) { this.inspect?.lamp.set(x, y) }
  light(o: { lamp?: boolean; more?: number }) { const i = this.inspect; if (!i) return; if (o.lamp !== undefined) i.on = o.lamp ? 1 : 0; if (o.more !== undefined) i.more = o.more }
  /** A great work stays on its floor when it is turned, and the eye goes round it: turned about itself a furnace of twenty metres swung out over the rail of its deck and hung in the air, with its shadow left behind. The eye stops where a wall would press it into the work, and before a place whose rooms are not here; those are asked for then. */
  private goRound(dt: number) {
    const i = this.inspect!, q = i.piece, by = roundStep(i.round!, dt); i.round! -= by; if (!by || !q.dims) return
    const k = q.piece.height / q.height, l = cornersOf(q.slot, [q.dims.w * k, q.dims.h * k, q.dims.d * k], q.piece.turn), yaw = i.yaw + by, dist = Math.max(i.dist, reach(l, yaw, i.pitch) + CLEAR)
    const room = (y: number, d: number) => this.eyeOf(y, d, new V()).distanceTo(q.mid) - reach(l, y, i.pitch)
    if (i.looked === undefined || Math.abs(yaw - i.looked) > LOOKS / 2) {
      const next = yaw + Math.sign(by) * LOOKS, lacks = this.lackAt({ yaw: next, dist: Math.max(dist, reach(l, next, i.pitch) + CLEAR) }); if (lacks.length && !this.lackAt(i).length) { i.round = 0; i.looked = undefined; this.house.beside = new Set(lacks); return }
      i.looked = yaw; this.house.beside = NONE
    }
    if (room(yaw, dist) < Math.min(CLEAR / 3, room(i.yaw, i.dist) - 1e-6)) { i.round = 0; return }
    i.yaw = yaw; i.dist = dist; i.view.most = Math.max(i.view.most, dist)
  }
  private inspectFrame(dt: number) {
    const i = this.inspect!, q = i.piece, h = q.tall, mid = q.mid.clone(), c = this.camera; const now = performance.now()
    if (!i.own && (Math.abs(this.free - (i.free ?? 1)) > 0.02 || (i.blind && !this.covered) || (i.wish && this.covered))) this.placeEye()
    else if (i.wish && !i.own && now - (i.chosen ?? now) > 1000) { i.chosen = now; const l = this.lackAt(i.wish); if (l.length) this.house.beside = new Set(l); else this.placeEye() }
    if (i.round) this.goRound(dt)
    const at = this.eyeOf(i.yaw, i.dist, new V())
    if (q.dims && !(i.from && i.from.distanceTo(at) < 0.05 * i.dist)) { if (!i.from) this.works.clear(null); const k = q.piece.height / q.height; i.from = at.clone(); this.works.clear(q, at, cornersOf(q.slot, [q.dims.w * k, q.dims.h * k, q.dims.d * k], q.piece.turn)) }
    i.spin += (i.to - i.spin) * (1 - Math.exp(-dt * 12)); this.works.turn(q, i.spin); this.unwind.delete(q)
    c.position.lerp(at, dt && !this.covered ? 1 - Math.exp(-dt * 6) : 1) /* time stands still while the picture is dark: then the eye does not stop half way, where a room is missing that its own place does not need */; c.up.set(0, 1, 0); c.lookAt(mid); c.updateMatrixWorld()
    const u = q.uniforms; if (!i.on) { this.works.lamp(q); return }
    const R = new V(1, 0, 0).applyQuaternion(c.quaternion), F = new V(0, 0, 1).applyQuaternion(c.quaternion), r = Math.max(h, q.radius * 2) * 0.62
    u.uLampWarm.value = 0; u.uLampOn.value = (4 * r * r + 2) * besideOwn((u.uKey.value as THREE.Vector3).length(), q.piece.material); (u.uLampP.value as THREE.Vector3).copy(mid).addScaledVector(R, i.lamp.x * r * 2.1).add(new V(0, i.lamp.y * r * 2.1, 0)).addScaledVector(F, r * (1.25 - Math.min(0.95, i.lamp.length() * 0.75)))
  }

  resize() {
    if (this.eyes) return
    const el = this.canvas.parentElement ?? this.canvas, w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, ofGrade(TIERS[this.tier], this.tier).dpr), W = Math.floor(w * dpr), H = Math.floor(h * dpr)
    if (this.canvas.width !== W || this.canvas.height !== H) { this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); this.blank = true }
    this.camera.aspect = w / h; this.camera.fov = this.angle = w / h < 0.8 ? 74 : 60; this.usual = true; this.camera.updateProjectionMatrix(); this.fit()
  }
  private fit() { this.post.size(this.canvas.width * this.scale, this.canvas.height * this.scale) }
  private get least() { return Math.min(1, Math.max(1, this.canvas.clientWidth) / Math.max(1, this.canvas.width)) }
  private pace(ms: number) {
    if (this.fixedScale || this.eyes || this.inspect) return
    if (ms > 1000) return; this.times.push(ms); this.span += ms; if (this.times.length < 50 && (this.span < 1500 || this.times.length < 6)) return
    const s = [...this.times].sort((a, b) => a - b)[this.times.length >> 1], crawls = s > CRAWL; this.times.length = this.span = 0; const least = this.least, was = this.scale
    if (crawls && (this.scale < least + 0.02 || this.sharp.tried) && this.stocked && !this.flight && this.house.idle && this.works.idle) { if (++this.heavy === 4) this.tooMuch() } else if (!crawls) this.heavy = 0
    if (Math.abs(this.sharp.look(s, least) - was) > 0.005) this.fit()
  }
  private span = 0
  private asksIn: P.ZoneId | null = null
  private twice: Twice
  private heavy = 0
  /** Told once a visit, when this level is more than the machine can carry. */
  tooMuch: () => void = () => {}
  hold(on: boolean) { this.paused = on; this.times.length = this.span = 0 }
  private started = false
  /** Once only: a second loop would draw every picture twice. */
  start() { if (this.started) return; this.started = true; this.clock.connect(document); document.addEventListener('visibilitychange', this.away); const loop = () => { if (this.dead) return; this.raf = requestAnimationFrame(loop); this.frame() }; loop() }

  /** The first dark picture has said what it waits for, before the dark was reckoned. */
  private told = false
  /** While something is waited for on foot the last whole picture stays on the screen: what comes is drawn behind it, and neither a black one nor an unfinished one is shown. */
  private shown = new Shown()
  get stays() { return this.shown.stays }
  private get across() { return this.canvas.width * 65536 + this.canvas.height }
  /** The closed gate somebody stands at says what it waits for, in the very picture in which he comes to it: asked after the feet have moved. */
  private saysGate(now: number, step?: number) {
    const s = get(), gate = s.phase === 'walk' && step === undefined && !this.flight && this.post.shut > 0 ? this.house.gateWaits : null, share = gate === null ? null : percent(gate, s.behind ? s.share : 0), stalled = this.house.gateStalls(now, gate), fails = stalled && this.house.refused, to = this.house.gateTo
    if (gate !== null ? s.behind !== to || s.share !== share || s.stalled !== stalled || s.fails !== fails : s.behind) set(gate !== null ? { bringing: true, behind: to, share, slow: false, stalled, fails } : { bringing: false, behind: null, share: null, slow: false, stalled: false, fails: false })
  }
  private spare = new Spare()
  /** While the page lies in the background no picture is asked for: that time is no picture's either. */
  private away = () => this.spare.up()
  frame(step?: number) { moment(() => this.picture(step)) }
  /** Whether what is hidden is left out: while somebody walks. What is photographed, filmed, flown over or seen through glasses is drawn whole. `always` and `never` are for measuring (scripts/look/unseen.mjs). */
  veils: 'walking' | 'always' | 'never' = 'walking'
  private measured = false
  get hides() { return this.veils === 'always' || (this.veils === 'walking' && !this.measured && get().phase === 'walk' && !this.eyes && !this.rig && !this.flight && !this.film.playing && !this.inspect) }
  private picture(step?: number) {
    this.measured = step !== undefined
    if (this.paused && step === undefined) { this.clock.update(); this.spare.up(); return }
    if (step === undefined && !this.hidden && !this.film.playing) { const now = performance.now(); if (this.spare.holds(now, this.house.setsUp)) { this.times.length = this.span = 0; return } this.spare.drew(now) } else if (step === undefined) this.spare.up()
    this.clock.update(); const real = this.clock.getDelta(), t0 = performance.now(), s = get(), at = this.flight || s.zone
    const on = this.stocked && step === undefined && !this.film.playing, bare = on && (this.lacking(at) || this.house.halts), hollow = on ? this.house.hollow(at, this.sightIn(at)) : NONE_LACKS, waits = on && (bare || hollow.length > 0 || !this.house.there(at, this.sightIn(at)) || (this.dark > 0 && s.phase === 'walk' && !this.flight && !s.eager && !this.own(at))), over = this.patience.ended(waits, at, waits ? this.house.share(at, this.sightIn(at)) + this.house.steps(at, this.sightIn(at)) : 1, lastByte(), t0) || (waits && this.house.doors.waited(at)), ended = over && !hollow.length /* never on the open sky, however long it takes: one may ask anew, or go back */, lack = waits && !ended; this.house.bareOf = over ? hollow : NONE_LACKS; if (over && hollow.length) this.house.keepsAsking(hollow, t0); if (ended && !this.over) goOn(`the rest of ${at}`, `nothing more came of ${this.house.awaits(at, this.sightIn(at)).join(', ') || 'its works'}`); this.over = ended; this.house.workless = (lack && bare) || (on && this.post.fade <= 0 && !this.flight && !s.eager && !this.stands(at)) /* under a cover too the works it waits for have the line for themselves: once the hall was whole, finer pictures and other halls took it for 17 s, and the number stood still */; const dt = step ?? (lack ? 0 : Math.min(0.05, real))
    if (lack) { this.post.shut = 0; this.dark ||= t0; const long = t0 - this.dark, stalled = over && hollow.length > 0, slow = long >= SLOW || stalled, fails = stalled && this.house.refused; if (this.post.fade > 0) { /* from the first dark picture on: on a slow machine the next one may be eight seconds away */ const share = percent(this.house.share(at, this.sightIn(at)), s.bringing ? s.share : 0), awaited = this.house.awaitedZone(at, this.sightIn(at)); if (!s.bringing || s.behind || s.awaited !== awaited || s.share !== share || s.slow !== slow || s.stalled !== stalled || s.fails !== fails) set({ bringing: true, behind: null, awaited, share, slow, stalled, fails }) } } else { if (this.dark || this.told) { this.dark = 0; this.told = false } if (s.phase === 'walk' && step === undefined && !this.flight && t0 - this.stoodAt > 500) { const v = this.visitor; this.stoodAt = t0; this.stood_ = [v.pos.x, v.pos.z, (v.yaw * 180) / Math.PI, (v.pitch * 180) / Math.PI, v.pos.y] } this.post.shut = 1 /* whole at once, never out of the dark: on a slow machine the next picture may be a second away */; if (s.bringing && !s.behind && this.post.fade > 0) set({ bringing: false, share: null, slow: false, stalled: false, fails: false }) } renew()
    this.gl.info.reset(); this.u.uTime.value = (this.u.uTime.value as number) + (s.still ? 0 : dt)
    this.gong.pace = setting('walking', 'gong'); this.house.holdDoors(t0, (id) => { const v = this.viewFrom(s.zone); return !s.eager && this.works.lacks(v.eye, [id as P.ZoneId], v.rooms) }); renew()
    { const p = this.visitor.pos, here = s.phase === 'walk', way = here && !this.flight && this.gong.aboard(p) ? this.gong.way : null; const flown = this.film.playing && this.film.tour && !this.hidden ? this.film.ride : null; this.house.way = way ?? flown?.way ?? null; this.house.goal = way ? this.gong.stops[this.gong.to]?.id ?? null : flown?.goal ?? null; renew(); if (way) this.asked ||= t0; else this.asked = 0; const holds = !!way && t0 - this.asked < RIDE && !this.house.wayThere; let left = dt; while (left > 1e-6) { const k = Math.min(left, 1 / 30); this.gong.step(k, { aboard: here && this.gong.aboard(p), between: here && this.gong.between(p) && !this.house.doors.heldBefore(p), holds }); this.step(k); left -= k; renew() } if (!dt) { this.step(0); renew() } }
    if (this.gong.to !== this.bound) { if (this.bound >= 0 && !this.gong.still) tell({ k: 'gong', to: this.gong.stops[this.gong.to]?.id ?? 'dock' }); this.bound = this.gong.to }
    { const leaf = this.leaves.look(this.gong, t0 / 1000); if (leaf && (s.phase === 'walk' || s.phase === 'inspect') && !this.flight && !this.film.playing && hearsLeaf(this.visitor.pos, leaf.y)) tell({ k: 'gate', ...leaf }) }
    const c = this.camera, zone = this.inspect ? this.inspect.piece.slot.zone : this.flight ? this.flight : P.zoneOf(c.position, s.phase === 'walk' && !this.film.playing && (!this.rig || this.eyes) ? this.visitor.pos : null); set({ zone, hall: P.hallAt(zone, c.position.x, c.position.z) }); this.reckoned = this.flight; renew(); const ours = touched(); if (ours) stand({ room: zone, hour: s.hour, quality: this.tier })
    this.house.allFrom ??= (eye, z) => { const v = look(eye); return !this.works.lacks(eye, [z], v ? this.house.waitedIn(v.rooms, z, v) : null) }
    this.house.passes(s.phase === 'walk' && !this.flight && !this.film.playing && !this.inspect && step === undefined ? c.position : null); renew()
    /* one step may lead into a room that is not here, or into the closed leaf before it: that very picture is dark already, not only the next */ if (this.stocked && step === undefined && !waits && !this.film.playing && !this.house.doors.waited(this.flight || zone) && (this.house.halts || !this.house.there(this.flight || zone, this.sightIn(this.flight || zone)))) { this.post.shut = 0; if (this.post.fade > 0) { this.told = true; renew(); const at = this.flight || zone; set({ bringing: true, behind: null, awaited: this.house.awaitedZone(at, this.sightIn(at)), share: percent(this.house.share(at, this.sightIn(at))), slow: false, stalled: false, fails: false }) } renew() }
    if (!this.hidden) this.house.released = false
    if (!lack) this.saysGate(t0, step)
    if (s.phase === 'walk' && this.gong.still && !this.gong.aboard(this.visitor.pos)) { if (zone === 'steps' && !this.gong.aloft) this.gong.send('dock'); else if (zone === 'lamps' && this.gong.aloft) this.gong.send('lamp') }
    for (const [q, k] of this.unwind) { const n = Math.abs(k) < 0.004 ? 0 : k * Math.exp(-dt * 5); this.works.turn(q, n); if (n) this.unwind.set(q, n); else this.unwind.delete(q) }
    const target = (this.house.exposure(zone) ?? EXPO[zone] ?? INSIDE) * setting('rooms', 'exposure') * (this.hours.at.y > 0 && OPEN_SKY.includes(zone) ? DAY_EYE : 1); this.expo *= Math.pow(target / this.expo, step === 0 || this.hours.lid === 0 ? 1 : 1 - Math.exp(-dt * 2.2)); if (step === 0) this.post.snap = true; this.u.uExpo.value = this.expo; if (ours) this.lights.frame(this.expo, zone, this.post.wb, this.placed.values(), plainId, dt)
    this.sight = this.flight ? null : this.house.small ? look(c.position) : groundIn(c.position, look(c.position)) /* from the air everything out of doors is meant, wherever the eye goes */; renew(); const sees = this.sees(zone); if (step === undefined || this.eyes) { const dark = this.hidden || this.post.fade <= 0; const tour = this.film.playing && this.film.tour, before = tour ? (dark ? this.film.place : this.film.next) : null /* what the film stands before goes first, whatever else is asked for from here */, back = tour ? null : this.behindLeaf(zone), first = before && this.viewAt(before), coming = tour && !dark && !(first && this.works.asks(first, this.tiny)) ? this.film.works.find((v) => this.works.asks(v, this.tiny)) : null /* once these are on their way, those of the next half minute, in the order of the way */; /* on foot, in one room, with none on its way: what to fetch and what to give back is asked twenty times a second and not sixty, of the works in one picture and of the rooms in the next */ const calm = step === undefined && !dark && !tour && !back && !this.house.keeps && !this.house.way && !this.house.loads && this.asksIn === zone, turn = this.house.thirdOf; this.asksIn = zone
      if (!calm || turn === 0) this.works.stream(back && !sees.includes(back.zones[0]) ? [...sees, ...back.zones] : sees, dark ? 12 : 2, coming ?? first ? { ...(coming ?? first)!, film: true } : tour ? null : back ?? (this.house.keeps ? { ...this.viewFrom(zone), zones: [zone], only: zone } : dark ? this.viewFrom(zone) : null)); if (!calm || turn === 1) this.house.stream(sees, this.sight) }
    { const pass = step ?? Math.max(1e-4, Math.min(0.05, real)); this.hours.step(s.hour, pass, this.house.turning); this.carry(pass, s.torch && s.phase !== 'film' && !this.film.playing); this.weather.step(pass, { rain: s.rain, storm: s.storm, hour: s.hour, eye: c.position, open: OPEN_SKY.some((z) => sees.includes(z)), still: s.still }) }
    this.works.show(sees); this.stall.show(sees); this.marks.update(dt, sees); this.house.show(sees, dt, this.sight); this.works.stand(); this.sky.show(this.house.sky, dt, BELLS.has(zone)); if (this.plain) { this.plain.afar = this.afar.show(this.house.airHere, this.film.flies, step ?? Math.min(0.05, real), this.house.ringsHere); this.plain.show(zone, sees, dt) } this.signs?.show(sees); for (const f of this.onFrame) f(dt)
    this.heavens.show(sees.includes('heavens') || sees.includes('hours'))
    const draw = (cam: THREE.PerspectiveCamera, to: THREE.WebGLRenderTarget | null) => { this.gl.setClearColor(0x020202, 1); this.gl.setRenderTarget(this.post.scene); this.gl.clear(); this.gl.render(this.scene, cam); this.post.lid = this.visitor.lid * this.hours.lid; if (!this.stays) this.post.run(to) }
    const under = step === undefined && this.hidden && this.seenOnce; if (!under) this.rest.up(); const next = this.shown.next(step === undefined && !this.eyes && !this.rig, this.post, this.across, under, under && this.rest.due(t0)); if (next !== 'draw') { if (next === 'clear') { this.gl.setRenderTarget(null); this.gl.setClearColor(0x000000, 1); this.gl.clear() } this.times.length = this.span = 0; return }
    const door = step === undefined && s.phase === 'ready' && this.seenOnce && !this.eyes && !under; if (!door) this.door.up(); else if (this.door.holds(t0)) { this.times.length = this.span = 0; return }
    this.sky.clouds?.drawn(!under) /* asked anew in each picture, after the cover has moved: the first one that is seen has them */
    if (this.sky.clouds) this.sky.clouds.walled = walledIn(zone, this.sight, OPEN_SKY)
    const floor = this.eyes ? null : this.house.floorAt(zone), mirror = () => { if (!floor) this.polish.rest(); else { if (floor.open) this.sky.mesh.layers.enable(LAYER); else this.sky.mesh.layers.disable(LAYER); this.house.walled(!!floor.open); this.sky.above.value = 1; this.works.mirrored(true); this.house.mirrored(true); this.polish.draw(this.scene, c, floor, this.post.scene.width, this.post.scene.height); this.works.mirrored(false); this.house.mirrored(false); this.sky.above.value = 0 } }
    this.twice(mirror, () => { if (this.eyes) for (const e of this.eyes) draw(e.cam, e.to); else draw(c, null); this.sky.clouds?.drawn(true) }); this.shown.drew(this.post.fade * this.post.shut * this.post.lid, this.across)
    this.heavens.show(false); this.stats = { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, programs: this.gl.info.programs?.length ?? 0, ms: performance.now() - t0, scale: this.scale }
    this.seenOnce = true; if (under) this.card.mark(); if (door) this.door.drew(t0); if (under) this.rest.drew(performance.now()); if (step === undefined && real > 0) this.pace(real * 1000)
  }
  /** Close to a small work the picture begins nearer to the eye, and as it was when the eye has gone away again. */
  private lens() { const q = this.last, c = this.camera; if (!q) return; const n = nearOf(q.tall, q.radius, c.position.distanceTo(q.mid)); if (Math.abs(n - c.near) > 1e-5) { c.near = n; c.updateProjectionMatrix() } if (!this.inspect && n === NEAR) this.last = null }
  private carried = 0
  /** The visitor's lamp, held out to the right so that raised work throws its relief. Its flame is never quite still, but for whoever wants less motion. */
  private carry(dt: number, on: boolean) {
    const t = this.u.uTorch.value as THREE.Vector4; this.carried += ((on ? 1 : 0) - this.carried) * (dt ? 1 - Math.exp(-dt * 6) : 1); if (this.carried < 0.004) { t.w = 0; return }
    const e = this.camera.matrixWorld.elements, p = this.camera.position, time = this.u.uTime.value as number; t.set(p.x + e[0] * 0.75 - e[8] * 0.3, p.y - 0.05, p.z + e[2] * 0.75 - e[10] * 0.3, (this.carried * TORCH / this.expo) * (0.97 + 0.03 * Math.sin(time * 9 + 2 * Math.sin(time * 3.7))))
  }
  private step(dt: number) { if (this.inspect) this.inspectFrame(dt); else if (this.film.playing) this.film.update(dt); else if (this.rig) this.rig(dt); else this.visitor.update(dt); this.lens() }

  /** One frame for a picture that is made to be shared. What a visitor photographs himself shows the room as it is. */
  pictured() { this.works.forShow = true; try { this.frame(1e-4) } finally { this.works.forShow = false } }
  async photograph(o: { signal?: AbortSignal; type?: string; onProgress?: (k: number) => void } = {}): Promise<Blob> {
    o.onProgress?.(0.5); this.frame(1e-4); const b = await new Promise<Blob | null>((r) => this.canvas.toBlob(r, o.type ?? 'image/png')); if (o.signal?.aborted || !b) throw new Error('cancelled'); return b
  }
  async settle(near = true) {
    for (let k = 0; k < 600; k++) { const sees = this.sees(get().zone); this.works.stream(sees, 6); if (k % 10 === 0) { this.frame(1e-4); this.house.aim() } this.house.stream(sees, this.sight); const todo = this.works.bare(sees) || this.house.bare(sees, this.sight) || !this.house.idle || (near && this.works.owing()); if (!todo && this.works.idle) break; await new Promise((r) => setTimeout(r, 30)) }
  }
  teleport(x: number, z: number, yaw: number, pitch: number, y: number) {
    this.film.stop(); this.visitor.jump(x, z, yaw, pitch, y); this.sight = null /* until the next picture: what was seen from the old place says nothing of the new one */
  }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); document.removeEventListener('visibilitychange', this.away); this.ro.disconnect(); this.signs?.dispose(); this.works.dispose(); this.heavens.dispose(); this.stall.dispose(); this.marks.dispose(); this.ready?.dispose(); this.house.dispose(); this.afar.dispose(); this.plain?.dispose(); this.polish.dispose(); this.sky.dispose(); this.hours.dispose(); this.weather.dispose(); this.visitor.dispose(); this.clock.dispose(); this.post.dispose(); this.gl.dispose() }
}
const NONE_LACKS: never[] = []
const breath = () => new Promise((r) => setTimeout(r, 0))
const FIRST_SEEN: P.ZoneId[] = P.SEES.link
