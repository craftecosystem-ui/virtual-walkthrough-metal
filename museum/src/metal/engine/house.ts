import { HALL as SKY_HALL, kindIn, stripIn } from './heavens'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Post } from '../world/collide'
import { goneFor, bytes, json, lastByte, partOf as comeOf, READ, unzipped, within } from './again'
import { RANK } from './line'
import { Ahead, spares } from './ahead'
import { behindCore, CORE, openTo } from '../world/behind'
import { leaveBare } from '../world/bare'
import * as P from '../world/plan'
import { drumFirst, outOfDrum } from '../world/drum'
import { onTheWay, TUBE, type Seen } from '../world/sight'
import { look } from './sight'
import { WITHIN as DRUM_WITHIN, acrossOf } from './ring'
import type { Crowd } from '../world/crowd'
import { aboveRim, beneath, layersOf, outsideOf, turnedOut, unfinished, wornBy, type Outer } from '../world/shell'
import { DRAWN, PAIRS, pairsOf, apartOf, calmOf, opposed, namesFrom, lampsForWorks, lampsOf, lampsOnly, merged, nearOf, pairAt, shareAt, type Apart, type Beam, type Grid } from './beams'
import { beginAside, gridSliced } from './gathering'
import { Ways } from './ways'
import { nameOfPart, nameOfWork, partsOf, put, roomOf, short, speaks, stampOf, Unseen, type Hidden } from './unseen'
import TABLES from '../world/unseen.json'
import { Embers } from './embers'
import { catches, givesWay, rivalOf, thrownIn, yields } from './thrown'
import { Folk, peopled } from './folk'
import { atStand, capOf, heightsOf, pairOf, thirdOf, type Cap } from './caps'
import type { Engine } from './engine'
import { tell } from './events'
import { doubled, openOf, shineOf, throughDoors, turnedOver } from './doubled'
import { flamesOf as flamesOfRows, isHigh, mirrored, rowsLight, rowsMesh, rowsNear, rowsOfHalf, rowsUnder, wallsOf } from './rows'
import { Flames, smallFlames } from './flames'
import { vaguely } from './vague'
import { sandOf } from './sand'
import { behindWorks } from './spot'
import { SANDS } from '../world/figures'
import type { Uniforms } from './glsl'
import { shownAt, type Turning as Hourly } from './hours'
import type { Files } from './helpers'
import { evenOf } from './even'
import { postOf, softOf } from './soft'
import { FADES } from './afar'
import { appear } from './appear'
import { moltenOf, sparksWith } from './molten'
import { lampsFirst } from './within'
import { bladesLast, byTheFire, flameless, leftOut } from './blades'
import { ahead as aheadOf, heading, onward } from './onward'
import { Glass } from './glass'
import { around, byTheStairs, enclosed, firstIn, grounded, inHall, inward } from './inward'
import { ANEW, PASSED, SOON, entersIn, later, likely, mayFetch, settles, tight } from './hold'
import { BEYOND, faceNear, lightNear, panels, triangles } from './beyond'
import { insideOf, BEHIND, bronze, doorOf, faceOf, banded, faced } from './door'
import { builtAt, closet, cover, dimmed, ends, inAir, leaves, LID, lid, plate, sized, unbuilt, type End, type Sheet } from './shut'
import { levelAt } from './foot'
import { lay } from './laid'
import { relight } from './relit'
import { ceiling, rideCeiling } from './ceiling'
import { behindLeaf, doorway, dusk, facesLeaf, ownLeaves, GATE, plateAt, SECOND, duskOf, dusky, GAP, GOLD, toTheAir, overTheAir, underRim } from './dusk'
import { skirt } from './skirt'
import { behindIt, HALL, Held, holdGates, isLanding, mouthGates, NORTH, OPEN_SILL, OUTWARD, PORCH, STOREY, storeyGates } from './held'
import { ceilingOf, floorOf, GROUND, Pit, SUNKEN, TOP, topOf } from './pit'
import { OPEN_AIR } from './plain'
import { wallBelow } from './mirrorwall'
import { LAYER, HIGH, RIDES, SHARE, mirrors, reflected, type Polished } from './polish'
import { between } from './storeys'
import { Worn, WORN_AT } from './worn'
import { paneSeen, panesOf, panesShown, wideOf } from './panes'
import { Wake } from './wake'
import { Waves } from './voice'
import { glowOf, Motion, type Moving } from './keys/motion'
import { follow, outlookOf, paneMaterial } from './outlook'
import type { Sparks } from './keys/sparks'
import { Air } from './keys/tremble'
import { bytesOf, oneByOne, recipe } from './keys/warm'
import { CUTS, Pictures, type Picture, type Source } from './light'
import { depthFirst, sparing } from './deep'
import { jointOf } from './joint'
import { clearedBy, meshesOf } from './open'
import { askedOf, cellIn, cellOf, choose, laterOf, listsOf, metresOf, besideIt, reach, standing, type ListInfo } from './lists'
import { wallsFrom } from './walls'
import { STANDLESS, stoodIn } from './stood'
import { BESIDE } from '../world/beside'
import { Barred, behindBar, inBar } from '../world/barred'
import { notBuilt } from '../sutradhar/shown'
import { outline } from '../world/outline'
import { blocksOf, stepOf } from '../world/cases'
import { smaller } from './sharp'
import { HIDDEN, UNSEEN, cornerOf, isSmall, leadOf, reserveOf, sizeAt, SMALL, SPARE } from './sizes'
import { belongs, hallOf, bedGoes, awaitedIn, onlyFarther, seen, shareOf, comingOf, MADE, shellsOf, standFirst, standsIn, opensTo, under, usable, wallless } from './until'
import { roomMaterial, type Cover, type Lighting } from './metal'
import { alongOf, nearestOf, swingOf, type Ring, type Swing } from './rings'
import { get, type Hour, type Tier } from './state'
import { came, fell, goOn, Patience, without } from './without'
import { moment, renew, Said } from './moment'

type V3 = [number, number, number]
/** Of how many lamps a point is lit one by one, into how many points a wide one is parted at most, along and across, and how much of a cell a lamp takes to fade. */
export const APART = { value: new THREE.Vector4(DRAWN, 2, 2, 0.15) }
interface PackedSkin { metres: [number, number]; normalScale?: number; colour?: string; colourFactor?: V3; normal?: string; orm?: string; files?: { colour?: Files; normal?: Files; rm?: Files }; roughFactor?: number; metalFactor?: number; f0?: number; ball?: boolean; cut?: number; glowColour?: V3; glowFactor?: V3; twoSided?: boolean; blend?: string; once?: boolean }
interface Moves { parts?: Moving[]; sparks?: Sparks[]; embers?: { skin: string } }
interface Fanned { by: Moving; glow: THREE.Vector3; own: THREE.Vector3 }
interface Shake extends Uniforms { uTime: THREE.IUniform<number>; uHang: THREE.IUniform<THREE.Vector3>; uVisitor: THREE.IUniform<THREE.Vector4> }
interface Lamp { at: V3; size?: number; power?: number; kind?: string }
type Move = string | { at: V3; axis: V3; degrees: number; waits?: string }
interface Turned { covers: string | string[]; az: number; centre: [number, number] }
interface PackedRoom {
  waits?: boolean; /** Its finest shape is only for whoever stands in it. */ alone?: boolean; /** What its doorways show while the room behind is still coming. */ dusk?: V3; outer?: Outer; polished?: Polished; wakes?: { glints: string[] }; aims?: boolean; disc?: { at: V3; r: number; tone: V3 }; crowd?: Crowd; covers: string[]; glb: string; mid?: string; distant?: string; far?: string; from?: ListInfo['from']; lists?: ListInfo['lists']; turns?: Record<string, Ring>; motion?: Moves; blocked?: Post[]; /** Beds of grain and reeds, held by their own outlines. */ planted?: Post[]; sees?: string[]; sky?: { file: string; size: number }; light?: string; captures?: Cap[]; hull?: { axis: [number, number]; profile: [number, number][] } | null
  /** By hour and by the file of the evening: the file that takes its place. */ hours?: Partial<Record<Hour, Record<string, string>>>
  /** The great rings, a small piece of their own: whoever stands in the crown needs them and nothing else of the open air. */ rings?: Pick<PackedRoom, 'glb' | 'lists' | 'light' | 'turns'>
  /** What its files weigh. `first`: the sizes that come first. */
  bytes?: { ktx2?: number; first?: number; fine?: number }
  gleams?: Record<string, number>; lamps?: Lamp[]; flames?: { file: string; count: number }; door?: Record<string, number | null>; lightParts?: { from: V3[]; file: string }[]; moves?: Record<string, Move>; turned?: Turned[]; stands?: Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; pose?: number[][]; shift?: number[]; case?: number[]; open?: boolean; second?: P.Second; large?: P.Large }>; skins: Record<string, string>; bounds?: { min: V3; max: V3 }; expose?: number; above?: number; pit?: number; beams?: Beam[]; /** Lamps that light its works and nothing else. */ forWorks?: Beam[]; /** How much of one of its `beams` reaches the works, by its number: all of it where nothing is said. */ less?: Record<string, number>; apart?: boolean; named?: string; /** Of a skin: how much of each of four lamps arrives, over a box of the light picture. */ shades?: Record<string, { file: string; size: number; /** Its height, where the picture is not square. */ tall?: number; layers: number; box: [number, number, number, number]; beams: number[] }>
}
interface Index { rooms: Record<string, PackedRoom>; skins: Record<string, PackedSkin> }
interface Points { colour: Picture[]; metres: [number, number]; at: Float32Array; door: number }
/** Where the closed leaf of a doorway stands. */
/** A place, and for the film where it looks from there. */
export interface Spot { x: number; y: number; z: number; to?: { x: number; y: number; z: number } }
interface Leaf { way: End; level: number }
interface Hinge { node: THREE.Object3D; base: THREE.Matrix4; at: THREE.Vector3; axis: THREE.Vector3; turn: number; door: boolean; waits: string | null; open: number; world: THREE.Vector3 }
/** Pieces of a flight that reach through the skin of the great Bell, and how much of each lies within it. */
interface Place { through?: { g: THREE.BufferGeometry; within: number }[]; /** How many of its small lamps lie within, and how many it has. */ lampsIn?: [number, number]; /** Petals of the great Bell that stand in a flight, and how much of their mesh stands elsewhere. */ blades?: { g: THREE.BufferGeometry; within: number; /** Whether an eye there goes without the rest. */ out: (x: number, y: number, z: number) => boolean }[] }
/** So many pictures go by before it is asked again how fine every picture has to be; the ways for it are reckoned in shares meanwhile (ways.ts). */
const AIMS = 9
/** The numbers of the works in the table, by their places: a name is a long thing to make in every picture. */
const NUMBERS = new WeakMap<object, { x: number; y: number; z: number; of: Unseen | null; n: number | undefined }>()
/** Whether a room is in this picture, or would be but for the walls before it. */
const stands = (p: { root: THREE.Object3D; veiled?: boolean }) => p.root.visible || !!p.veiled
interface Parts { key: string; list: { m: THREE.Mesh; n: number | undefined }[]; said: Hidden | null; /** Hidden from the eye, but not in the mirror, or the other way round. */ odd: { m: THREE.Mesh; eye: boolean; below: boolean }[] }
interface Gate { node: THREE.Object3D; base: THREE.Matrix4; id: string | null; sunk: number }
/** A storey of the shaft that ends lower than this above the gong is under it. */
const UNDER = 0.6
/** So high above the plate of the gong the shaft is drawn a second time; what is higher the panorama shows. */
const TALL = 7
interface Cell { id: string; from: number[]; lists: THREE.Object3D[][]; box: THREE.Box3 | null; at: number; ring: Turning | null }
interface Turning { ring: Ring; swing: Swing; nodes: { node: THREE.Object3D; base: THREE.Matrix4 }[]; way: THREE.Matrix4; back: THREE.Matrix4; at: number; along: Float32Array }
interface Place { id: string; zones: Set<P.ZoneId>; covers: string[]; turn: THREE.Matrix4; root: THREE.Group; /** Seen by the plan, but the core of the great bell stands before it. */ hid?: boolean; /** Hidden by the walls of other rooms, as the table says: it is there, and all that asks whether it is drawn hears yes. */ veiled?: boolean; /** Nor does the mirror of the floor show anything of it. */ gone?: boolean; /** Its parts, and what the table said of them last. */ parts?: Parts; deep?: THREE.Mesh[]; /** Its shapes in the oil. */ under?: THREE.Mesh[]; light: Lighting; others: Map<number, Lighting>; shapes: THREE.Object3D[]; cells: Cell[]; /** The same cells by the names their pieces carry. */ named?: Map<string, Cell>; rings: Turning[]; motion: Motion[]; coals: Fanned[]; shake: Shake | null; wake: { m: Wake; u: Uniforms; x: number; z: number } | null; /** The leaves and horns of the Voice, while a wave runs. */ waves?: Waves | null; air: Air; sparks: THREE.Mesh | null; folk: Folk | null; flames: THREE.Mesh | null; glass: Glass | null; steps: THREE.Mesh[]; outer: THREE.Mesh[]; hinges: Hinge[]; gates: Gate[]; tray: THREE.Object3D[]; until: { node: THREE.Object3D; id: string; cell: Cell | null }[]; /** What closes a gate, and the hall behind it; null where that hall is not finished. */ shutters: { node: THREE.Object3D; hall: string | null; cell: Cell | null }[]; cubes: Picture[]; rides: boolean; called: number; capAt?: THREE.Vector3; open: boolean }
interface Suite { /** Breaks off its files while they are on their way, and how often that was done. */ stop?: AbortController | null; cuts?: number; /** Since when it is on its way. */ since?: number; /** The steps of work done on it, ever. */ steps?: number; /** How much of the work that comes after its files is done, 0 to 1. */ made?: number; /** Where the visitor stood when it was thrown out for want of memory. */ out?: THREE.Vector3; /** The grid without the wide lamps, for the floor that gleams of their true shape. */ bare?: Grid; /** Colours that the outside of a bell reads a second time, eleven times as large: they stay as fine as their smallest file. */ broad?: Set<Picture>; paned?: Uint8Array | null; apart?: Apart; /** The two lamps of its own that each piece of some skins shows. */ pairs?: { skins: readonly string[]; light: { uPair: { value: number }; uLamps: { value: THREE.DataTexture } } }; shades?: Record<string, { uShade: { value: THREE.DataArrayTexture }; uShadeAt: THREE.IUniform; uShadeOf: THREE.IUniform }>; ahead?: ReturnType<typeof merged>; /** Whose piece it is. */ of?: Suite; /** The room it stands in for, in its light far form: a storey of the shaft, or what one sees across the open air. */ far?: Suite; id: string; info: PackedRoom; places: Place[]; state: 'away' | 'coming' | 'here'; pictures: Picture[]; light: Picture | null; lightMetres: number; points: Points[]; seen: number; lost: number; box: THREE.Box3; grids: Grid[]; sky: Picture | null; grain: number; solid: number; freed: number; got: number; /** The place in its list of the form that is still on its way behind the open door, -1 when none is. */ late: number; /** The one still on its way did not come: the near one stays in its place. */ near?: boolean; /** It did not come, and nobody waits for it any more; it is asked for again now and then. */ gave?: boolean }

const RAD = Math.PI / 180, FACE: ((s: number, t: number) => V3)[] = [(s, t) => [1, -t, -s], (s, t) => [-1, -t, s], (s, t) => [s, 1, t], (s, t) => [s, -1, -t], (s, t) => [s, -t, 1], (s, t) => [-s, -t, -1]]
const SHARP: Record<Tier, number> = { low: 4, medium: 8, high: 8 }
/** The room of the open air that holds the hull of the great bell. */
const HULL = 'chain'
export const OUT_OF_DOORS: readonly P.ZoneId[] = ['link', 'chain', 'cymbals', 'carillon', 'bazaar']

function painted(colour: (d: V3, rough: number) => V3, size = 32) {
  const level = (n: number, rough: number) => FACE.map((f) => {
    const px = new Uint16Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = f(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1), l = Math.hypot(...d), c = colour([d[0] / l, d[1] / l, d[2] / l], rough), i = (y * n + x) * 4; for (let k = 0; k < 3; k++) px[i + k] = THREE.DataUtils.toHalfFloat(c[k]); px[i + 3] = 15360 }
    const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t
  }), t = new THREE.CubeTexture(level(size, 0) as unknown as HTMLImageElement[], undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearMipmapLinearFilter, THREE.RGBAFormat, THREE.HalfFloatType), more: unknown[] = []
  for (let n = size >> 1, l = 1; n >= 1; n >>= 1, l++) more.push({ image: level(n, Math.min(1, l / 5)).map((image) => ({ image: image.image })) })
  t.mipmaps = more as never[]; t.generateMipmaps = false; t.needsUpdate = true; return t
}
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const LIGHT_GATE = 1
/** Seen from further off than this under the cover, a room begins with smaller pictures of its light and its mirrors, metres. They lie in the same files, the smallest first. */
const FAR_OFF = 20
/** What is nearer than this on the gong comes whole under the cover, its reserve too: on its table and floor one sees the grain change, metres. */
const CLOSE_BY = 12
/** A room that is still coming opens only when what is nearer to the visitor than this is as fine as the middle of the screen needs: the wall beside its door is what one sees first, metres. */
const AT_DOOR = 0
/** `aside` of a room whose middle lies more than some 65 degrees off the first look: nothing of it is in the first picture's middle. */
const OUT_OF_LOOK = 5.8
const indoors = (d: V3, r: number): V3 => { const up = Math.min(1, Math.max(0, (d[1] * 0.5 + 0.5 - 0.1) / 0.8)), c = mix([0.1, 0.075, 0.055], [0.3, 0.24, 0.19], up * up * (3 - 2 * up)), row = Math.exp(-(((d[1] - 0.28) / (0.05 + r * 0.5)) ** 2)) * (0.5 + 0.5 * Math.cos(Math.atan2(d[0], -d[2]) * 7)) ** (24 + (1 - 24) * r) * (1 - 0.65 * r); return [c[0] + 3.2 * row, c[1] + 2.1 * row, c[2] + 1.1 * row] }
const outdoors = (d: V3, r: number): V3 => { const w = 0.5 + 0.5 * (-d[0] / Math.max(1e-3, Math.hypot(d[0], d[2]))), low = mix([0.155, 0.125, 0.21], [1.05, 0.44, 0.17], w ** 3), k = Math.min(1, Math.max(0, d[1] / 0.5 + r * 0.3)), sky = mix(low, [0.03, 0.045, 0.11], k), down = mix([0.03, 0.036, 0.075], [0.3, 0.17, 0.12], w * w); return d[1] > 0 ? sky : mix(sky, down, Math.min(1, -d[1] * 4 + (1 - r) * 0.2)) }

export const lighting = (cap: THREE.Texture): Lighting => ({ uCap: { value: cap }, uCapAt: { value: new THREE.Vector3() }, uHull: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e3, 0, 0, 0)) }, uAxis: { value: new THREE.Vector4(0, 0, -1e3, 1e3) }, uTurn: { value: new THREE.Vector3() }, uFrame: { value: new THREE.Matrix4() } })

const discIn = (l: Lighting, i: PackedRoom) => { if (i.disc) { l.uDisc = { value: new THREE.Vector4(...i.disc.at, i.disc.r) }; l.uDiscTone = { value: new THREE.Vector3(...i.disc.tone) } } }
/** Before a bell the deck runs on past the outline of the crossing, up to 3.4 m under the open sky: the dark door stands where the bell begins, or one would walk through it and look into the clouds. */
const waysInto = (bell: string): End[] => P.LAYOUT.doors.flatMap((d) => { const from = d.a === bell ? d.b : d.b === bell ? d.a : null, holds = (id: string, x: number, z: number) => !!ROOM.get(id)?.holds(x, z); return from ? ends([d], new Set([from]), () => false, holds).map((e) => atBell(e, holds)) : [] })
/** Every doorway between two rooms that a leaf closes while the room behind it is on its way, from both sides. */
let LEAVES: readonly Leaf[] | null = null
export function leavesOf(): Leaf[] {
  const holds = (id: string, x: number, z: number) => !!ROOM.get(id)?.holds(x, z), open = (id: string) => OPEN_AIR.includes(ROOM.get(id)?.zone ?? 'link') || id.startsWith('cross-')
  return P.LAYOUT.doors.flatMap((d) => [d.a, d.b].flatMap((from) => (ROOM.has(from) ? ends([d], new Set([from]), () => false, holds) : []))).filter((w) => !BELLS.includes(w.to) && dusky(w.from, w.to, open)).map((way) => ({ way, level: ROOM.get(way.from)?.floor(...way.at) ?? 0 }))
}
/** The rooms that some passage without a leaf leads into: the bridges, the bells, the Lip and all that lies in the open air. */
let UNLEAVED: ReadonlySet<string> | null = null
const unleaved = () => (UNLEAVED ??= new Set(P.LAYOUT.doors.flatMap((d) => [[d.a, d.b], [d.b, d.a]]).filter(([a, b]) => b !== GONG && !(LEAVES ??= leavesOf()).some((l) => l.way.from === a && l.way.to === b)).map(([, b]) => b)))
/** Whether the cover asks for all that one sees from the gong, whole. Whoever has pressed “Enter without waiting” goes in with what one needs on foot there. */
export const onGong = (zone: P.ZoneId) => zone === GONG && !get().eager
export function atBell(end: End, holds: (id: string, x: number, z: number) => boolean): End {
  if (!inAir(end.to)) return end; const [x, z] = end.at, [u, w] = end.out; for (let k = 0; k <= 4; k += 0.02) if (holds(end.to, x + u * k, z + w * k)) return { ...end, at: [x + u * k, z + w * k] }
  return end
}
const ROOM = new Map(P.LAYOUT.rooms.map((r) => { const out = outline(r.shape), y = r.y ?? 0; return [r.id, { id: r.id, zone: r.zone, out, holds: (x: number, z: number) => out.holds(x, z), floor: (x: number, z: number) => (typeof y === 'function' ? y(x, z) : y) }] }))
/** Behind each closed door of the Hold: its rooms as one sees them after the first steps on the bridge. */
const /** So near to the middle one looks through the gate at the gong: from the hall and the landings before it, metres. */ IN_GATE = 25, /** The bridge from the north crossing into the Hold, and the Hold's hull. */ BRIDGE = 'hold-bridge', OUTER = 'hold-out', PAST_DOOR = 3.1, OVER = new Map(holdGates(P.LAYOUT.doors).map((g) => { const x = g.at[0] + g.out[0] * PAST_DOOR, z = g.at[1] + g.out[1] * PAST_DOOR; return [g.to, new Set([...(look({ x, y: P.EYE, z })?.rooms ?? [])].filter((id) => ROOM.get(id)?.zone === g.zone))] as const }))
const NOTHING: readonly string[] = []
/** One step, metres. */
const STEP = 1.2
/** From here one goes over the bridges into the bells on foot. There every bell that is not here is shown in its light far form: no bridge ends in the clouds. */
const BELLS: readonly string[] = P.PLAN.bells.map((b) => b.id)
/** A cover over a jump waits for the bells in the picture. Where the bridges begin and end the others come right after it, before the near form of any other room. */
const /** So much higher than the gap under the rim the band stands that closes it from within, metres. */ RISE = 1.2, MOUTHS = mouthGates(P.LAYOUT.doors), WITHIN = new Map(BELLS.map((b) => { let out: ReadonlySet<string> | null = null; return [b, { own: new Set([b]) as ReadonlySet<string>, /** What one sees of the museum from its middle and from its two doors. */ get out() { return (out ??= new Set([P.PLAN.bells.find((q) => q.id === b)!.centre, ...MOUTHS.filter((g) => g.to.startsWith(`${b} `)).map((g) => g.at)].flatMap(([x, z]) => [...(look({ x, y: P.EYE, z })?.rooms ?? [])]))) } }] as const })), LIGHT_BELL = 16 * 1048576, TO_BELLS: readonly string[] = ['round', ...BELLS, 'treasury', 'drawers']
const INNER = [TUBE, ...P.LAYOUT.rooms.map((r) => r.id).filter((id) => id === 'round' || id.startsWith('mouth-'))]
/** The most that is held, all kinds together, MB; from the share SPARING on whatever is larger than anybody can see is given up, which nobody notices and nobody waits for. */
const HOLD: Record<Tier, number> = { low: 2900, medium: 2900, high: 3200 }, SPARING = 0.45, MB = 1048576, SUNK = 1.38, LEAVES_WAIT = 1.2, DRUM = 1, NOWHERE = new THREE.Vector3(), /** The floor over the pit has one lamp for its whole width, so it is held brighter than a door. */ FLOOR = 1.8, /** The ceiling of the shaft from below: 26 of 255 beside petals of 51 to 63 at the light of the floor. */ CEILING = 3.6, GONG = 'gong', VOICE = 'voice', STUCK = 4000, BELL = 12, PAST = 1 / 3

/** Megabytes of shapes of the next rooms that may wait in memory. */
const AHEAD: Record<Tier, number> = { low: 40, medium: 100, high: 200 }

/** So long, ms, no byte may come while something is waited for in the dark; and so long what was held back is let go then. */
const IDLE = 1500, FREED = 5000
/** Metres from the middle. */
const AT_GONG = 12
/** Where it is asked what the dark would wait for behind the leaves from a bridge: metres from the middle of the great Bell, from the leaves to the far edge of the hall, and to the side. */
const THROUGH: readonly (readonly [number, number])[] = [...[25, 24, 23, 22, 21, 20, 18, 16, 14, 12, 11.2].flatMap((r) => [0, 1.2, -1.2].map((x) => [r, x] as const)), /* before the stairs on both sides of the small room */ ...[24.2, 23.4].flatMap((r) => [2.8, -2.8].map((x) => [r, x] as const))]
/** So long the ceiling of the shaft waits for a moment when nobody looks at it, and so long it then takes to dissolve, ms. */
const SETTLES = { waits: 10000, fades: 1000 }
/** After so long before a closed gate, ms, it is said that its storey cannot be fetched just now. */
/** From so far off, in metres, a small bell grows out of its light form; nearer by, where one walks into it, it is simply there. */
const AFAR_BELL = 40
const STALLS = 30000, STALLS_ALL = 120000
export class House {
  readonly root = new THREE.Group()
  readonly suites: Suite[] = []
  readonly pictures: Pictures
  readonly flames: Flames
  readonly embers: Embers
  readonly tall: THREE.IUniform = { value: 720 }
  private index: Index = { rooms: {}, skins: {} }
  private own = new Map<string, Lighting>()
  private byZone = new Map<P.ZoneId, { s: Suite; p: Place }[]>()
  private bySpace = new Map<string, Place>()
  /** Whether the lamplit halls stand behind the doors of the core: for whoever is outside it, until every room to be seen through them is here. */
  private get halls() { return this.hallsAt(this.e.camera.position.z) }
  /** The same for the door on one side, south above 0. It does not wait for the small room on the other side of the great Bell: until that came too, whoever came in saw the plain riveted wall of `hall behind the door` across the open way, and it went only when he stood in the doorway. */
  private hallsAt(side: number) { const other = side > 0 ? 'mouth-north' : 'mouth-south'; return !this.inCore && !BEYOND.until.every((c) => c === other || this.suites.some((q) => q.state === 'here' && q.places.some((r) => r.covers.includes(c)))) && this.suites.some((s) => s.state === 'here' && s.places.some((p) => stands(p) && p.steps.some((m) => m.userData.beyond))) }
  private get inCore() { const c = this.e.camera.position; return Math.hypot(c.x, c.z) < BEYOND.from + 0.4 }
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  private cubes = { in: painted(indoors), out: painted(outdoors) }
  private storeys: { y: number; s: Suite; p: Place }[] = []
  private hour: Hour = 'gold'
  readonly turning: Hourly = ((h: House) => ({ get begun() { return h.pictures.list.some((p) => p.top < 90) }, turn(hour: Hour) { h.hour = hour; h.pictures.turn() }, get ready() { return h.pictures.turnable }, turned() { h.pictures.turned() } }))(this)
  private dead = false
  private leave = new AbortController()
  private readonly next: Ahead
  private calls = 0
  /** What is asked for every room is reckoned once a moment (moment.ts). */
  private said_?: Said
  private get said() { return (this.said_ ??= new Said()) }
  private count = 0
  constructor(private e: Engine) { this.root.name = 'house'; e.scene.add(this.root); this.next = new Ahead(AHEAD[e.tier] * MB, (u, signal, began, first) => bytes(u, { signal, low: !first, began, rank: () => (this.waitedFor(u) ? RANK.now : first ? RANK.soon : RANK.later) }), (u, signal) => bytes(u, { signal: signal ?? this.leave.signal, rank: () => (this.waitedFor(u) ? RANK.now : RANK.soon) })); this.pictures = new Pictures(e.gl, SHARP[e.tier]); this.flames = new Flames(e.u, this.tall); this.embers = new Embers(e.u) }

  async open() {
    beginAside(); try { [this.index] = await Promise.all([json<Index>('/rooms/index.json', { signal: this.leave.signal }), this.pictures.ready]) } catch (x) { { console.warn('[metal] no list of rooms', x); goOn('/rooms/index.json', x) } }
    this.index = { ...this.index, rooms: peopled(seen(this.index.rooms)) }; this.pictures.hourly = (base) => { for (const r of Object.values(this.index.rooms)) { const f = r.hours?.[this.hour]?.[base]; if (f) return f } return base }; this.awaited = awaitedIn(this.index.rooms); this.raw = unfinished(P.PLAN.bells.map((b) => b.id), this.index.rooms)
    const zoneOf = new Map<string, P.ZoneId>(P.LAYOUT.rooms.map((r) => [r.id, r.zone])); zoneOf.set('shaft', 'gong'); const hull = zoneOf.get('hold-bridge'); if (hull) zoneOf.set('hold-out', hull) /* the hull from outside: a piece of its own that is only looked at, no space to stand in */
    for (const [id, info] of Object.entries(this.index.rooms)) {
      const covers = info.covers?.length ? info.covers : id === GONG ? [GONG] : []; if (!covers.some((c) => zoneOf.has(c)) || !info.glb) continue
      for (const [slot, s] of Object.entries(info.stands ?? {})) P.raise(slot, s.top, s.at, s.turn, s.tilt, s)
      leaveBare(info.stands, covers)
      const suite = suiteOf(id, info)
      const add = (covers: string[], turn: THREE.Matrix4) => {
        const place = this.placeOf(suite, covers, new Set(covers.flatMap((c) => zoneOf.get(c) ?? [])), turn)
        for (const z of place.zones) this.byZone.set(z, [...(this.byZone.get(z) ?? []), { s: suite, p: place }]); for (const c of covers) { const was = this.bySpace.get(c); if (!was || (c !== TUBE && belongs(covers, was.covers))) this.bySpace.set(c, place) }
      }
      add(covers, new THREE.Matrix4())
      for (const t of info.turned ?? []) {
        const own: [number, number] = info.hull?.axis ?? [0, 0], round = Math.hypot(...t.centre) < 1e-3, was = round ? 0 : Math.atan2(own[0], -own[1]) / RAD, turn = new THREE.Matrix4().makeRotationY(-(t.az - was) * RAD)
        if (!round) turn.premultiply(new THREE.Matrix4().makeTranslation(t.centre[0], 0, t.centre[1])).multiply(new THREE.Matrix4().makeTranslation(-own[0], 0, -own[1]))
        add([t.covers].flat(), turn)
      }
      if (info.pit !== undefined) P.SIGHT.pit(covers, info.pit, info.sees); else if (info.sees?.length) P.SIGHT.also(covers, info.sees)
      this.furniture.push(...P.bedsOf(P.PART).filter((b) => covers.includes(b.room)).map(({ x, z, r, y0, y1 }) => ({ x, z, r, y0, y1 })))
      if (info.blocked?.length) for (const p of suite.places) for (const b of info.blocked) { const v = new THREE.Vector3(b.x, 0, b.z).applyMatrix4(p.turn); this.furniture.push({ x: v.x, z: v.z, r: b.r, y0: b.y0, y1: b.y1 }) }
      for (const p of info.planted?.length ? suite.places : []) for (const b of info.planted!) { const at = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyMatrix4(p.turn), v = at(b.x, b.z); this.furniture.push({ ...b, x: v.x, z: v.z, poly: b.poly!.map(([x, z]) => { const q = at(x, z); return [q.x, q.z] as const }) }) }
      this.suites.push(suite); if (info.rings) { const own = suiteOf(`${id}-rings`, ringsOf(info, info.rings)); own.of = suite; this.placeOf(own, [], suite.places[0].zones, new THREE.Matrix4()); this.suites.push(own) }
      if ((covers.includes(TUBE) || acrossAir(info, covers)) && info.far) { const own = suiteOf(`${id}-far`, covers.includes(TUBE) ? farOf(info) : awayOf(info)); own.far = suite; for (const p of [...suite.places]) this.placeOf(own, [], p.zones, p.turn); this.suites.push(own) }
      if (covers.includes('shaft') && info.captures?.[0]) this.storeys.push({ y: info.captures[0].at[1], s: suite, p: suite.places[0] })
    }
    this.storeys.sort((a, b) => a.y - b.y); this.barred.touched = (to) => tell({ k: 'shut', zone: ROOM.get(to)?.zone ?? P.zoneOfRoom(to) ?? 'round' }); this.barred.bars = this.ways(new Set(this.suites.flatMap((s) => s.places.flatMap((p) => p.covers)))); this.lacking = [...ROOM.keys(), TUBE].filter((id) => !this.built(id)); notBuilt(unbuilt(P.ZONES, [...ROOM.values()], (id) => this.built(id)), P.PLAN.bells.map((b) => b.id).filter((id) => !this.built(id)), this.suites.length && this.lacking.length ? (x, z, y) => (behindBar(this.barred.bars, x, y, z, (u, v, w) => this.floored(u, v, w)) ? false : builtAt(ROOM.values(), (id) => this.built(id), x, z, y)) : undefined)
  }
  private placeOf(suite: Suite, covers: string[], zones: Set<P.ZoneId>, turn: THREE.Matrix4) {
    const place: Place = { id: covers[0], covers, zones, turn, root: new THREE.Group(), light: this.lightOf(suite, turn), others: new Map(), shapes: [], cells: [], rings: [], motion: [], coals: [], shake: null, wake: null, air: new Air(), sparks: null, folk: null, flames: null, glass: null, steps: [], outer: [], hinges: [], tray: [], until: [], shutters: [], gates: [], cubes: [], rides: covers.includes(GONG), called: 0, open: false }
    place.root.name = `room ${covers[0] ?? suite.id}`; place.root.matrixAutoUpdate = false; place.root.matrix.copy(turn); place.root.updateMatrixWorld(true); this.root.add(place.root); suite.places.push(place); return place
  }
  /** The closed ways to rooms that are not built: they stop the feet. */
  readonly barred = new Barred()
  /** The closed doors before the bells that are still on their way. */
  readonly doors = new Held()
  /** The empty place of the great gong while it is still on its way. */
  readonly pit = new Pit(P.THE_GONG)
  /** A plain floor of bronze that closes the pit wherever something below it is not drawn: over the closed gate, and through it, one saw the open sky. */
  private floor_: THREE.Mesh | null = null
  /** The same over the Fire, as long as the Round is not drawn there. */
  private top_: THREE.Mesh | null = null
  /** And over the shaft, as long as a storey above is not drawn. */
  private lid_: THREE.Mesh | null = null
  /** Where it lies for whoever is on the ground floor, since when all storeys are here, and how much of it is still there: it rose a storey at a time before one's eyes. */
  private lidAt: number | null = null
  private lidDone = 0
  /** On the ground floor the ceiling of the shaft stays where it is until every storey over it is here, in one of its forms, or given up. Then it goes once: at the first moment when it is out of the picture, and before one who looks up all the time it dissolves within a second, after ten. Null: nothing holds it. */
  private lidHeld(above: number | null, sight: Seen | null, now: number): { y: number; k: number } | null {
    const c = this.e.camera, on = !!sight?.rooms.has(TUBE) && c.position.y > 0 && c.position.y < 6 && !this.e.film?.playing; if (!on) { this.lidAt = null; this.lidDone = 0; return null }
    const late = P.THE_GONG.stops.some((s) => s.y > 0.5 && !this.storeyHere(`shaft-${s.id}`) && !this.suites.some((q) => (q.id === `shaft-${s.id}` || q.far?.id === `shaft-${s.id}`) && q.gave)); if (late || this.lidAt === null) { this.lidDone = 0; if (above !== null) this.lidAt = Math.min(this.lidAt ?? Infinity, above); return this.lidAt === null ? null : { y: this.lidAt, k: 1 } }
    if (above === this.lidAt) return { y: above, k: 1 }; if (!this.lidDone) this.lidDone = now; if (this.way) this.lidDone = Math.min(this.lidDone, now - SETTLES.waits) /* the gong leaves: at once, and softly */
    const k = 1 - (now - this.lidDone - SETTLES.waits) / SETTLES.fades; if (k > 0 && (k < 1 || this.lidSeen(this.lidAt, sight!))) return { y: this.lidAt, k: Math.min(1, k) }; this.lidAt = above; this.lidDone = 0; return above === null ? null : { y: above, k: 1 }
  }
  private lidSeen(y: number, sight: Seen) {
    if (sight.high < y) return false /* the ceiling of the hall hides it */; const v = new THREE.Vector3(), c = this.e.camera
    for (let r = 0; r <= 6; r++) for (let a = 0; a < 48; a++) { v.set(Math.cos((a * Math.PI) / 24) * P.SHAFT.r * (r / 6), y, Math.sin((a * Math.PI) / 24) * P.SHAFT.r * (r / 6)).applyMatrix4(c.matrixWorldInverse); if (v.z >= 0) continue; v.applyMatrix4(c.projectionMatrix); if (Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1) return true } return false
  }
  private plate(s: Sheet, name: string) { const m = doorOf(s, new THREE.Matrix4(), bronze({ from: '', to: GONG, at: [0, 0], out: [0, 1], wide: 0 }, 0, this.e.u.uExpo as { value: number }, 0, FLOOR), name); this.root.add(m); return givesWay(m, '') }
  /** Whether a storey is here and only not drawn because it lies higher than one can look: nothing is missing there, and no ceiling has to hide it. */
  private overSight(id: string, sight: Seen | null) { return !!sight && this.suites.some((q) => q.state === 'here' && (q.id === id || q.far?.id === id) && !!q.box && !q.box.isEmpty() && q.box.min.y >= sight.high) }
  private closePit(sight: Seen | null) {
    const c = this.e.camera.position, gong = P.THE_GONG, drawn = (id: string) => this.suites.some((q) => q.state === 'here' && (q.id === id || q.far?.id === id) && q.places.some((p) => p.root.visible || p.hid)), down = (id: string) => (id === gong.stops[0].id ? drawn(id) || drawn(`shaft-${GROUND}`) : drawn(`shaft-${id}`))
    const lies = gong.y > TOP.y && this.suites.some((q) => q.id === GONG && q.state === 'here'), gap = gong.stops.some((s) => s.y > TOP.y && !(lies && s.y > gong.y + 0.5) && this.suites.some((q) => q.id === `shaft-${s.id}`) && !drawn(`shaft-${s.id}`) && !this.overSight(`shaft-${s.id}`, sight)) /* the storeys that no gong hides from below */
    const over = !!sight && topOf({ r: Math.hypot(c.x, c.z), y: c.y }, drawn('fire'), drawn('round') && !gap); if (over && !this.top_) { const m = (this.top_ = this.plate(lid(TOP.r, TOP.y, 96), 'closed ceiling over the Fire')); ((m.material as THREE.RawShaderMaterial).uniforms.uLamp.value as THREE.Vector3).y = TOP.y - 3 } if (this.top_) this.top_.visible = over
    const above = sight?.rooms.has(TUBE) ? ceilingOf(c.y - P.EYE, gong.stops, (id) => drawn(`shaft-${id}`), (id) => { const b = this.suites.find((q) => q.id === `shaft-${id}`)?.box; return b && !b.isEmpty() ? b.min.y : null }) : null, held = this.lidHeld(above, sight, performance.now()), up = held ? held.y : above, shut = up !== null && c.y < up - 0.3
    if (shut && !this.lid_) { this.lid_ = this.plate(lid(P.SHAFT.r, 0, 96), 'closed ceiling of the shaft'); (this.lid_.material as THREE.RawShaderMaterial).uniforms.uKeep.value = CEILING } if (this.lid_) { this.lid_.visible = shut; if (shut) { const m = this.lid_.material as THREE.RawShaderMaterial, k = held?.k ?? 1; m.transparent = k < 1; m.depthWrite = k >= 1; m.blending = k < 1 ? THREE.CustomBlending : THREE.NormalBlending; m.blendSrc = THREE.ConstantAlphaFactor; m.blendDst = THREE.OneMinusConstantAlphaFactor; m.blendAlpha = k; this.lid_.position.y = up; (m.uniforms.uLamp.value as THREE.Vector3).y = up - 3; this.lid_.updateMatrixWorld(true) } }
    const y = sight?.rooms.has(TUBE) ? floorOf({ r: Math.hypot(c.x, c.z), y: c.y - P.EYE }, gong.stops, { y: gong.y, here: this.suites.some((q) => q.id === GONG && q.state === 'here') }, down, P.SHAFT.r, drawn('round')) : null
    if (y === null) { if (this.floor_) this.floor_.visible = false; return }
    this.floor_ ??= this.plate(cover(P.SHAFT.r), 'closed floor over the pit')
    const m = this.floor_; m.visible = true; m.position.y = y - SUNKEN; ((m.material as THREE.RawShaderMaterial).uniforms.uLamp.value as THREE.Vector3).y = y + 3; m.updateMatrixWorld(true)
  }
  /** Whether the closed door in a doorway goes: the room behind it is here, or it will not come and its far form stands there. */
  /** Whether the open air is here, or belongs to no room of this museum. */
  /** How much of the open air with the great Bell is here, 0 to 1. */
  get airShare() { const s = this.suites.find((q) => q.id === 'outside'); return s ? this.partHere(s) : 1 }
  /** The light shapes of the open air and of its rings, and how the rings turn. */
  get afar() { const i = this.suites.find((q) => q.id === 'outside')?.info, far = i?.far, rings = i?.rings; return far && rings?.lists ? { shapes: [far, rings.lists.files[rings.lists.files.length - 1]], turns: rings.turns ?? {}, outlines: P.PLAN.bells.map((b) => this.suites.find((s) => s.id === b.id)?.info.hull?.profile ?? null) } : null }
  get ringsHere() { return !this.suites.some((s) => s.id === 'outside-rings' && s.state !== 'here') }
  get airHere() { return this.said.of('airHere', () => !this.suites.some((s) => s.id === 'outside' && s.state !== 'here')) }
  /** The Hold as one sees it from outside. The bridge ends at its door, and without it that door stands alone in the open sky. Its light far form is enough, and one that will not come is not waited for. */
  private isHull(s: Suite) { return s.places.some((p) => p.covers.includes(OUTER)) }
  private get hullHere() { return this.said.of('hullHere', () => { const l = this.suites.filter((s) => this.isHull(s.far ?? s)); return !l.length || l.some((s) => s.state === 'here') || l.every((s) => !!s.gave) }) }
  /** Whether the bridge to the Hold is in sight from the hall, the gong, a landing or a crossing: then its hull is, too. Who stands in the open valley or in the Hold itself has it in sight by the plan. */
  private bridgeIn(sight: Seen | null) { return !!sight && !this.outdoors && get().zone !== 'hold' && sight.rooms.has(BRIDGE) }
  /** The light form of the hull comes as soon as the hall one stands in is there, beside all else and before the far storeys, and stays while the bridge is in sight. */
  private hullNext(s: Suite) { return !!s.far && this.isHull(s.far) && s.far.state !== 'here' && this.bridgeIn(this.e.sight ?? null) && (this.atDoor(s) || !(this.hallAhead || this.stepsFirst || this.wayFirst)) }
  /** Which of the rooms the visitor steps on next this is, see `onward`. */
  private nextOn(s: Suite) { return this.covered || this.way || s.far || s.of || s.id === 'outside' || inShaft(s) ? null : this.onto(s) ?? onward(this.standing, s.places.flatMap((p) => p.covers)) }
  /** The room behind the door ahead, 0, and those behind it, 0.5; null for all others. The hall on the ground floor and the closed doors have their own order. */
  private onto(s: Suite): number | null { if (this.covered || this.way || s.far || s.of || s.id === 'outside' || inShaft(s) || get().phase !== 'walk') return null; const l = this.pathway; let n: number | null = null; for (const p of s.places) for (const c of p.covers) { const k = l.get(c); if (k !== undefined) n = Math.min(n ?? 9, k) } return n !== null && this.early(s) === null ? n : null }
  private get pathway() { const c = this.e.camera, now = performance.now(), on = this.standing; if (this.path_ && this.path_.on === on && now - this.path_.t < 200) return this.path_.l; const l = aheadOf(on, c.position, heading(this.going, c.getWorldDirection(new THREE.Vector3()))); this.path_ = { on, t: now, l }; return l }
  private path_: { on: readonly string[]; t: number; l: ReadonlyMap<string, number> } | null = null
  /** One goes towards a room that is not here: until it is, nothing begins that is merely in sight or near, no far bell and no far storey. Never longer than half a minute, for it may not come. */
  private get wayFirst() { return this.said.of('wayFirst', () => { const now = performance.now(); if (!this.suites.some((s) => s.state !== 'here' && !s.gave && this.onto(s) !== null)) { this.waySince = 0; return false } this.waySince ||= now; return now - this.waySince < 30000 }) }
  private waySince = 0
  /** The far hull is behind windows there: it waits for the stairs and halls one is about to step on, though never longer than half a minute, for one of them may not come. */
  private get stepsFirst() { return this.said.of('stepsFirst', () => { const now = performance.now(); if (!this.suites.some((s) => s.state !== 'here' && !s.gave && this.nextOn(s) !== null)) { this.stepsSince = 0; return false } this.stepsSince ||= now; return now - this.stepsSince < 30000 }) }
  private stepsSince = 0
  /** Nobody sees the bridge without the hull at its end. */
  private lone(s: Suite) { return !this.outdoors && get().zone !== 'hold' && (s.far ?? s).places.some((p) => p.covers.includes(BRIDGE)) && !this.hullHere }
  /** The closed leaf the visitor has just walked into. From there on, and not only from the border of the next room half a metre further, the view waits for what the leaf hides: between the two one stood behind the door in the bare air. */
  private past: { m: THREE.Object3D; leaf: Leaf } | null = null
  private trod: THREE.Vector3 | null = null
  private hides({ way }: Leaf, s: Suite) { return !s.far && !s.gave && s.state !== 'here' && (s.places.some((p) => p.covers.includes(way.to)) || (s.id === 'outside' && toTheAir(way.from, way.to))) || (toTheAir(way.from, way.to) && this.lacksBell(s)) || (overTheAir(way.from, way.to) && this.lacksAir(s)) }
  /** Whether a bridge of the Hold would lead over the bare sky for want of this: the open air with the core of the great bell, or the crossing at its end in both its forms. */
  private lacksAir(s: Suite) { return !s.far && !s.of && !s.gave && s.state !== 'here' && (s.id === 'outside' || (s.places.some((p) => p.covers.some((c) => c.startsWith('cross-'))) && !this.suites.some((q) => q.far === s && q.state === 'here'))) }
  /** Told by the engine: whether every work in sight from there stands in that zone. */
  allFrom?: (eye: { x: number; y: number; z: number }, zone: P.ZoneId) => boolean
  /** From where the works behind a closed leaf are looked for that somebody has come up to: the engine fetches them for that place. For the place before the leaf it brought those of the stairs, and the line lay idle. */
  private lacked: { eye: { x: number; y: number; z: number }; zone: P.ZoneId; t: number; /** Works behind the closed door from a bridge to the hall below: no leaf is before the eye that could ask for them. */ hall?: boolean } | null = null
  get wanted() { return this.lacked && performance.now() - this.lacked.t < 600 ? this.lacked : null }
  /** Whether a leaf stays closed for the works of the hall behind it: one saw that hall open, walked in, and then it went dark for them. For half a minute at most after somebody has come near from the gong, for three seconds at every other leaf, and for half a minute again where a bridge begins behind it: nobody shall walk on a floor that is not seen; an open leaf is never closed again for it. */
  private bareBehind(m: THREE.Object3D): boolean {
    const u = m.userData as { leaf?: Leaf; went?: boolean; near?: number; bare?: { t: number; is: boolean } }; if (!u.leaf || !this.allFrom || u.went || get().eager) return false; const { at, out, to } = u.leaf.way, zone = P.LAYOUT.rooms.find((r) => r.id === to)?.zone as P.ZoneId | undefined, now = performance.now(), c = this.e.camera.position
    if (!zone || zone === get().zone) return false; if (!u.near && Math.hypot(c.x - at[0], c.z - at[1]) < 8 && Math.abs(c.y - P.EYE - u.leaf.level) < 3) u.near = now; if (u.near && !this.covered /* nobody stands before it yet, and only silence ends a cover */ && now - u.near > (Math.hypot(...at) < AT_GONG || this.bridgeAt(to).length ? 30000 : LEAF_WAITS)) return false
    const eye = { x: at[0] + out[0], y: u.leaf.level + P.EYE, z: at[1] + out[1] }; if (!u.bare || now - u.bare.t > 250) u.bare = { t: now, is: !this.allFrom(eye, zone) || this.bridgeAt(to).length > 0 }; if (u.bare.is && u.near && (!this.wanted || this.past?.m === m || this.wanted.zone === zone)) this.lacked = { eye, zone, t: now }; return u.bare.is
  }
  /** The closed leaves one would stand before when the cover lifts, in the first look and a few steps away, that open as soon as what they hide is here. */
  private leavesAhead(): { m: THREE.Object3D; leaf: Leaf; shown: boolean }[] {
    const v = this.e.visitor; if (!v || get().eager) return []
    const { x, y, z } = v.pos, key = `${x} ${y} ${z} ${v.yaw}`, t = performance.now(), was = this.ahead_; if (was && was.key === key && t - was.t < 50) return was.l /* the cover asks for every room in every picture */
    const on = P.SIGHT.standing({ x, y: y + P.EYE, z }), beyond = this.onlyThat, out: { m: THREE.Object3D; leaf: Leaf; shown: boolean }[] = []
    for (const s of this.suites) if (s.state === 'here' && !s.far) for (const p of s.places) if (p.covers.some((c) => on.includes(c))) for (const m of p.steps) {
      const leaf = m.userData.leaf as Leaf | undefined; if (leaf && !(this.e.unseen && beyond.has(leaf.way.from)) && !(this.e.unseen && this.bridgeAt(leaf.way.to).length) /* a bridge begins behind it, and it opens only when the whole open air is here: the cover over the Market's south hall lay for a hundred seconds. It lifts before the shut door, a finished picture, and the door opens in the light */ && facesLeaf(leaf.way, leaf.level, v.pos, v.yaw) && this.suites.some((q) => !q.far && !q.gave && (q.places.some((r) => r.covers.includes(leaf.way.to)) || (q.id === 'outside' && (toTheAir(leaf.way.from, leaf.way.to) || overTheAir(leaf.way.from, leaf.way.to)))))) out.push({ m, leaf, shown: p.root.visible })
    }
    this.ahead_ = { key, t, l: out }; return out
  }
  private ahead_: { key: string; t: number; l: { m: THREE.Object3D; leaf: Leaf; shown: boolean }[] } | null = null
  /** Whether one would be set down before a door that is still shut. The cover stays until it stands open: one asked for the place, and saw boards for five seconds. */
  get shutAhead() { return this.leavesAhead().some(({ m, shown }) => !this.leafOpen(m) || (shown && ((m as THREE.Mesh).material as THREE.RawShaderMaterial).uniforms.uDusk.value > 0)) }
  /** Whether the closed leaf one has walked into waits for the works behind it. */
  get halts() { const m = this.past?.m; return !!m && this.roomBehind(m) && !this.leafOpen(m) }
  /** Told by the engine: the dark waits for works, so they have the line for themselves. */
  workless = false
  private leafOpen(m: THREE.Object3D) { if (m.userData.mouth) return this.mouth !== m.userData.mouth; if (!this.roomBehind(m)) { m.userData.went = false; m.userData.near = 0; return false } if (this.bareBehind(m)) return false; m.userData.went = true; return true }
  /** How dark the plate before the closed gate of a storey still is, 0 where there is none. */
  private plateBefore(storey: string) { let k = 0; const to = storey.replace(/-far$/, ''); for (const s of this.suites) for (const p of s.places) for (const m of p.steps) if (m.visible && m.userData.dusk === to && m.name.startsWith('closed gate to')) k = Math.max(k, (m.material as THREE.RawShaderMaterial).uniforms.uDusk.value as number); return k }
  /** Between the small room and the hall below nothing dissolves before whoever comes from the bridge: the leaves opened when all behind them was here, and behind them stood a riveted wall. */
  private fromBridge(m: THREE.Object3D) { const way = (m.userData.leaf as Leaf | undefined)?.way; if (!way || !this.outside) return false; const id = way.from === 'round' ? way.to : way.to === 'round' ? way.from : ''; return PORCH.test(id) && !this.doors.shut(id) && !this.doors.waited(id) && this.roomBehind(m) /* where the hall was given up later the plate closes the open leaves again */ }
  private roomBehind(m: THREE.Object3D) { return this.opens(m.userData.dusk as string) && !(m.userData.over && this.suites.some((s) => this.lacksAir(s))) && (!m.userData.air || (this.airHere && !this.suites.some((s) => this.lacksBell(s))) || this.doors.waited(m.userData.dusk as string)) }
  /** Whether a small bell stands in neither of its forms and may still come. Through the open door to a bridge one would see the sky in its place. */
  private lacksBell(s: Suite) { return this.farBell(s) && s.state !== 'here' && s.far!.state !== 'here' && !s.gave }
  /** Whether any of them does. The two doors to the bridges stay shut for it, feet and leaf alike: at the north door the feet were free as soon as the bridge was here, one walked into the shut leaf and stood in the black for 25 s until the last bell had come. */
  private get bellsLate() { return this.said.of('bellsLate', () => this.suites.some((s) => this.lacksBell(s))) }
  /** The leaves from the small rooms by the stairs, and before the hall, to this room. */
  private leavesTo(id: string): THREE.Object3D[] { return this.suites.flatMap((s) => (s.state !== 'here' || s.far ? [] : s.places.flatMap((p) => (p.steps ?? []).filter((m) => m.userData.dusk === id && SMALL_ROOM.test((m.userData.leaf as Leaf | undefined)?.way.from ?? ''))))) }
  /** Whether the leaf somebody has come up to stays shut for the works behind it: the feet stop for as long as it does. A leaf nobody is near asks nothing here. */
  private bareWay(id: string) { const c = this.e.camera.position; return this.leavesTo(id).some((m) => { const { way, level } = m.userData.leaf as Leaf; return Math.hypot(c.x - way.at[0], c.z - way.at[1]) < 8 && Math.abs(c.y - P.EYE - level) < 3 && this.roomBehind(m) && this.bareBehind(m) }) }
  /** The same for the north door once all that it hides is here. Its leaf begins its time anew as long as the door is shut, so that time is kept here: the two do not wait one after the other. */
  private bareNorth() { return this.leavesTo(NORTH).some((m) => { m.userData.near = this.northNear; const is = this.bareBehind(m); this.northNear = (m.userData.near as number | undefined) ?? 0; return is }) }
  private northNear = 0
  /** Whether the way from a small room before the hall is closed by its leaf. While that room is not here itself nobody has looked through it yet: it comes with its leaves closed, unless all that they hide is here. */
  private leafShut(from: string, to: string) {
    if (!MOUTH_ROOM.test(from) && from !== 'round') return false; const s = this.suites.find((q) => !q.far && !q.of && q.places.some((p) => p.covers.includes(from))); if (!s) return false
    if (s.state !== 'here') return !this.opens(to) || (toTheAir(from, to) && (!this.airHere || this.suites.some((q) => this.lacksBell(q))))
    return s.places.some((p) => p.steps?.some((m) => { const leaf = m.userData.leaf as Leaf | undefined; return leaf?.way.from === from && leaf.way.to === to && ((m.material as THREE.RawShaderMaterial).uniforms.uDusk.value as number) >= 1 && (behindLeaf(leaf.way, leaf.level, this.e.camera.position) ?? -1) <= 0 /* who is past it already has the open air before him */ }))
  }
  /** The small bell somebody was set down in by a link or a jump while something was lacking of what one sees under its rim. Its mouth is closed from within then, by the doors that close it from outside: the cover waits for this bell alone, and the others come behind the closed doors. At Copper, by a shared link, 49 of 82 s of dark were spent on them. They open when all of it stands in one of its forms, or will not come, and are never closed on foot. */
  private mouth: string | null = null
  private closesMouth() { const z = get().zone as string, on = !this.way && !this.e.film?.playing && !this.e.flight && BELLS.includes(z) && this.suites.some((s) => s.state !== 'here' && this.looksOut(s, z)); if (!on) this.mouth = null; else if (this.covered) this.mouth = this.beforeDoors(z) ? z : null }
  /** Whether the eye is on the inner side of both doors of a small bell. A link may lead to the very sill: there nothing would close the view, and the cover waits for all that one sees from it. */
  private beforeDoors(bell: string) { const { x, z } = this.e.camera.position; return !MOUTHS.some((g) => g.to.startsWith(`${bell} `) && Math.abs((z - g.at[1]) * g.out[0] - (x - g.at[0]) * g.out[1]) < g.wide / 2 + 1 && (x - g.at[0]) * g.out[0] + (z - g.at[1]) * g.out[1] > 0) }
  /** Whether this is what the closed mouth of a bell waits for: the great Bell with its rings, and the light form of each thing that stands across the open air; where that will not come, or where there is none, the thing itself. */
  private looksOut(s: Suite, bell: string) {
    if (s.gave) return false; if (!s.far && (s.id === WALL || s.of?.id === WALL || s.places.some((p) => p.covers.some((c) => c.startsWith('cross-'))))) return true /* the ways themselves with them: on them stand the closed leaves of the other bells and of the hall below, and these came half a minute after the doors were open, before one's eyes */; const own = s.far ?? s; if (own.places.length && own.places.every((p) => p.covers.length > 0 && p.covers.every((c) => behindTheCore(bell, c)))) return false /* the great Bell stands before it: it comes behind the open doors, and nobody sees it come */; if (s.far && own.state === 'here') return false; const light = s.far ? s : this.suites.find((q) => q.far === s); if (!light) return s.places.some((p) => p.covers.some((c) => c.startsWith('hold-') && WITHIN.get(bell)?.out.has(c))) /* a hall of the Hold with its great window: at Thread a patch of sky stood where it came later */; if (!s.far && !light.gave) return false
    return own.places.some((p) => p.covers.some((c) => c !== bell && (BELLS.includes(c) || c.startsWith('cross-') || c === OUTER || SHELL.test(c))))
  }
  /** From the small rooms before the hall, and from the hall itself, one sees only what no closed leaf hides: the rooms of the table of sight that one comes to without passing one. Null everywhere else, and where no leaf is closed. The cover, the dark on foot and the works ask this same question. */
  private openFrom(sight: Seen | null): ReadonlySet<string> | null {
    if (this.mouth && !this.way && get().zone === this.mouth) return WITHIN.get(this.mouth)?.own ?? null
    const below = get().zone === 'round', room = sight && !this.way ? this.standing.find((id) => (below ? id === 'round' : MOUTH_ROOM.test(id))) : undefined; if (!room || (!below && !STAIRS.includes(get().zone))) return null; const ways = below ? HALL_WAYS : MOUTH_WAYS
    const shut = ways.map(([a, b]) => this.leafShut(a, b)), key = `${room} ${shut}`; if (!shut.some((k, i) => k && (below || ways[i][0] === room))) return null; const was = this.open_; if (was && was.sight === sight && was.key === key) return was.rooms
    const rooms = new Set([room]); for (const at of rooms) if (!HALL.test(at)) /* nobody looks from down here through a hall high up the shaft and its bridge into the open air: that way led round every closed door, and the picture went dark a second time as soon as the Round was here */ for (const { a, b } of P.LAYOUT.doors) { const to = a === at ? b : b === at ? a : null; if (!to || rooms.has(to) || to.startsWith('span-') || !(sight!.rooms.has(to) || to === GONG)) continue; if (!ways.some(([m, n], i) => shut[i] && ((m === at && n === to) || (m === to && n === at)))) rooms.add(to) }
    if (rooms.has(GONG)) rooms.add(TUBE); /* in the open air no wall and no leaf hides anything */ const seen = [...rooms].some((id) => id.startsWith('cross-')) ? null : rooms; this.open_ = { sight: sight!, key, rooms: seen }; return seen
  }
  private open_: { sight: Seen; key: string; rooms: ReadonlySet<string> | null } | null = null
  private behindShut(s: Suite, sight: Seen | null) { if (this.inside_) return false; if (this.mouth && this.lacksWays(s, get().zone)) return false /* by the door of a bell the ways reach in under the feet, before its closed mouth */; if ((s.of ?? s.far ?? s).places.every((p) => p.covers.length > 0 && p.covers.every((c) => BEHIND_PORCH.test(c))) && this.onBridge && !this.covered && this.porchShut) return true /* on a bridge the hall was waited for in the dark, though its door is closed and hides it */; const rooms = this.openFrom(sight); return !!rooms && !(s.of ?? s.far ?? s).places.some((p) => p.covers.some((c) => rooms.has(c))) }
  /** Told in every picture where the eye is, or null for all that does not walk. Only who comes from the near side walks into a leaf. */
  passes(eye: THREE.Vector3 | null) {
    const was = this.past, from = this.trod; this.past = null; this.trod = eye ? (from ?? new THREE.Vector3()) : null; if (!eye) return
    if (from) for (const s of this.suites) if (s.state === 'here') for (const p of s.places) for (const m of p.steps) {
      const leaf = m.userData.leaf as Leaf | undefined; if (!leaf || this.past) continue; const k = behindLeaf(leaf.way, leaf.level, eye); if (k === null || k <= 0) continue
      if (was?.m !== m) { const b = behindLeaf(leaf.way, leaf.level, from); if (b === null || b > 0) continue } if (!this.leafOpen(m) && (this.roomBehind(m) || this.suites.some((q) => this.hides(leaf, q)))) this.past = { m, leaf }
    }
    this.trod!.copy(eye)
  }
  private opens(id: string): boolean { return this.said.of(`opens ${id}`, () => this.opensTo(id)) }
  private opensTo(id: string) { if (HALL.test(id)) return this.hallHere(id); if (STOREY.test(id)) return this.storeyHere(id) && !(this.doors.shut(id) && this.lacksMore(id)); if (this.doors.shut(id) && !this.doors.waited(id)) return false; const of = this.said.of(`ofAll ${id}`, () => this.suites.filter((s) => (s.far ?? s).places.some((p) => p.covers.includes(id)))); return of.some((s) => s.state === 'here' && (!s.far || (this.farBell(s) && (this.doors.waited(id) || !!s.far.gave)))) }
  /** The rooms of a hall round the shaft. Its leaves towards the gong stand nearer to the middle than `AT_GONG`, those towards the stairs farther out. */
  private hallOf(id: string) { return this.said.of(`hallOf ${id}`, () => this.suites.filter((s) => !s.far && !s.of && s.places.some((p) => p.covers.includes(id)))) }
  /** Whether a hall stands there, and nothing of it is still on its way. One that will not come at all is not here: no gate opens onto the dark. */
  private hallHere(id: string) { const l = this.hallOf(id); return l.some((s) => s.state === 'here') && !l.some((s) => s.state !== 'here' && !s.gave) }
  /** Whether nobody may go from the gong into this hall yet: it is not here, or its leaves stay closed for its works, for as long as they do. What is in no packing has its own closed end. */
  private hallShut(id: string) { return this.hallOf(id).length > 0 && (!this.hallHere(id) || this.suites.some((s) => s.state === 'here' && s.places.some((p) => p.steps?.some((m) => m.userData.dusk === id && !!m.userData.leaf && Math.hypot(...(m.userData.leaf as Leaf).way.at) < AT_GONG && this.bareBehind(m))))) }
  /** The closed gate somebody stands at: from the hall the storey behind it, from the gong the hall. */
  private gateAt() { const eye = this.e.camera.position, id = this.doors.storey(eye); if (id) return id; const hall = P.THE_GONG.still ? this.doors.hall(eye) : null; return hall ?? this.doors.waitsAt(eye, this.e.camera.getWorldDirection(new THREE.Vector3())) }
  /** Whether the door from a small room by the stairs stays closed: the room behind it is not here, or one would see the open sky through it. It opens with its leaves, never before them. */
  private landingShut(id: string) { if (OUTWARD.test(id)) return !!this.mouth && id === `${this.mouth} out`; return this.hallOf(id).length > 0 && (!this.hallHere(id) || (id.startsWith('cross-') && (!this.airHere || this.bellsLate)) || this.bareWay(id)) }
  /** What the words before a closed gate speak of: all but the storeys of the shaft. */
  private waitedHall(id: string) { if (OPEN_SILL.test(id)) return this.beyond(id).map((s) => this.suites.find((q) => q.far === s) ?? s); if (PORCH.test(id)) { const l = this.behindPorch(id); return [...new Set([...this.suites.filter((s) => this.behindDoor(s, id)), ...l])] } if (!HALL.test(id) && id !== 'round' && id !== SOUTH) return this.suites.filter((s) => this.behindDoor(s, id)) /* a bell, the north door, a door of the Hold */; return [...this.hallOf(id), ...(id.startsWith('cross-') ? this.suites.filter((s) => s.id === WALL || (this.farBell(s) && this.behindDoor(s, id))) : [])] }
  /** Whose name stands over the words before that gate. */
  get gateTo(): P.ZoneId { const id = this.gateAt(); if (id && (OUTWARD.test(id) || PORCH.test(id))) return 'round'; return (id && !STOREY.test(id) && P.LAYOUT.rooms.find((r) => r.id === id)?.zone as P.ZoneId | undefined) || GONG }
  /** Whether a storey of the shaft stands there, itself or in its light form. One that is in no packing hides nothing. */
  private storeyHere(id: string) { return this.said.of(`storeyHere ${id}`, () => { const s = this.suites.find((q) => q.id === id); return !s || s.state === 'here' || this.suites.some((q) => q.far === s && q.state === 'here') }) }
  /** The storeys above one, the next first, as far as there are any: through the arch of a gate one sees two of them at once, and from the rail three. */
  private aboveIt(id: string) { const l = [...P.THE_GONG.stops].sort((a, b) => a.y - b.y).map((s) => `shaft-${s.id}`), at = l.indexOf(id); return at < 0 ? [] : l.slice(at + 1).filter((k) => this.suites.some((s) => s.id === k)) }
  /** Whether the storey over the one behind a gate is still on its way: it keeps a closed gate closed, and closes no open one. One that will not come holds nobody, for a ceiling stands there. */
  private lacksAbove(id: string) { const [k] = this.aboveIt(id); return k !== undefined && !this.storeyHere(k) && !this.suites.some((s) => (s.id === k || s.far?.id === k) && s.gave) }
  /** Whether the gong lies at this storey and is still on its way: a closed gate would open onto its pit. Like the storey above it keeps a closed gate closed and closes no open one. */
  private lacksGong(id: string) { const stop = P.THE_GONG.stops.find((s) => `shaft-${s.id}` === id); return !!stop && Math.abs(P.THE_GONG.y - stop.y) < 1.5 && this.suites.some((s) => s.id === GONG && s.state !== 'here' && !s.gave) }
  private lacksMore(id: string) { return this.lacksAbove(id) || this.lacksGong(id) || this.beyond(id).length > 0 }
  /** The storeys for want of which the picture would stop one step behind this gate, on the sill or farther out on the gong: there one sees more of them than through the arch, above and below. The gate opened without them, and a second and a half later it was dark. One whose light form will not come holds nobody. */
  private beyond(id: string): Suite[] { return this.said.of(`beyond ${id}`, () => { const open = OPEN_SILL.test(id), l = this.suites.filter((s) => (inShaft(s) ? !s.far && !this.storeyHere(s.id) && this.suites.some((q) => q.far === s && !q.gave) : !s.far && s.state !== 'here' && (s.id === GONG || (open && wallless(s.info, this.e.camera.position.y)))) && !s.gave); if (!l.length) return l; const sights = this.fromSill(id); return l.filter((s) => sights.some((q) => this.needed(s, GONG, q))) }) }
  /** What is seen from the sills and from the gong at a storey: it changes only while the gong moves. */
  private fromSill(id: string): Seen[] {
    const all = (this.sills_ ??= new Map()), was = all.get(id), y = P.THE_GONG.y; if (was && Math.abs(was.y - y) < 0.25) return was.l
    const stop = P.THE_GONG.stops.find((s) => `shaft-${s.id}` === id || `sill ${s.id}` === id), l = !stop ? [] : BEHIND_GATE.filter((z) => P.zoneIn(0, stop.y + 1, z) === GONG).map((z) => look({ x: 0, y: stop.y + P.EYE, z })).filter((q) => q !== null); all.set(id, { y, l }); return l
  }
  /** The open hall one stands in, the Round or the Fire, while the gong lies there: from it one step leads onto the gong, and nothing closes. */
  private get openSill(): string | null { const zone = get().zone, id = zone === 'round' && this.standing.includes('round') ? GROUND : zone === 'fire' && this.standing.some((k) => k.startsWith('fire-hall-')) ? 'fire' : null; return id && this.gongAt(id) ? `sill ${id}` : null }
  private gongAt(id: string) { const stop = P.THE_GONG.stops.find((s) => s.id === id); return !!stop && Math.abs(P.THE_GONG.y - stop.y) < 1.5 }
  private sills_?: Map<string, { y: number; l: Seen[] }>
  /** What the closed gate of the storey one stands on hides: the shaft and the gong. Whoever is set down in a hall round the shaft finds its gate closed, as on foot, until these are here: the cover waited for them 11 to 24 s after the hall itself had come. */
  private behindGate(s: Suite) { if (s.id !== GONG && !inShaft(s.far ?? s)) return false; const id = this.gateOf; return !!id && this.suites.some((q) => q.id === id) && !this.opens(id) }
  /** Whether an eye in the Fire cannot see this storey yet: the ceiling over the Fire is closed until all are drawn that no gong hides, so nobody waits for what begins above it, wherever the gong lies. By a jump to the Ironworks it lies down here, and the dark waited 47 s for all nine storeys, behind that closed ceiling. While somebody rides it is not asked. */
  private overGong(s: Suite, eye: { x: number; y: number; z: number } = this.e.camera.position) { const stop = P.THE_GONG.stops.find((q) => `shaft-${q.id}` === (s.far ?? s).id); return !!stop && !this.way && stop.id !== GROUND && stop.y > TOP.y && topOf({ r: Math.hypot(eye.x, eye.z), y: eye.y }, true, false) }
  /** The storey behind the gates of the hall one stands in, or nothing: the Fire and the Round have none. */
  private get gateOf() { for (const id of this.standing) { const to = GATED.get(id); if (to) return to } return null }
  /** The closed gate somebody comes up to: how much of the storey behind it is here, 0 to 1; null where none is closed. */
  get gateWaits(): number | null { return this.said.of('gateWaits', () => { if (this.e.hidden || this.way) return null; const id = this.gateAt(); if (id && !STOREY.test(id)) return this.hereOf(this.waitedHall(id)); if (!id || !this.suites.some((q) => q.id === id)) return null; const l = [...new Set([id, ...this.aboveIt(id).slice(0, 1), ...this.beyond(id).map((s) => s.id)]), ...(this.lacksGong(id) ? [GONG] : [])].map((k) => Math.max(...this.suites.filter((q) => q.id === k || q.far?.id === k).map((q) => this.partHere(q)))); return l.reduce((a, b) => a + b, 0) / l.length }) }
  /** What is not here of the rooms round this eye, given up or not: the cover over a jump never lifts on that. Before the shaft stand closed gates, and for the gong there is a plain one. Only a hall without a wall towards the shaft, the Fire and the Round, needs the storeys in sight as well, each in one of its forms: a quarter of the picture was black there. And whoever stands on the gong needs the storey round him, and the hall where it has no wall: the storeys over and under it have a plain ceiling and floor. */
  missing(eye: { x: number; y: number; z: number }) {
    const l = this.suites.filter((s) => s.state !== 'here' && !s.of && s.id !== GONG && !this.overGong(s, eye)), dark = this.shuts(eye, l); return [...dark, ...this.lacks(eye, l).filter((s) => !dark.includes(s))]
  }
  /** For want of which rooms the dark would close round a visitor at this place, wherever he looks. */
  private shuts(eye: { x: number; y: number; z: number }, l: Suite[]) { if (!l.length || Math.hypot(eye.x, eye.z) < P.SHAFT.r) return []; const z = P.zoneIn(eye.x, eye.y - P.EYE + 1, eye.z), sight = look(eye); this.allRound = true; try { return l.filter((s) => this.needed(s, z, sight)) } finally { this.allRound = false } }
  private allRound = false
  private lacks(eye: { x: number; y: number; z: number }, l: Suite[]) {
    if (!l.length) return l
    const on = P.SIGHT.standing(eye), round = (s: Suite) => !s.far && !inShaft(s) && s.places.some((p) => p.covers.some((c) => on.includes(c))), z = P.zoneIn(eye.x, eye.y - P.EYE + 1, eye.z), at = (s: Suite) => s.places.some((p) => p.zones.has(z)), own = this.suites.some((s) => round(s) && at(s)), open = (s: Suite) => s.id === WALL && !this.storeyHere(WALL) && !this.behindShut(s, look(eye)) && this.overhead(s, z, look(eye)) /* without the wall of the great Bell one looks from a small one into the open sky, and it has no light form */, halls = l.filter((s) => (round(s) && (!own || at(s))) || open(s)) /* the hall one stands in, and not a neighbour whose floor only reaches in at the door: the ways between the small bells come last of all */, bare = (s: Suite) => { const own = s.far ?? s; return inShaft(own) && !this.storeyHere(own.id) && (!!s.far || !this.suites.some((q) => q.far === s)) }
    if (Math.hypot(eye.x, eye.z) < P.SHAFT.r) return l.filter((s) => round(s) || (bare(s) && (s.far ?? s).box.min.y < eye.y && (s.far ?? s).box.max.y > eye.y) || (!s.far && !inShaft(s) && wallless(s.info, eye.y)))
    if (!l.some((s) => inShaft(s.far ?? s)) || !this.suites.some((s) => round(s) && wallless(s.info, eye.y))) return halls
    const sight = look(eye); return [...halls, ...l.filter((s) => bare(s) && this.seen(s.far ?? s, (s.far ?? s).places[0], [], sight))]
  }
  /** Whose name stands over the words. Under the cover: the room one is set down in, to its end, though it waits for the bells seen from there too; in Copper the card said "The Bidri Bell". In the dark on foot: the room one stands in while that is missing, else the first room that is waited for. The small rooms by the stairs count to one zone, and the card named that one while the hall was on its way. */
  awaitedZone(at: P.ZoneId, sight: Seen | null): P.ZoneId | null {
    if (this.covered) { const l = this.standing, s = this.suites.find((q) => !q.far && !q.of && q.places.some((p) => p.zones.has(at) && p.covers.some((c) => l.includes(c)))), first = s?.places[0].covers[0]; return first?.startsWith('mouth-up-') ? (P.LAYOUT.rooms.find((r) => r.id === first)?.zone as P.ZoneId | undefined) ?? null : at /* the two small rooms before the hall count to one zone, and only their stairs tell them apart */ }
    if (at === GONG) { const hall = this.suites.find((s) => s.state !== 'here' && !s.far && !s.of && !inShaft(s) && wallless(s.info, this.e.camera.position.y)); return (hall && (P.LAYOUT.rooms.find((r) => r.id === hall.places[0].covers[0])?.zone as P.ZoneId | undefined)) ?? GONG } /* on the gong it is the shaft that is missing, or the hall that is open to it here: the words named the first far bell in the list, Copper */
    const away = this.suites.filter((s) => s.state !== 'here' && !s.of && !inShaft(s.far ?? s) && !this.suites.some((q) => (q.far === s || s.far === q) && q.state === 'here')), on = this.standing, asked = away.filter((s) => this.needed(s, at, sight, false, this.covered)), l = asked.length ? asked : away.filter((s) => (s.far ?? s).places.some((p) => p.covers.some((c) => on.includes(c)))) /* on a sill nothing may be asked of the hall, and it is the one that is missing */, own = l.find((s) => (s.far ?? s).places.some((p) => p.covers.some((c) => on.includes(c)))) ?? l.find((s) => (s.far ?? s).places.some((p) => p.zones.has(at))) ?? l[0]
    /* a bridge is named by its own name: what is missing of it lies with the open air, and nothing is missing of the room before it */ const leaf = this.past?.leaf.way.to, over = !own || own.id === WALL ? (leaf && this.bridgeAt(leaf).length ? BRIDGES.get(leaf) : own && on.map((id) => (ON_IT.test(id) ? id : BRIDGES.get(id))).find(Boolean)) : undefined
    const room = over ?? (own && (own.far ?? own).places.flatMap((p) => p.covers).sort((a, b) => Number(on.includes(b)) - Number(on.includes(a)))[0]); return (P.LAYOUT.rooms.find((r) => r.id === room)?.zone as P.ZoneId | undefined) ?? null
  }
  /** How much of these is here, 0 to 1. */
  hereOf(l: readonly Suite[]) { return l.length ? l.reduce((n, s) => n + this.partHere(s), 0) / l.length : 1 }
  private askedAgain = -1e9
  /** What the dark round a visitor on foot will not end without, once its time is over; see `hollow`. */
  bareOf?: readonly Suite[]
  /** Under the cover: what was given up is asked for again, once a minute and whenever the visitor wants it, and is then waited for like any other room. */
  askAgain(l: readonly Suite[], now: number) { this.askedAgain = now; renew(); for (const s of l) if (s.state === 'away') { s.gave = false; void this.bring(s) } }
  keepsAsking(l: readonly Suite[], now: number) { if (now - this.askedAgain > 60000 && l.some((s) => s.state === 'away' && (s.gave || s.lost === Infinity))) this.askAgain(l, now) }
  /** What keeps this gate closed: the light form first, then the storey itself, and the one above only where it is that which is missing. */
  private keepsShut(id: string) { if (!STOREY.test(id)) return this.waitedHall(id).filter((s) => s.state !== 'here'); return [id, ...(this.lacksAbove(id) ? this.aboveIt(id).slice(0, 1) : [])].concat(this.beyond(id).map((s) => s.id)).filter((k, i, l) => !this.storeyHere(k) && l.indexOf(k) === i).concat(this.lacksGong(id) && !this.beyond(id).some((s) => s.id === GONG) ? [GONG] : []).flatMap((k) => this.suites.filter((s) => s.id === k || s.far?.id === k)).sort((a, b) => Number(!!b.far) - Number(!!a.far)) }
  /** Whether something of what is waited for was really refused: a try for it has failed since it was last here. What is only slow is on its way, and the words say so. */
  get refused() { const l = this.e.hidden ? this.missing(this.e.camera.position) : this.bareOf?.length ? this.bareOf : this.stall ? this.keepsShut(this.stall.id) : []; return l.some((s) => s.state !== 'here' && (!!s.gave || s.lost > 0)) }
  private stall: { id: string; since: number; seen: number; share: number; moved: number; asked: number; said: boolean } | null = null
  /** Whether somebody has stood before this closed gate for half a minute and nothing of its storey has come for as long, or for two minutes in all, or it was given up. What comes for other rooms does not count. Once said it stays said until the gate opens or the visitor has walked away: the words went again before one could read them. `share`: how much of it is here, null where no gate is closed. What the store does not have is asked for again here once a minute; elsewhere it never is. */
  gateStalls(now: number, share: number | null): boolean {
    const id = share === null ? null : this.gateAt(); if (share === null || !id) { if (this.stall && now - this.stall.seen > 3000) this.stall = null; return false }
    const g = this.stall?.id === id ? this.stall : (this.stall = { id, since: now, seen: now, share, moved: now, asked: now, said: false }), l = this.keepsShut(id), away = l.length > 0 && l.every((s) => s.state === 'away'); g.seen = now; if (share > g.share) { g.share = share; g.moved = now }
    g.moved = Math.max(g.moved, ...l.map((s) => lastByte((s.far ?? s).id))); if (away && l.some((s) => s.lost === Infinity) && now - g.asked > 60000) this.tryGate(now)
    return (g.said ||= now - g.since > STALLS && (now - g.moved > STALLS || now - g.since > STALLS_ALL || (away && l.some((s) => !!s.gave))))
  }
  /** Asks at once for what keeps the gate closed, past every pause; for nothing twice while it is on its way. */
  tryGate(now = performance.now()) { if (this.e.hidden) return this.askAgain(this.missing(this.e.camera.position), now); if (this.bareOf?.length) return this.askAgain(this.bareOf, now); const g = this.stall; if (!g) return; g.asked = g.moved = now; for (const s of this.keepsShut(g.id)) if (s.state === 'away') void this.bring(s) }
  /** The light form of the storey behind the gate one is about to come to: that of the hall one is in, and on the stairs those next to one. It fills the picture as soon as the gate is in sight, and stood behind far bells and storeys far below. One that was given up is asked for again here after its pause, for the gate stays closed until then. On the ground floor the hall has its own order, `early`. */
  private gateNext(s: Suite) {
    if (!s.far || !inShaft(s.far) || s.far.state === 'here' || s.far.box.isEmpty() || this.way || this.e.hidden || get().zone === GONG) return false
    const eye = this.e.camera.position, floor = eye.y - P.EYE, open = this.openSill; if (open) return this.beyond(open).includes(s.far); if (floor < 3 || Math.hypot(eye.x, eye.z) > CORE.r) return false; return this.besideStairs(s) !== null || this.overGate(s, floor) !== null || (!!this.gateOf && this.beyond(this.gateOf).includes(s.far))
  }
  /** How far above the floor somebody stands on a storey is: 0 for the one behind his own gate, 1 and 2 for the two over it, which one sees with it; null for all others. */
  private overGate(s: Suite, floor: number): number | null { const own = this.suites.find((q) => inShaft(q) && !q.far && !q.box.isEmpty() && around({ low: q.box.min.y, top: q.box.max.y }, floor)); if (!own) return null; const k = [own.id, ...this.aboveIt(own.id)].indexOf(s.far!.id); return k < 0 || k > 2 ? null : k }
  /** Told before the feet move. `lacks`: whether a work of a bell that can be seen from here is missing. A bell that will not come stops nobody. */
  holdDoors(now: number, lacks: (id: string) => boolean) {
    const of = (id: string) => this.hallOf(id), late = (s: Suite) => s.state !== 'here' && !s.gave, bare = (id: string) => of(id).some(late), all = (id: string) => this.said.of(`behind ${id}`, () => this.suites.filter((s) => this.behindDoor(s, id)))
    this.doors.step(now, (id) => (isLanding(id) ? this.landingShut(behindIt(id)) : HALL.test(id) ? this.hallShut(id) : OPEN_SILL.test(id) ? this.openSill === id && this.beyond(id).length > 0 : STOREY.test(id) ? !this.storeyHere(id) : bare(id) || (id === NORTH ? !this.airHere || !this.hullHere || this.bellsLate ? !(this.northNear = 0) : false : id === BRIDGE && get().zone !== 'hold' && !this.hullHere)), (id) => (isLanding(id) || HALL.test(id) || OPEN_SILL.test(id) ? false : STOREY.test(id) ? this.lacksMore(id) : PORCH.test(id) ? this.doors.shut(id) && this.outside && [this.behindPorch(id).length > 0, this.hallBare(id), this.wallStands(id)].some(Boolean) /* from the bridges its leaves open when one can go straight in: with the hall here alone it grew dark before them for a bell on its other side */ : OVER.has(id) ? get().zone !== 'hold' && all(id).some(late) : id === NORTH ? this.bareNorth() : lacks(id)), (id) => { const l = all(behindIt(id)); return l.length ? l.reduce((n, s) => n + this.partHere(s), 0) / l.length : 1 }, lastByte(), get().still, (id) => isLanding(id) || STOREY.test(id) || HALL.test(id) || OPEN_SILL.test(id) || ((OVER.has(id) || id === NORTH || PORCH.test(id)) && bare(id)))
  }
  /** The rooms that the closed leaves from a bridge to the hall below still wait for, in the order they are fetched in: the small room, the hall, the ground storey of the shaft in one of its forms, the light forms of the bells, and the gong where it lies down here. From the first steps inside one sees nine metres up the shaft and no farther, and a plain ceiling closes it where a storey is not here yet: the upper ones come behind the open leaves. */
  private behindPorch(id: string): Suite[] {
    const late = (s: Suite) => s.state !== 'here' && !s.gave, room = (c: string) => this.suites.filter((s) => !s.far && !s.of && late(s) && s.places.some((p) => p.covers.includes(c))), ground = `shaft-${GROUND}`, foot = this.storeyHere(ground) ? [] : this.suites.filter((s) => (s.id === ground || s.far?.id === ground) && late(s)).sort((a, b) => Number(!!b.far) - Number(!!a.far)).slice(0, 1)
    const floors = this.darkBehind(id).filter((s) => late(s) && !this.lacksBell(s) && !foot.includes(s))
    return [...new Set([...room(id), ...room('round'), ...floors.filter((s) => !s.far), ...foot, ...floors, ...this.suites.filter((s) => this.lacksBell(s)), ...(this.lacksGong(ground) ? this.suites.filter((s) => s.id === GONG) : [])])]
  }
  /** For want of which rooms it would grow dark anywhere between those leaves and the far edge of the hall: the question of the dark itself, `needed` and `hollow`, asked for an eye at each step, in the middle and on both sides, wherever it looks. From 0.9 m beside the middle the floor of the small room is that of the stairs from the Fire too: one second behind the open leaves it was black for 4.4 s for them. */
  private darkBehind(id: string): Suite[] {
    const key = `${id} ${this.suites.map((s) => (s.state === 'here' ? 1 : s.gave ? 2 : 0)).join('')} ${P.THE_GONG.y.toFixed(1)}`; const answers = (this.behind_ ??= new Map()), said = answers.get(id); if (said?.key === key) return said.l
    const c = this.e.camera, was = c.position.clone(), past = this.past, way = id === 'mouth-south' ? 1 : -1, out = new Set<Suite>(); this.past = null; this.allRound = this.inside_ = true
    try { for (const [r, x] of THROUGH) { const k = `${x} ${way * r}`, eye = { x, y: P.EYE, z: way * r }; const kept = (this.through ??= new Map()); let v = kept.get(k); if (!v) kept.set(k, (v = { zone: P.zoneIn(x, 1, eye.z) as P.ZoneId, sight: look(eye) })); c.position.set(x, P.EYE, eye.z); renew(); for (const s of this.suites) if (s.state !== 'here' && this.needed(s, v.zone, v.sight)) out.add(s); for (const s of this.hollow(v.zone, v.sight)) out.add(s) } } finally { this.past = past; this.allRound = this.inside_ = false; c.position.copy(was); c.updateMatrixWorld(); renew() }
    const l = [...out]; answers.set(id, { key, l }); return l
  }
  /** The last answer for each door: before the porch both are asked for in every picture, and with one answer kept for the two each was reckoned anew every time. */
  private behind_?: Map<string, { key: string; l: Suite[] }>
  private through?: Map<string, { zone: P.ZoneId; sight: Seen | null }>
  /** What is missing of the bridge that begins in this room without a door between: its floor, and the wall of the great bell it goes through, which lies with the open air. */
  private bridgeAt(id: string): Suite[] { const to = BRIDGES.get(id); return to ? this.suites.filter((s) => !s.far && !s.of && s.state !== 'here' && !s.gave && (s.id === WALL || s.places.some((p) => p.covers.includes(to)))) : [] }
  /** The same for the rooms next door: it is fetched as soon as one is so near; on a flight of stairs only after the light forms of the storeys, which one meets first. */
  private get bridgeNear(): readonly Suite[] { return this.said.of('bridgeNear', () => (this.e.hidden || this.way ? [] : [...BRIDGES.keys()].filter((id) => NEXT_DOOR.get(id)!.some((k) => this.standing.includes(k) && (!FLIGHT.test(k) || !this.suites.some((s) => s.far && inShaft(s.far) && s.state !== 'here' && !s.gave)))).flatMap((id) => this.bridgeAt(id)))) }
  /** While it is asked for a place inside, no closed leaf hides anything: whoever stands there has come through it. */
  private inside_ = false
  /** The same for whoever stands in a small bell or on a bridge while those leaves are closed: it goes before all else on the line. After the doors of Copper had opened, a neighbour whole and seven storeys of the shaft came between, and the leaves opened after 96 s, 80 s after the hall was here. Not for whoever leans on another closed door, stands in the dark, or walks away from the leaves. */
  private get toPorch(): Suite[] { return this.said.of('toPorch', () => this.behindLeaves()) }
  private behindLeaves(): Suite[] {
    if (this.e.hidden || this.dim || this.way || this.mouth || this.e.film?.playing || this.e.flight) return []; const z = get().zone as string, c = this.e.camera.position, id = c.z > 0 ? 'mouth-south' : 'mouth-north', asks = this.doors.asks; if (!(BELLS.includes(z) || this.onBridge) || (asks && !PORCH.test(asks)) || !this.doors.shut(id) || this.doors.waited?.(id)) return []
    const g = this.going, r = Math.hypot(c.x, c.z); return this.onBridge && g.x * c.x + g.z * c.z > 0.3 * r ? [] : this.behindPorch(id)
  }
  /** Whether the plain hall behind this door was still in the last picture though it is to go. The leaves open one picture later, so that nobody sees it vanish. */
  private wallStands(id: string) { const side = id === 'mouth-south' ? 1 : -1; return !this.hallsAt(side) && this.suites.some((s) => s.state === 'here' && s.places.some((p) => stands(p) && p.steps.some((m) => m.userData.beyond && m.userData.side === side && m.visible))) }
  /** Whether works of the hall below, or of the small room before it, are lacking that one sees on coming in by this door. They are fetched for that place as soon as somebody is on the bridge before it. */
  private hallBare(id: string) {
    if (!this.allFrom) return false; const c = this.e.camera.position, small = P.LAYOUT.rooms.find((r) => r.id === id)!.zone as P.ZoneId, way = id === 'mouth-south' ? 1 : -1, bare = ([[23.5, small], [22, small], [20, 'round']] as const).map(([r, zone]) => ({ eye: { x: 0, y: P.EYE, z: way * r }, zone })).find((q) => !this.allFrom!(q.eye, q.zone)); if (!bare) return false
    if (this.onBridge && Math.hypot(c.x, c.z - way * 20) < 12 && !this.behindPorch(id).some((s) => s.state === 'away')) this.lacked = { ...bare, t: performance.now(), hall: true }; return true
  }
  /** Whether a room is among those one stands in or looks into right behind a closed door: a bell alone, and on a bridge of the Hold all that the view waits for there. */
  private behindDoor(s: Suite, id: string) { if (OUTWARD.test(id)) return this.looksOut(s, id.replace(OUTWARD, '')); if (this.isHull(s.far ?? s)) return (id === NORTH || id === BRIDGE) && !this.hullHere && (!!s.far || !this.suites.some((q) => q.far === s && !q.gave)); if (PORCH.test(id)) return !s.far && !s.of && s.places.some((p) => p.covers.includes(id) || p.covers.includes('round')); if ((id === SOUTH || id === NORTH) && this.farBell(s)) return !s.gave && s.far!.state !== 'here' /* one sees the bells from there, each in one of its forms */; if (id === SOUTH) return !s.far && !s.of && (s.id === WALL || s.places.some((p) => p.covers.includes(SOUTH))); if (id === NORTH) return !s.far && !s.of && (s.id === 'outside' || s.places.some((p) => p.covers.includes(NORTH) || p.covers.includes(BRIDGE))); const l = OVER.get(id); return !s.far && !s.of && s.places.some((p) => p.covers.some((c) => c === id || !!l?.has(c))) }
  /** What lies behind the closed door before which the visitor stands is as good as entered: it comes before the far storeys of the shaft and all else that is merely in sight, and is not given back. */
  private atDoor(s: Suite) { if (this.bridgeNear.includes(s)) return true; const id = this.doorAt; if (id && this.behindDoor(s, id)) return true; return !this.e.hidden && !this.way && this.said.of('entered', () => this.doors.entered?.(this.e.camera.position) ?? []).some((to) => this.behindDoor(s, to)) }
  /** The rooms somebody waits for on foot, before their closed door or in the dark, that have all their files and are only being set up. */
  private get setting() { if (this.e.hidden || this.way || !this.count) return []; const dark = this.e.post.shut === 0, zone = get().zone, sight = this.e.sight ?? null; return this.suites.filter((s) => s.state === 'coming' && (s.made ?? 0) >= MADE.dressed && (this.atDoor(s) || this.gateNext(s) || (dark && this.needed(s, zone, sight)))) }
  get setsUp() { return this.setting.length > 0 }
  private get doorAt() { return this.said.of('doorAt', () => { if (this.e.hidden || this.way) return null; const id = this.doors.before(this.e.camera.position) || this.doors.asks; return id && !this.doors.bell(id) && this.doors.shut(id) ? behindIt(id) : null }) }
  private built(id: string) { return this.suites.some((r) => r.places.some((o) => o.covers.includes(id))) }
  private home = ''
  /** What is not built, and what is still on its way, is not drawn for whoever stands in a finished room: beside the closed ways, and through an open door before its room has come, one sees the open air and no coloured plain walls. Between two rooms the last one counts. */
  private unbuiltFrom(eye: THREE.Vector3): readonly string[] {
    for (const r of ROOM.values()) { const up = r.holds(eye.x, eye.z) ? eye.y - r.floor(eye.x, eye.z) : -1; if (up > 0 && up < 3) { this.home = r.id; break } }
    return this.finished ? [...this.lacking, ...onTheWay(this.suites.map((s) => ({ here: s.state === 'here', covers: s.places.flatMap((p) => p.covers) })))] : NOTHING
  }
  /** Whether the room one stands in, or stood in last, is here. */
  private get finished() { return this.suites.some((s) => s.state === 'here' && s.places.some((p) => p.covers.includes(this.home))) }
  private lacking: readonly string[] = []
  /** Whether a room that is built has its floor there. */
  private floored(x: number, y: number, z: number) { for (const r of ROOM.values()) if (r.holds(x, z) && Math.abs(r.floor(x, z) - y) < 0.7 && this.built(r.id)) return true; return false }
  private ways(own: ReadonlySet<string>) { return ends([...P.LAYOUT.doors, ...P.BEYOND], own, (id) => ROOM.has(id) && this.built(id), (id, x, z) => !!ROOM.get(id)?.holds(x, z)).filter((q) => ROOM.has(q.from)).map((q) => ({ ...q, floor: ROOM.get(q.from)?.floor(...q.at) ?? 0, early: !ROOM.has(q.to), pit: inAir(q.to) || (q.to === GONG && this.suites.some((s) => s.info.pit !== undefined && s.places.some((p) => p.covers.includes(q.from)))) })) }
  /** Whether the true room is shown here, and not only plain walls. */
  /** Of the rooms in sight from a place in the open air or on the gong, those the cover waits for: a work is not waited for in a room that is not drawn yet. A room that no packing holds is kept. `own`: the place is that of the visitor. */
  waitedIn(rooms: ReadonlySet<string>, zone: P.ZoneId, sight: Seen | null, own = false): ReadonlySet<string> {
    if (own && !this.covered && this.onBridge && this.porchShut) return new Set([...rooms].filter((r) => !BEHIND_PORCH.test(r))) /* the works of the hall below, behind its closed door */
    const c = own ? this.e?.camera?.position : undefined, gong = !!c && Math.hypot(c.x, c.z) < P.SHAFT.r && this.covered && !this.way /* nor for one in a hall behind the closed gates of the shaft */; if (!gong && !OUT_OF_DOORS.includes(zone)) { const open = this.openFrom(sight); return open ? new Set([...rooms].filter((r) => open.has(r))) : rooms } const on = new Set<string>(), known = new Set<string>()
    for (const s of this.suites) { const own = s.far ?? s, yes = s.state === 'here' || this.needed(s, zone, sight, gong && onGong(zone), true); for (const p of own.places) for (const c of p.covers) { known.add(c); if (yes) on.add(c) } }
    return new Set([...rooms].filter((r) => on.has(r) || !known.has(r)))
  }
  shows(space: string) { return this.bySpace.has(space) }
  /** The finest shape of every room about a point, as it is drawn. */
  *drawn(at: THREE.Vector3): Generator<THREE.Mesh> {
    for (const s of this.suites) if (s.state === 'here') for (const p of s.places) {
      const from = stands(p) ? p.shapes[askedOf(s.info, s.late)] : null; if (!from || (s.info.bounds && s.box.distanceToPoint(p.root.worldToLocal(at.clone())) > 2)) continue
      const l: THREE.Mesh[] = []; from.traverse((n) => { if ((n as THREE.Mesh).isMesh) l.push(n as THREE.Mesh) }); yield* l
    }
  }
  /** Whether one looks through what is drawn of the rooms as far as `far`; their lightest forms are asked, with every opening in them. */
  clearTo(ray: THREE.Ray, far: number) { const l: THREE.Object3D[] = []; for (const s of this.suites) if (s.state === 'here') for (const p of s.places) { const o = p.root.visible ? p.shapes.filter(Boolean).at(-1) : null; if (o) l.push(o) } return clearedBy(meshesOf(l), ray, far) }
  /** Where furniture stands in the rooms, as posts: the visitor, the finder of ways and the map all ask here, whether the room is loaded or not. */
  readonly furniture: Post[] = []
  private lightOf(s: Suite, turn: THREE.Matrix4): Lighting {
    const l = lighting(this.cubes.in), h = s.info.hull, caps = s.info.captures ?? [], pair = caps[pairOf(caps)], rides = s.id === GONG; (l.uFrame.value as THREE.Matrix4).copy(turn).invert(); if (caps[0]) (l.uCapAt.value as THREE.Vector3).set(...caps[0].at)
    discIn(l, s.info); if (caps[0]?.turns) (l.uTurn.value as THREE.Vector3).set(...caps[0].turns, 1)
    if (h?.profile) { const p = h.profile, n = p.length; (l.uAxis.value as THREE.Vector4).set(h.axis[0], h.axis[1], ...heightsOf(p)); for (let i = 0; i < 4 && i + 1 < n; i++) { const [r0, y0] = p[i], [r1, y1] = p[i + 1]; (l.uHull.value as THREE.Vector4[])[i].set(r0, y0, (r1 - r0) / Math.max(1e-3, y1 - y0), 0) } }
    vaguely(s.id, l.uHull)
    if (pair || rides) { l.uCap2 = { value: this.cubes.in }; l.uCapAt2 = { value: new THREE.Vector3(...(pair ?? caps[0] ?? { at: [0, 0, 1] as V3 }).at) }; l.uMix = { value: rides ? 0 : -1 }; l.uPost = { value: 0 }; l.uLods = { value: new THREE.Vector2() }; l.uDrum = { value: DRUM_WITHIN[s.id]?.drum ?? 0 }; l.uWalls = { value: acrossOf(s.id).map((w) => new THREE.Vector2(...w)) } }
    const third = rides ? undefined : caps[thirdOf(caps)]; if (third) { l.uCap3 = { value: this.cubes.in }; l.uCapAt3 = { value: new THREE.Vector3(...third.at) } }
    return l
  }
  /** The lighting of a skin: that of its place, or for a skin with a panorama of its own the same one with another mirror. */
  private lit(s: Suite, p: Place, skin: string): Lighting { const l = this.lit_(s, p, skin), q = s.shades?.[skin] ?? (s.pairs?.skins.includes(skin) ? s.pairs.light : undefined); return q ? { ...l, ...q } : l }
  private lit_(s: Suite, p: Place, skin: string): Lighting {
    const k = capOf(s.info.captures ?? [], skin); if (!k) return p.light; let l = p.others.get(k); if (l) return l
    l = { ...p.light, uCap: { value: this.cubes.in }, uCapAt: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Vector3() } }; for (const n of ['uCap2', 'uCapAt2', 'uMix', 'uPost', 'uLods', 'uCap3', 'uCapAt3']) delete l[n]; if (s.info.captures![k].far) { const { uHull, uAxis } = lighting(this.cubes.in); Object.assign(l, { uHull, uAxis }) }
    p.others.set(k, l); return l
  }
  /** Works that mirror a picture taken at their own stand. What lies close by has its place on a narrow drum round the stand and on the stand itself. */
  private stood = new Map<string, { s: Suite; p: Place; k: number; l: Lighting; hull: THREE.Vector4[]; axis: THREE.Vector4 }>()
  private atWork(slot: P.Slot): Lighting | null {
    const was = this.stood.get(slot.id); if (was) return was.l; const p = this.bySpace.get(slot.room), s = p && this.suites.find((q) => q.places.includes(p)), k = s ? atStand(s.info.captures ?? [], slot.id) : -1; if (!p || !s || k < 0) return null
    const at = s.info.captures![k].at, l = lighting(this.cubes.in), hull = [new THREE.Vector4(DRUM, 0, 0, 0), ...[1, 2, 3].map(() => new THREE.Vector4(1e3, 0, 0, 0))], stand = new THREE.Vector3(slot.x, slot.y, slot.z).applyMatrix4(p.turn.clone().invert()); discIn(l, s.info); this.stood.set(slot.id, { s, p, k, l, hull, axis: new THREE.Vector4(at[0], at[2], stand.y, at[1] + DRUM * 3) }); return l
  }
  ofSlot(slot: P.Slot): Lighting {
    const mine = this.atWork(slot); if (mine) return mine
    const key = this.bySpace.has(slot.room) ? slot.room : `zone ${slot.zone}`; let l = this.own.get(key); if (!l) { this.own.set(key, (l = lighting(OUT_OF_DOORS.includes(slot.zone) ? this.cubes.out : this.cubes.in))); const p = this.bySpace.get(slot.room), s = p && this.suites.find((q) => q.places.includes(p)); if (s) discIn(l, s.info) } return l
  }
  /** The lamps of a room as they reach a work at its place in the museum, without what may stand between: null where a room tells of none, or says `aims: false`, and the work keeps the two lamps of the engine. `half`: how far the work reaches up and down from there; `gets` then says how much of each lamp reaches its foot, its lower and its upper quarter and its top. */
  lampsOn(slot: P.Slot, y: number, half = 0): { from: THREE.Vector3; light: V3; gets: number[] }[] | null {
    const p = this.bySpace.get(slot.room), s = p && this.suites.find((q) => q.places.includes(p)); if (!p || !s || s.info.aims === false || lampsOnly(s.info.beams)) return null; const lamps = lampsForWorks(s.info); if (!lamps.length) return null
    const back = p.turn.clone().invert(), at = new THREE.Vector3(slot.x, y, slot.z).applyMatrix4(back), l = pairAt(lamps, at.x, at.y, at.z); if (!l.length) return null
    const [here, ...parts] = half ? [0, -half, -half / 2, half / 2, half].map((d) => shareAt(lamps, at.x, at.y + d, at.z, l.map((q) => q.from))) : []
    return l.map((q, i) => ({ from: new THREE.Vector3(...q.from).transformDirection(p.turn), light: q.light, gets: here?.[i] ? parts.map((e) => Math.min(2, e[i] / here[i])) : [1, 1, 1, 1] }))
  }
  /** Whether the true room round a stand is here. */
  ready(slot: P.Slot) { const p = this.bySpace.get(slot.room); return !!p && this.said.of('placesHere', () => new Set(this.suites.flatMap((q) => (q.state === 'here' ? q.places : [])))).has(p) }
  /** Whether the stand of a work is in what is drawn of its room now. It is asked only for the rooms whose light form has none. */
  holdsStand(slot: P.Slot) { if (!STANDLESS.has(slot.room)) return true; const p = this.bySpace.get(slot.room), s = p && this.suites.find((q) => q.places.includes(p)); return !p || !s || stoodIn(slot.room, stands(p), p.cells.map((c) => c.at), askedOf(s.info, s.late)) }
  /** The level triangles of a room at the height of a stand, in the museum, inside a rectangle. */
  level(slot: P.Slot, y: number, min: readonly [number, number], max: readonly [number, number]): number[] {
    const p = this.bySpace.get(slot.room), out: number[] = [], box = new THREE.Box3(), v = new THREE.Vector3(); if (!p) return out
    p.shapes[0]?.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld); if (box.min.y > y || box.max.y < y - 0.002 || box.min.x > max[0] || box.max.x < min[0] || box.min.z > max[1] || box.max.z < min[1]) return
      const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count, l = new Float32Array(a.count * 3), c = new Float32Array(9); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).toArray(l, i * 3)
      for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) { const j = (ix ? ix.getX(i + k) : i + k) * 3; c[k * 3] = l[j]; c[k * 3 + 1] = l[j + 1]; c[k * 3 + 2] = l[j + 2] } if (Math.abs(c[1] - y) < 0.0015) out.push(...levelAt(c, y, min, max)) }
    }); return out
  }
  get first() { return this.cubes.in }
  private cube(p: Place, k = 0) { const c = p.cubes[k]; return c && c.top < 90 ? c.held.value : null }
  private lend() {
    for (const [space, l] of this.own) {
      const p = this.bySpace.get(space), c = p && this.cube(p); if (!p) continue; if (!c) { l.uCap.value = this.cubes.in; continue }
      for (const k of ['uCapAt', 'uAxis', 'uTurn', 'uFrame'] as const) (l[k].value as THREE.Vector3).copy(p.light[k].value as THREE.Vector3); (l.uHull.value as THREE.Vector4[]).forEach((v, i) => v.copy((p.light.uHull.value as THREE.Vector4[])[i])); l.uCap.value = c
    }
    for (const { s, p, k, l, hull, axis } of this.stood.values()) {
      const c = this.cube(p, k); (l.uFrame.value as THREE.Matrix4).copy(p.light.uFrame.value as THREE.Matrix4); l.uCap.value = c ?? this.cube(p) ?? this.cubes.in; (l.uTurn.value as THREE.Vector3).copy(c ? NOWHERE : (p.light.uTurn.value as THREE.Vector3)); (l.uCapAt.value as THREE.Vector3).copy(c ? NOWHERE.clone().set(...s.info.captures![k].at) : (p.light.uCapAt.value as THREE.Vector3)); (l.uAxis.value as THREE.Vector4).copy(c ? axis : (p.light.uAxis.value as THREE.Vector4)); (l.uHull.value as THREE.Vector4[]).forEach((v, i) => v.copy(c ? hull[i] : (p.light.uHull.value as THREE.Vector4[])[i]))
    }
    for (const s of this.suites) for (const p of s.places) { p.light.uCap.value = this.cube(p) ?? this.cubes.in; if (p.light.uCap2) p.light.uCap2.value = this.cube(p, pairOf(s.info.captures ?? [])) ?? p.light.uCap.value; if (p.light.uCap3) p.light.uCap3.value = this.cube(p, thirdOf(s.info.captures ?? [])) ?? p.light.uCap.value; if (p.rides) this.ride(p)
      for (const [k, l] of p.others) { const c = this.cube(p, k), own = s.info.captures![k], at = l.uCapAt.value as THREE.Vector3, turn = l.uTurn.value as THREE.Vector3; l.uCap.value = c ?? p.light.uCap.value; if (!c) { at.copy(p.light.uCapAt.value as THREE.Vector3); turn.copy(p.light.uTurn.value as THREE.Vector3) } else { at.set(...own.at); if (own.turns) turn.set(...own.turns, 1); else turn.set(0, 0, 0) } }
    }
  }
  /** The panoramas of the storeys the gong mirrors, by their files. It holds them itself: they belong to the storeys too, which come in two forms and go again. */
  private mirrors = new Map<string, { p: Picture; at: V3 }>()
  private worn = new Worn<string>()
  private worn_ = 0
  private mirrorOf(stop: number) { for (const q of this.storeys) for (const c of q.s.info.captures ?? []) if (c.at[1] > stop && c.at[1] < stop + 2) return c.file; return '' }
  private worthy(of: string) { const p = this.mirrors.get(of)?.p; return !!p && p.top <= p.aim(WORN_AT) }
  /** Whether the gong still waits for the panorama of the storey it lies at: until then it is not shown, and the plain one lies there. */
  private get unmirrored() { const [a, b] = between(P.THE_GONG.stops, P.THE_GONG.y); return [a, b].some((s) => { const of = this.mirrorOf(s.y), p = this.mirrors.get(of)?.p; return !!p && !p.failed && !this.worthy(of) }) }
  /** Takes the panoramas of the storeys the gong is at, is between or goes to, and gives back those it neither needs nor shows any more. */
  private reflect() {
    const s = this.suites.find((q) => q.id === GONG), [a, b] = between(P.THE_GONG.stops, P.THE_GONG.y), goal = this.goal ? P.THE_GONG.stops.find((q) => q.id === this.goal) : null, need = new Set(!s || s.state === 'away' ? [] : [a, b, ...(goal ? [goal] : [])].map((q) => this.mirrorOf(q.y)).filter(Boolean)), on = this.worn.shown
    if (!s || s.state === 'away') this.worn.shown = null; else if (on) for (const f of [on.from, on.to]) if (f) need.add(f)
    for (const f of need) if (!this.mirrors.has(f)) this.mirrors.set(f, { p: this.pictures.take(f, 'cap'), at: this.storeys.flatMap((q) => q.s.info.captures ?? []).find((c) => c.file === f)!.at })
    for (const [f, m] of this.mirrors) if (!need.has(f)) { this.mirrors.delete(f); this.pictures.give(m.p) }
    for (const [f, { p }] of this.mirrors) { /* what the storeys asked for last counts too, where they still ask */ const asked = p.round >= this.round - 1; p.want = asked ? Math.min(p.want, WORN_AT) : WORN_AT; p.gate = Math.min(p.gate, WORN_AT); p.near = asked ? Math.min(p.near, AT_GONG) : AT_GONG; p.aside = false; if (!this.worthy(f)) p.urgent = true }
  }
  /** The gong mirrors the storey it is at, and on the way the two it is between. A storey that has not come yet is left out, and what was mirrored until then stays (worn.ts). */
  private ride(p: Place) {
    const y = P.THE_GONG.y, m = p.root.matrix.elements; if (Math.abs(m[13] - y) > 1e-5) { p.root.matrix.copy(p.turn).premultiply(new THREE.Matrix4().makeTranslation(0, y, 0)); p.root.updateMatrixWorld(true); (p.light.uFrame.value as THREE.Matrix4).copy(p.root.matrix).invert() }
    const { uCap, uCapAt, uCap2, uCapAt2, uMix, uPost, uLods } = p.light, own = p.capAt ??= (uCapAt.value as THREE.Vector3).clone(); if (!uCap2) return
    const [a, b, k] = between(P.THE_GONG.stops, y), now = performance.now(), dt = Math.min(0.1, (now - this.worn_) / 1000), at = (of: string) => { const c = this.mirrors.get(of)?.at; return c ? new THREE.Vector3(c[0], c[1] - y, c[2]) : own }, cube = (of: string) => { const c = this.mirrors.get(of)?.p; return c && c.top < 90 ? c.held.value : (this.cube(p) ?? this.cubes.in) }, lacks = (of: string) => { const c = this.mirrors.get(of)?.p ?? p.cubes[0]; return c && c.top < 90 ? c.top : 0 }
    this.worn_ = now; const { from, to, mix } = this.worn.step(this.mirrorOf(a.y), this.mirrorOf(b.y), k * k * (3 - 2 * k), (of) => this.worthy(of), '', this.e.unseen || !stands(p), dt)
    uCap.value = cube(from); (uCapAt.value as THREE.Vector3).copy(at(from)); uCap2.value = cube(to); (uCapAt2.value as THREE.Vector3).copy(at(to)); uMix.value = mix; (uLods.value as THREE.Vector2).set(lacks(from), lacks(to)); uPost.value = P.POST.head - y
  }

  private picture(s: Suite, source: Source, kind: 'light' | 'cap' | 'skin') { const p = this.pictures.take(source, kind); s.pictures.push(p); return p }
  private cover(s: Suite, name: string): { cover: Cover; own: Picture[] } {
    const k: PackedSkin = this.index.skins[s.info.skins[name]] ?? { metres: [1, 1] }, own: Picture[] = [], f = this.pictures.helped ? k.files : undefined, pic = (source?: Source) => { if (!source) return null; const p = this.picture(s, source, 'skin'); p.once = !!k.once; own.push(p); return p.held }
    return { own, cover: behindWorks(s.id, name, { colour: pic(f?.colour ?? k.colour), normal: pic(f?.normal ?? k.normal), orm: pic(f?.rm ?? k.orm), rm: !!f?.rm, metres: k.metres, normalScale: k.normalScale ?? 1, tint: k.colourFactor ?? [0.4, 0.36, 0.3], rough: k.roughFactor ?? 0.5, metal: k.metalFactor ?? 0, f0: k.f0 ?? 0.04, cut: k.cut ?? 0, glow: stripIn(s.id, name) ?? k.glowColour ?? null, glowAll: k.glowFactor ?? null, twoSided: k.twoSided ?? !!k.cut, adds: k.blend === 'add', ball: !!k.ball, breathes: s.info.motion?.embers?.skin === name, gleam: s.info.gleams?.[name] ?? 1, even: evenOf(s.id, name), soft: softOf(s.id, name), post: postOf(s.id, name), molten: moltenOf(s.id, name) }) }
  }
  /** The low steps in the cases of a place, in a skin of the room. Each takes the baked light of the felt it stands on, point for point. */
  private async step(s: Suite, p: Place, covers: Map<string, Cover>) {
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), at = new THREE.Vector3(), from = p.shapes[askedOf(s.info, s.late)]
    for (const q of BESIDE.steps) {
      const slot = P.SLOT_BY_ID[q.stand], cover = covers.get(q.skin); if (!slot?.case || !cover || !from || !p.covers.includes(slot.room)) continue
      const b = blocksOf(slot, [stepOf(q)]), light: number[] = [], seen = new Map<string, THREE.Vector2 | null>(), wide = slot.case; ray.far = 0.05
      for (let i = 0; i < b.position.length; i += 3) {
        const x = b.position[i], z = b.position[i + 2], key = `${x.toFixed(4)},${z.toFixed(4)}`
        if (!seen.has(key)) { ray.set(at.set(x, slot.y + Math.min(0.03, wide[1] / 2), z), down); seen.set(key, ray.intersectObject(from, true).find((h) => h.uv1 && Math.abs(h.point.y - slot.y) < 0.012)?.uv1?.clone() ?? null) }
        const l = seen.get(key); if (l) light.push(l.x, l.y)
      }
      await rest(); if (this.dead) return; if (light.length < (b.position.length / 3) * 2) { console.warn('[metal] no felt under a step', q.stand); continue }
      const g = new THREE.BufferGeometry(), a = (l: number[], n: number) => new THREE.BufferAttribute(new Float32Array(l), n); g.setAttribute('position', a(b.position, 3)); g.setAttribute('normal', a(b.normal, 3)); g.setAttribute('uv', a(b.uv, 2)); g.setAttribute('uv1', a(light, 2)); g.setIndex(b.index); g.applyMatrix4(p.turn.clone().invert()); g.computeBoundingSphere()
      const m = new THREE.Mesh(g, roomMaterial(this.given(p), this.lit(s, p, q.skin), s.light?.held ?? { value: this.pictures.blank.light }, cover, s.light?.mask ?? { value: this.pictures.whole })); m.name = `step ${q.stand}`; m.renderOrder = 2; p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true)
    }
  }
  private hall(s: Suite, p: Place, covers: Map<string, Cover>) {
    if (s.id !== 'outside' || !p.covers.includes('chain')) return; const from = p.shapes[askedOf(s.info, s.late)], of = (skin: string) => { const l: THREE.Mesh[] = []; from?.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && nameOf(m) === skin) l.push(m) }); return l }
    const seen = new Map([BEYOND.wall, BEYOND.floor].map((k) => [k, of(k)]))
    for (const q of panels()) {
      const cover = covers.get(q.skin), out = new THREE.Vector3(q.like[0], 0, q.like[2]).normalize(), l = lightNear(seen.get(q.skin) ?? [], q.like, q.skin === BEYOND.floor ? [0, 1, 0] : [out.x, 0, out.z]); if (!cover || !l) { console.warn('[metal] no light for the hall behind the door', q.skin); continue }
      const g = new THREE.BufferGeometry(), a = (v: number[], n: number) => new THREE.BufferAttribute(new Float32Array(v), n); g.setAttribute('position', a(q.position, 3)); g.setAttribute('normal', a(q.normal, 3)); g.setAttribute('uv', a(q.uv, 2)); g.setAttribute('uv1', a([...l, ...l, ...l, ...l], 2)); g.setIndex(q.index); g.computeBoundingSphere()
      const m = new THREE.Mesh(g, roomMaterial(this.given(p), this.lit(s, p, q.skin), s.light?.held ?? { value: this.pictures.blank.light }, cover, s.light?.mask ?? { value: this.pictures.whole })); m.name = 'hall behind the door'; m.userData.beyond = true; m.userData.side = Math.sign(q.like[2]); m.renderOrder = 2; p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true)
    }
  }
  /** Where the room leads to one that nobody has built, the way ends at a closed door of bronze; before a pit at a plate in the skin beside the gap. */
  private close(s: Suite, p: Place, covers: Map<string, Cover>) {
    if (s.id === 'outside' || s.of || s.far) return; this.closeMouth(s, p); const from = p.shapes[askedOf(s.info, s.late)], walls: THREE.Mesh[] = [], stand: THREE.Mesh[] = []
    from?.traverse((n) => { const m = n as THREE.Mesh, c = m.isMesh ? covers.get(nameOf(m)) : undefined; if (c && !c.adds) stand.push(m); if (c && !c.cut && !c.adds && !c.glow && !c.glowAll && !c.twoSided) walls.push(m) })
    const put = (b: ReturnType<typeof plate>, near: ReturnType<typeof faceNear>, name: string, keeps: number) => {
      const cover = near && covers.get(nameOf(near.mesh)); if (!near || !cover) { console.warn('[metal] no wall for the', name, 'in', s.id); return }
      const g = new THREE.BufferGeometry(), a = (v: number[], n: number) => new THREE.BufferAttribute(new Float32Array(v), n); g.setAttribute('position', a(b.position, 3)); g.setAttribute('normal', a(b.normal, 3)); g.setAttribute('uv', a(b.uv, 2)); g.setAttribute('uv1', a(b.normal.flatMap((_, i) => (i % 3 ? [] : near.light)), 2)); g.setIndex(b.index); g.applyMatrix4(p.turn.clone().invert()); g.computeBoundingSphere()
      const u = this.given(p), m = new THREE.Mesh(g, roomMaterial({ ...u, uExpo: dimmed(u.uExpo as { value: number }, keeps) }, this.lit(s, p, nameOf(near.mesh)), s.light?.held ?? { value: this.pictures.blank.light }, cover, s.light?.mask ?? { value: this.pictures.whole })); m.name = name; m.renderOrder = 2; p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true)
    }
    const each = triangles(stand)
    for (const way of this.ways(new Set(p.covers))) {
      const q = way.pit ? way : sized(way, way.floor, each); if (!q) continue
      if (q.pit) { put(plate(q, q.floor), faceNear(walls, [q.at[0] + q.out[1] * (q.wide / 2 + 0.8), q.floor + 0.3, q.at[1] - q.out[0] * (q.wide / 2 + 0.8)], [-q.out[0], 0, -q.out[1]]), `closed gap before ${q.to}`, 1); continue }
      const expo = this.given(p).uExpo as { value: number }, back = p.turn.clone().invert(); for (const [sheet, keep, name] of [[closet(q, q.floor), BEHIND, 'way'], [leaves(q, q.floor), 1, 'door']] as const) { const m = doorOf(sheet, back, bronze(q, q.floor, expo, s.info.expose ?? 0.5, keep), `closed ${name} to ${q.to}`); givesWay(m, p.id); p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true) }
    }
    const own = new Set(p.covers); const holds = (id: string, x: number, z: number) => !!ROOM.get(id)?.holds(x, z); for (const end of ends(P.LAYOUT.doors, own, (id) => own.has(id) || !this.built(id) || s.places.some((r) => r.covers.includes(id)), holds)) { const way = atBell(end, holds)
      if (!dusky(way.from, way.to, (id) => OPEN_AIR.includes(ROOM.get(id)?.zone ?? 'link') || id.startsWith('cross-'))) continue; const level = ROOM.get(end.from)?.floor(...end.at) ?? 0, round_ = BELLS.includes(way.to) ? this.closedRound(way, level) : null, c = round_ ? underRim(way, level, round_.depth) : doorway(way, level, each); if (!c) continue
      const back = p.turn.clone().invert(), tell = [p.turn, this.given(p).uExpo as { value: number }, s.info.expose ?? 0.5] as const; if (round_) { const { band } = round_, b = banded(duskOf(band.position, way.to, back, s.info.dusk, band.index), band, way, level, tell[0], way.to === 'gold' ? GOLD : GAP, tell[1], tell[2]); b.name = `closed mouth of ${way.to}`; givesWay(b, p.id); p.steps.push(b); p.root.add(b); b.updateMatrixWorld(true) }
      const m = faced(duskOf(c, way.to, back, s.info.dusk), way, level, ...tell); givesWay(m, p.id); m.userData.air = toTheAir(way.from, way.to); m.userData.over = overTheAir(way.from, way.to); m.userData.own = ownLeaves(s.info.moves, way, level, p.turn); if (!round_) m.userData.leaf = { way, level } satisfies Leaf; p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true)
    }
    for (const { way, floor } of this.doors.gates) { if (!way || !own.has(way.from) || !P.LAYOUT.rooms.some((r) => r.id === way.from)) continue; const c = doorway(way, floor, each, GATE), expo_ = this.given(p).uExpo as { value: number }; if (!c) continue
      const m = faced(duskOf(c, way.to, p.turn.clone().invert(), s.info.dusk), way, floor, p.turn, expo_, s.info.expose ?? 0.5); m.name = `closed gate to ${way.to}`; const shine = mirrors(this.e.tier, s.info.polished) ? s.info.polished : undefined; if (shine && !shine.rides && floor < shine.y + (shine.high ?? HIGH)) m.layers.enable(LAYER) /* the oil shows the closed gate too, not the open sky behind it */; givesWay(m, p.id); p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true)
      const far = doorway(way, floor, each, SECOND.back); if (far) { const n = faced(duskOf(far, way.to, p.turn.clone().invert(), s.info.dusk), way, floor, p.turn, expo_, s.info.expose ?? 0.5); (n.material as THREE.RawShaderMaterial).uniforms.uKeep.value = SECOND.keep; n.renderOrder = 5; n.name = `behind the closed gate to ${way.to}`; p.steps.push(n); p.root.add(n); n.updateMatrixWorld(true) }
    }
    /* a floor under which the sky is mirrored shows the shut leaves that stand before that sky, as it shows a shut gate: at Bidri they closed the room all round, and a pink evening lay in its floor */ const shine = mirrors(this.e.tier, s.info.polished) ? s.info.polished : undefined; if (shine?.open) for (const m of p.steps) if (m.userData.leaf || m.userData.mouth) m.layers.enable(LAYER)
    const { pit, sees } = s.info; if (pit !== undefined && sees?.length && !sees.some((id) => this.built(id))) { const r = P.SHAFT.r + P.SHAFT.wall; put(lid(r, pit), faceNear(walls, [r + 1, pit, 0], [0, -1, 0]), 'closed opening above', LID) }
  }
  private async shape(url: string, stop?: AbortSignal) { const { scene } = await within(READ, this.loader.parseAsync(await this.next.take(url, stop), url.slice(0, url.lastIndexOf('/') + 1)), url); scene.updateMatrixWorld(true); came(url); return scene }
  /** One form of a room. If its file does not come, the next of the other forms is drawn in its place, so that nobody stands before a hole. Without any form there is no room. */
  private async form(l: readonly { file: string }[], k: number, stop?: AbortSignal) {
    let why: unknown; for (const i of l.map((_, i) => i).sort((a, b) => Math.abs(a - k) - Math.abs(b - k) || b - a)) try { const o = await this.shape(l[i].file, stop); if (i !== k) goOn(l[k].file, why); return o } catch (x) { if (this.dead || stop?.aborted) throw x; why ??= x }
    throw why
  }
  /** What a room can do without. */
  private async spare<T>(url: string, p: Promise<T>): Promise<T | null> { try { const v = await p; came(url); return v } catch (x) { if (!this.dead) goOn(url, x); return null } }
  /** The engine's values with the exposure of the room a part belongs to. */
  private given(p: Place, skin?: string): Uniforms { return { ...this.e.u, uRival: rivalOf(p.id), uExpo: shownAt(this.e.lights.expo([...p.zones][0], this.e.u.uExpo), p.id, () => this.e.hours.at, skin) } }
  /** What of a flight reaches through the skin of the great Bell comes last in its mesh, so that it can be left out for an eye in the open air; so do the petals of the great Bell that stand in a flight, for an eye within it (`petals`). */
  private throughDrum(place: Place, o: THREE.Object3D, petals = false) {
    const v = new THREE.Vector3(); o.traverse((n) => {
      const m = n as THREE.Mesh, ix = m.isMesh ? m.geometry.getIndex() : null; if (!ix) return; const from = m.geometry.getAttribute('position'), at = new THREE.BufferAttribute(new Float32Array(from.count * 3), 3); for (let i = 0; i < from.count; i++) { v.fromBufferAttribute(from, i).applyMatrix4(m.matrixWorld).applyMatrix4(place.turn); at.setXYZ(i, v.x, v.y, v.z) }
      const q = petals ? bladesLast(m.name, at, ix.array as Uint16Array | Uint32Array) : drumFirst(at, ix.array as Uint16Array | Uint32Array); if (!q || q.within === ix.count) return; const g = new THREE.BufferGeometry(); for (const k of Object.keys(m.geometry.attributes)) g.setAttribute(k, m.geometry.getAttribute(k)); g.setIndex(new THREE.BufferAttribute(q.index, 1)); g.boundingBox = m.geometry.boundingBox; g.boundingSphere = m.geometry.boundingSphere; m.geometry = g; if (petals) (place.blades ??= []).push({ g, within: q.within, out: leftOut(m.name) }); else (place.through ??= []).push({ g, within: q.within })
    })
  }
  /** The outer skin of a bell is a mesh of its own, lit and mirrored by the open air. */
  private airOf(s: Suite, place: Place, o: THREE.Object3D, covers: Map<string, Cover>) {
    if (s.info.alone) this.throughDrum(place, o); if (s.id === 'outside') this.throughDrum(place, o, true)
    const { outer, hull } = s.info, l: THREE.Mesh[] = []; if (!outer || !hull) return; if ('all' in outer) { o.traverse((n) => { const m = n as THREE.Mesh, c = m.isMesh && covers.get(nameOf(m)); if (c && !c.adds) m.material = this.skinOut(c, hull.axis, false) }); return } const own = (n: string | undefined, how = outer as { f0?: number; tone?: [number, number, number]; rough?: number }) => { const c = n === undefined ? undefined : covers.get(n); const [r, g, b] = how.tone ?? [1, 1, 1], t = c?.colour ? [1, 1, 1] : c?.tint; return c && t && { ...c, f0: how.f0 ?? c.f0, rough: how.rough ?? 0.475, tint: [t[0] * r, t[1] * g, t[2] * b] as Cover['tint'] } }, cover = own(outer.wears); if (!cover) return
    o.traverse((n) => { if ((n as THREE.Mesh).isMesh && nameOf(n as THREE.Mesh) === outer.of) l.push(n as THREE.Mesh) })
    const skin = own(outer.walls?.wears, { ...outer, ...outer.walls }), apart = !!skin && outer.walls!.wears !== outer.wears
    for (const m of l) {
      const g = m.geometry, from = g.getAttribute('position') as THREE.BufferAttribute, at = new THREE.BufferAttribute(new Float32Array(from.count * 3), 3), v = new THREE.Vector3(), ix = g.getIndex(); if (!ix) continue; for (let i = 0; i < from.count; i++) at.setXYZ(i, ...v.fromBufferAttribute(from, i).applyMatrix4(m.matrixWorld).toArray()); const { room, open } = outsideOf(at, ix.array, hull, outer.within); if (!open.length) continue
      const cut = (list: number[]) => { const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.getAttribute(k)); q.setIndex(list); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q }
      const { rim, wall } = apart ? aboveRim(at, open) : { rim: open, wall: [] }; m.geometry = cut(room)
      for (const [list, wears] of [[rim, cover], [wall, skin]] as const) { if (!list.length || !wears) continue; const x = new THREE.Mesh(cut(list), this.skinOut(wears, hull.axis, true, outer.bands === false)); x.name = `outer ${m.name}`; x.matrixAutoUpdate = false; x.matrix.copy(m.matrix); x.renderOrder = 2; m.parent!.add(x) }
    }
    const walls: THREE.Mesh[] = []; if (!skin) return; o.traverse((n) => { if ((n as THREE.Mesh).isMesh && outer.walls!.of.includes(nameOf(n as THREE.Mesh))) walls.push(n as THREE.Mesh) })
    for (const m of walls) for (const by of layersOf(s.id)) {
      const g = m.geometry, ix = g.getIndex(), way = g.getAttribute('normal') as THREE.BufferAttribute; if (!ix || !way) continue; const from = g.getAttribute('position'), e = m.matrixWorld.elements, t = turnedOut(from, way, ix.array, by / m.matrixWorld.getMaxScaleOnAxis(), (i) => e[1] * from.getX(i) + e[5] * from.getY(i) + e[9] * from.getZ(i) + e[13]); if (!t.index.length) continue; const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.getAttribute(k)); q.setAttribute('position', new THREE.BufferAttribute(t.at, 3)); q.setAttribute('normal', new THREE.BufferAttribute(t.normal, 3)); q.setIndex(t.index); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere
      const x = new THREE.Mesh(q, this.skinOut(skin, hull.axis, true, outer.bands === false)); x.name = `outer ${m.name}`; x.matrixAutoUpdate = false; x.matrix.copy(m.matrix); x.renderOrder = 1; m.parent!.add(x); place.outer.push(x)
    }
  }
  private skinOut(cover: Cover, axis: [number, number], shell: boolean, bare = false) {
    const p = this.bySpace.get('chain'), u = p ? this.given(p) : this.e.u; return roomMaterial(u, this.ofSlot({ room: 'chain', zone: 'chain' } as P.Slot), { value: this.pictures.blank.light }, cover, { value: this.pictures.whole }, null, { axis, shell, bare })
  }
  private dress(s: Suite, place: Place, from: THREE.Object3D, covers: Map<string, Cover>, made: Map<string, THREE.RawShaderMaterial>) {
    if (s.id === SKY_HALL) this.e.heavens.fetch()
    const floors = mirrors(this.e.tier, s.info.polished) ? s.info.polished : undefined, wakes = s.info.wakes, wake = wakes ? this.wakeOf(place) : null, o = from.clone(true), map = s.light?.held ?? { value: this.pictures.blank.light }, part = s.light?.mask ?? { value: this.pictures.whole }
    o.traverse((n) => { n.matrixAutoUpdate = false; const m = n as THREE.Mesh; if (!m.isMesh) return; const name = nameOf(m), shake = this.shaken(s, place, m), by = s.info.motion?.parts?.find((q) => q.coals && partOf(m, q.coals.part)), key = `${name}${shake ? '~' : ''}${by ? `^${by.part}` : ''}`; let x = made.get(key); const looks = outlookOf(s.id, name); if (!x) { made.set(key, (x = looks === 'open' ? paneMaterial(this.given(place, name), this.e.sky.seen) : roomMaterial(this.given(place, name), this.lit(s, place, name), map, (s.info.polished?.named && s.info.polished.skins.includes(name) ? { ...(covers.get(name) ?? BLANK), named: true } : covers.get(name) ?? BLANK), part, shake && wake ? { ...shake, ...wake.u } : shake, null, null, floors?.skins.includes(name) ? { ...this.e.polish.own, ...this.ahead(s, floors) } : null, wake && wakes!.glints.includes(name) ? wake.u : null, kindIn(s.id, name) ? { kind: kindIn(s.id, name), u: this.e.heavens.u } : null))); if (looks === 'tinted') follow(m, x, this.e.u); if (looks !== 'open') catches(x, s.id, name) } if (by && x.uniforms.uGlow && !place.coals.some((c) => c.glow === x.uniforms.uGlow.value)) { const glow = x.uniforms.uGlow.value as THREE.Vector3; place.coals.push({ by, glow, own: glow.clone() }) } x.userData.skin = name; m.material = x; if (s.id === VOICE) (place.waves ??= new Waves()).add(m, name); m.renderOrder = covers.get(name)?.adds ? 11 : 2; if (s.info.covers.includes('shaft')) m.layers.enable(RIDES); if (floors && !floors.rides && !floors.skins.includes(name) && !covers.get(name)?.adds) { const b = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!); if (b.clone().applyMatrix4(m.matrixWorld).min.y < floors.y + (floors.high ?? (floors.open ? Infinity : HIGH))) m.layers.enable(LAYER) } else if (!floors && s.id === WALL && SHARE[this.e.tier] > 0) this.wallNew = true })
    o.visible = false; this.airOf(s, place, o, covers); place.root.add(o); o.updateMatrixWorld(true); return o
  }
  private wakeOf(p: Place) { return (p.wake ??= { m: new Wake(), u: { uMoment: { value: new THREE.Vector4(-1, 0, 0, 0) } }, x: 1e3, z: 1e3 }) }
  /** The lamps that a rough floor in the open air mirrors from afar, few and wide. */
  private ahead(s: Suite, floor: Polished): Uniforms {
    if (floor.panes && s.info.beams) { const [a, b] = floor.panes, own = this.e.tier !== 'high' ? {} : { uPanes: { value: new THREE.Vector2(a, b) }, uPoints: { value: 3 }, ...panesOf(s.info.beams.slice(a, b + 1), 3), ...paneSeen(b + 1 - a, s.paned ?? null, floor.open ?? [0, 0, 1]) }; if (s.apart) return own; const g = s.bare; if (!g) return own; return { ...own, uBeam: { value: g.vector }, uBeamC: { value: g.colour } } }
    if (floor.lamps) return { uMirrored: { value: 1 } }
    if (!floor.across || !lampsOnly(s.info.beams)) return {}
    s.ahead ??= merged(s.info.beams, floor.across); return { uFarAt: { value: s.ahead.map((l) => new THREE.Vector4(...l.at, l.wide)) }, uFarTone: { value: s.ahead.map((l) => new THREE.Vector3(...l.tone)) } }
  }
  /** The wall of the great Bell where a floor under a low sky mirrors: on Medium the open air has no mirror of its own and stayed out of every other one, so the sky lay in the oil and the bidri where that wall stands before it, blue by day and pink in the evening. Under any other floor it stays out. */
  walled(open: boolean) {
    if (open && this.wallNew) { this.wallNew = false; this.wallOf?.removeFromParent(); this.wallOf = null; const s = this.suites.find((q) => q.id === WALL && q.state === 'here'), form = s?.places[0]?.shapes.filter(Boolean).at(-1); if (form) { this.wallOf = wallBelow(form, nameOf, LAYER); this.e.scene.add(this.wallOf) } else this.wallNew = true }
    if (this.wallOf) this.wallOf.visible = open
    /* and the bells beside it, as the eye has them: in the floor of Bidri a piece of sky with a straight edge lay where the next bell stands */
    for (const s of this.suites) if (s.state === 'here' && (this.farBell(s) || BELLS.includes(s.id))) for (const p of s.places) for (const m of this.hullsOf(s, p)) if (open && !p.zones.has(get().zone)) m.layers.enable(LAYER); else m.layers.disable(LAYER)
  }
  /** What of a bell is seen from the next one: its light form, or the outside of the whole one where that has no place of its own in a mirror. */
  private hullsOf(s: Suite, p: Place): THREE.Mesh[] { if (!s.far) return p.outer; const last = p.shapes.at(-1), was = this.hulls.get(p); if (was && was.last === last) return was.l; const l: THREE.Mesh[] = []; for (const o of p.shapes) o?.traverse((q) => { if ((q as THREE.Mesh).isMesh) l.push(q as THREE.Mesh) }); this.hulls.set(p, { last, l }); return l }
  private hulls = new WeakMap<Place, { last: THREE.Object3D | undefined; l: THREE.Mesh[] }>()
  private wallOf: THREE.Group | null = null
  private wallNew = false
  /** The height of the polished floor the visitor is over, if there is one here. */
  floorAt(zone: P.ZoneId): Polished | null { for (const s of this.suites) if (!s.of && mirrors(this.e.tier, s.info.polished) && s.state === 'here') for (const p of s.places) if (stands(p) && p.zones.has(zone)) { const f = s.info.polished; this.onPlate = !!f.rides; this.onDeck = s.id === 'outside'; this.floorId = s.id; return f.rides ? { ...f, y: f.y + P.THE_GONG.y, held: f.y } : f } this.onPlate = this.onDeck = false; return null }
  private onPlate = false
  private known = true
  /** The room whose floor mirrored last. */
  private floorId: string | null = null
  /** The room whose floor will mirror in this picture, as `floorAt` finds it once it is known what is drawn. */
  private get floorNow(): string | null { const zone = get().zone; return this.suites.find((s) => !s.of && mirrors(this.e.tier, s.info.polished) && s.state === 'here' && s.places.some((p) => p.zones.has(zone)))?.id ?? null }
  /** What nobody can see from where the visitor stands, looked up in the rooms themselves; null while there is no such table. */
  unseen: Unseen | null = null
  private stale: ReadonlySet<string> = new Set()
  /** Which table holds for which step is said in unseen.json: one may serve several, if it was proved for each. */
  async learn() {
    const file = (TABLES as Partial<Record<Tier, string>>)[this.e.tier]; if (!file) return; const t = new Unseen(await unzipped(file, { signal: this.leave.signal })); if (this.dead) return
    this.stale = new Set(t.changed((id) => stampOf(this.index.rooms[roomOf(id)]))); if (this.stale.size) console.info(`[metal] drawn whole, the table of what is hidden is older: ${[...this.stale].join(' ')}`); this.unseen = t
  }
  private get veil(): Hidden | null { return this.said.of('veil', () => this.veils()) }
  private veils(): Hidden | null {
    const t = this.unseen; if (!t || !this.e.hides || this.grows.size) return null; const { x, y, z } = this.e.camera.position, g = P.THE_GONG, on = g.aboard({ x, y: y - P.EYE, z }); const goes = on && g.state === 'moving'; if (on && !g.still && !goes) return null
    const v = t.hidden(x, y, z, on ? g.y : null, this.floorNow, goes); if (!v) return null; const sees = this.e.sees(get().zone), { sight } = this.e
    return speaks(v.needs, v.looked, (id) => {
      const own = id.replace(/-far$/, ''), both = [own, `${own}-far`].flatMap((k) => this.suites.find((q) => q.id === k) ?? []); if (!both.length) return undefined
      const now = both.find((q) => q.state === 'here'); return { form: now?.id ?? null, old: this.stale.has(now?.id ?? id), in: both.some((s) => s.places.some((p) => this.seen(s, p, sees, sight))) }
    }) ? v : null
  }
  /** Leaves out the parts of a room that are hidden, and says whether that is all of it. */
  private unveil(s: Suite, p: Place): boolean {
    const v = this.veil, t = this.unseen; p.gone = false; if (!t || (!v && !p.parts?.said)) return false
    const key = `${p.shapes.length} ${p.outer.length} ${p.deep?.length ?? 0} ${p.hinges.length} ${p.cells.length}`; let k = p.parts
    if (k?.key !== key) { const l = this.still(s, p).map(({ m, name }) => ({ m, n: t.number(name) })); k = p.parts = { key, list: l, said: null, odd: [] }; for (const q of l) put(q.m, false) }
    if (k.said !== v) { k.said = v; k.odd = []; for (const { m, n } of k.list) { const eye = !!v && n !== undefined && v.eye.has(n), below = !!v && n !== undefined && v.below.has(n); put(m, eye); if (eye !== below) k.odd.push({ m, eye, below }) } }
    /* what turns, opens or swings was looked for in one of its places only: such a room is never left out as a whole */ if (!v || !k.list.length || !!p.folk || [p.hinges, p.gates, p.until, p.shutters, p.rings, p.motion, p.tray].some((l) => l.length)) return false; const rest = t.number(short(`${s.id}|rest`)), all = (l: ReadonlySet<number>) => k.list.every(({ n }) => n !== undefined && l.has(n)) && (rest === undefined || l.has(rest)); if (!all(v.eye)) return false; p.gone = !v.floor || all(v.below); return true
  }
  /** Its parts that neither turn nor open nor come and go by a rule of their own, by their names in the table. All forms of a cell have one name: whichever is drawn, what was seen of one holds for all. */
  still(s: Suite, p: Place): { m: THREE.Mesh; name: string }[] {
    const on = new Set<THREE.Object3D>([...p.hinges, ...p.gates, ...p.until, ...p.shutters, ...p.rings.flatMap((r) => r.nodes)].map((q) => q.node)); for (const o of [...p.tray, ...p.steps]) on.add(o)
    const own = s.info.motion?.parts ?? [], cells = new Map(p.cells.flatMap((c) => (c.id ? c.lists.flat().map((o) => [o, c.id] as const) : []))); return partsOf([...p.shapes, ...p.outer], on).filter((m, i, l) => l.indexOf(m) === i && !own.some((q) => partOf(m, q.part))).map((m) => ({ m, name: cells.has(m) ? short([s.id, p.id, 'cell', cells.get(m)].join('|')) : nameOfPart(s.id, m) }))
  }
  /** Whether a work is hidden: from the eye, or in the floor too. */
  buries(q: { id: string; at: { x: number; y: number; z: number } }): 'eye' | 'all' | null {
    const v = this.veil; if (!v) return null; const { x, y, z } = q.at; let k = NUMBERS.get(q.at); if (!k || k.x !== x || k.y !== y || k.z !== z || k.of !== this.unseen) NUMBERS.set(q.at, (k = { x, y, z, of: this.unseen, n: this.unseen!.number(nameOfWork(q.id, q.at)) }))
    return k.n === undefined || !v.eye.has(k.n) ? null : !v.floor || v.below.has(k.n) ? 'all' : 'eye'
  }
  private onDeck = false
  /** Whether the floor under the visitor mirrors a work. The floor of the open air mirrors it only together with its room: else it would float there without its walls. What stands in the open air itself stays, and so does all in the floors of the rooms. */
  reflects(slot: P.Slot) { if (!this.onDeck) return true; const p = this.bySpace.get(slot.room), s = p && this.suites.find((q) => q.places.includes(p)); return !s || s.id === 'outside' || reflected(this.e.tier, s.info.polished) }
  private lent: (() => void)[] = []
  private awake(s: Suite, p: Place, local: THREE.Vector3, zone: boolean, dt: number, calm: boolean) {
    const w = p.wake!, axis = s.info.hull?.axis ?? [0, 0], x = zone ? local.x - axis[0] : 1e3, z = zone ? local.z - axis[1] : 1e3, pace = dt > 0 ? Math.hypot(x - w.x, z - w.z) / dt : 0; w.x = x; w.z = z
    const q = w.m.step(x, z, pace, dt, calm); if (q) { (w.u.uMoment.value as THREE.Vector4).set(q.time, q.strength, q.from, q.glow); tell({ k: 'wake', loud: q.tone }) }
  }
  /** What trembles gets a program of its own, but only where the visitor will see it: not on the smallest step of quality and not for somebody who asked for stillness. */
  private shaken(s: Suite, p: Place, m: THREE.Mesh) {
    if (this.e.tier === 'low' || get().still || (s.info.moves?.[named(m)] ?? s.info.moves?.[named(m.parent)]) !== 'tremble') return null
    const g = m.geometry, b = g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!), top = b.clone().applyMatrix4(m.matrixWorld).max.y; p.shake ??= { uTime: { value: 0 }, uHang: { value: new THREE.Vector3(s.info.hull?.axis[0] ?? 0, s.info.hull?.axis[1] ?? 0, top) }, uVisitor: { value: new THREE.Vector4(0, -1e3, 0, 0) } }; p.shake.uHang.value.z = Math.max(p.shake.uHang.value.z, top)
    if (!m.userData.wider) { m.userData.wider = true; if (!g.boundingSphere) g.computeBoundingSphere(); g.boundingSphere = g.boundingSphere!.clone(); g.boundingSphere.radius += 0.12 / Math.max(1e-6, m.matrixWorld.getMaxScaleOnAxis()) }
    return p.shake
  }
  private measure(s: Suite, scenes: readonly THREE.Object3D[], near: number, own: Map<string, Picture[]>) {
    const v = [0, 1, 2].map(() => new THREE.Vector3()), t = [0, 1, 2].map(() => new THREE.Vector2()), c = new THREE.Vector3(), cells = new Map<string, Map<string, V3>>(); let area = 0, flat = 0
    const grain = (s.grain = Math.max(0.625, s.box.isEmpty() ? 0 : s.box.getSize(new THREE.Vector3()).length() / 240)); const pieces = scenes.map((o) => { const list: THREE.Mesh[] = []; o.traverse((n) => { if ((n as THREE.Mesh).isMesh) list.push(n as THREE.Mesh) }); return list }), farther = new Set(onlyFarther(pieces, near, nameOf)); [...pieces[near], ...farther].forEach((m) => {
      const g = m.geometry, a = g.getAttribute('position'), l = farther.has(m) ? undefined : g.getAttribute('uv1'), ix = g.getIndex(), name = nameOf(m), mine = cells.get(name) ?? new Map<string, V3>(); cells.set(name, mine); const count = ix ? ix.count : a.count
      const put = (p: THREE.Vector3) => { const k = `${Math.round(p.x / grain)},${Math.round(p.y / grain)},${Math.round(p.z / grain)}`; if (!mine.has(k)) mine.set(k, [p.x, p.y, p.z]) }
      for (let i = 0; i < count; i += 3) {
        for (let k = 0; k < 3; k++) { const j = ix ? ix.getX(i + k) : i + k; v[k].fromBufferAttribute(a as THREE.BufferAttribute, j).applyMatrix4(m.matrixWorld); if (l) t[k].fromBufferAttribute(l as THREE.BufferAttribute, j) }
        const e1 = v[1].clone().sub(v[0]), e2 = v[2].clone().sub(v[0]); if (!farther.has(m)) area += e1.clone().cross(e2).length() / 2; if (l) flat += Math.abs((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[2].x - t[0].x) * (t[1].y - t[0].y)) / 2
        const n0 = Math.min(40, Math.ceil(Math.max(e1.length(), e2.length(), v[1].distanceTo(v[2])) / (grain * 0.96))); for (let x = 0; x <= n0; x++) for (let y = 0; x + y <= n0; y++) put(c.copy(v[0]).addScaledVector(e1, x / n0).addScaledVector(e2, y / n0))
      }
    })
    s.lightMetres = Math.sqrt(area / Math.max(flat, 1e-6)); s.points = [...cells].map(([name, m]) => ({ colour: own.get(name) ?? [], metres: this.index.skins[s.info.skins[name]]?.metres ?? [1, 1], at: Float32Array.from([...m.values()].flat()), door: s.info.door?.[name] ?? 1e9 }))
  }
  private hang(s: Suite, p: Place, shapes: readonly THREE.Object3D[] = p.shapes) {
    for (const shape of shapes) for (const [name, how] of Object.entries(s.info.moves ?? {})) {
      let node: THREE.Object3D | null = null; shape.traverse((n) => { if (!node && named(n) === name) node = n }); node = node as THREE.Object3D | null; if (!node) continue; const base = node.matrix.clone()
      if (typeof how === 'object') p.hinges.push({ node, base, at: new THREE.Vector3(...how.at), axis: new THREE.Vector3(...how.axis).normalize(), turn: how.degrees * RAD, door: /door/.test(name), waits: how.waits ?? null, open: 0, world: new THREE.Vector3(...how.at).applyMatrix4(p.turn) })
      else if (how === 'gong-gate') p.gates.push({ node, base, id: null, sunk: -1 }); else if (how.startsWith('gate:')) p.gates.push({ node, base, id: how.slice(5), sunk: -1 }); else if (how === GONG && !p.rides) p.tray.push(node); else if (how.startsWith('until:')) { const own = node; p.until.push({ node, id: how.slice(6), cell: p.cells.find((c) => c.lists.some((l) => l.includes(own))) ?? null }) } else if (how.startsWith('shut:')) { const own = node; p.shutters.push({ node, hall: hallOf(how.slice(5), name), cell: p.cells.find((c) => c.lists.some((l) => l.includes(own))) ?? null }) }
    }
  }
  /** Puts the pieces of one form, the place `k` in the list, into the cells they belong to. */
  private fill(s: Suite, p: Place, cells: Map<string, Cell>, k: number, o: THREE.Object3D) {
    const own = s.info.lists!, v = new THREE.Box3(); o.visible = true
    o.traverse((n) => { const m = n as THREE.Mesh; if (!m.isMesh) return; const id = cellIn(named(m.parent), named(m), s.info.turns); let c = cells.get(id); if (!c) cells.set(id, (c = { id, from: wallsFrom(s.id, id, metresOf(id, own)), lists: p.shapes.map(() => []), box: new THREE.Box3(), at: -1, ring: null })); m.visible = false; c.lists[k].push(m); if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); c.box!.union(v.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().copy(p.root.matrixWorld).invert().multiply(m.matrixWorld))) })
  }
  private sort(s: Suite, p: Place, lists: { from: number }[]) {
    const own = s.info.lists; if (!own) { p.cells = [{ id: '', from: lists.map((l) => l.from), lists: p.shapes.map((o) => [o]), box: null, at: -1, ring: null }]; return }
    const cells = new Map<string, Cell>()
    for (const [k, o] of p.shapes.entries()) this.fill(s, p, cells, k, o)
    for (const [id, ring] of Object.entries(s.info.turns ?? {})) { const c = cells.get(id); if (!c) continue; c.ring = { ring, swing: swingOf(ring), nodes: c.lists.flat().map((node) => ({ node, base: node.matrixWorld.clone() })), way: new THREE.Matrix4(), back: new THREE.Matrix4(), at: ring.start, along: alongOf(c.lists.find((l) => l.length) ?? [], new THREE.Matrix4().copy(p.root.matrixWorld).invert()) }; p.rings.push(c.ring) }
    lay(s.id, cells.values(), named)
    p.named = cells; p.cells = [...cells.values()]
  }
  private swing(p: Place, dt: number) {
    const { still } = get(), now = Date.now() / 1000
    for (const r of p.rings) {
      const a = r.swing.step(now, dt, still); if (Math.abs(a - r.at) < 1e-5) continue; r.at = a; const [x, y, z] = r.ring.at
      r.way.makeRotationAxis(new THREE.Vector3(...r.ring.axis).normalize(), (a - r.ring.start) * RAD).premultiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)); r.back.copy(r.way).invert()
      const world = new THREE.Matrix4().copy(p.root.matrixWorld).multiply(r.way).multiply(new THREE.Matrix4().copy(p.root.matrixWorld).invert()); for (const { node, base } of r.nodes) { node.matrix.copy(world).multiply(base).premultiply(new THREE.Matrix4().copy(node.parent!.matrixWorld).invert()); node.updateMatrixWorld(true) }
    }
  }
  /** `fresh`: the core of the great bell stood before the place until now. */
  private pick(s: Suite, p: Place, fresh = false) {
    const far = reach(this.e.post.scene.height || 720, this.e.camera.fov), eye = this.e.camera.position.clone().applyMatrix4(p.light.uFrame.value as THREE.Matrix4), q = new THREE.Vector3()
    const low = get().zone === GONG && s.info.covers.includes('shaft') && s.box.max.y < P.THE_GONG.y + UNDER /* whoever stands on the gong sees of the storeys under it no more than the slit round its edge */
    const over = s.info.above !== undefined && eye.y > s.info.above
    for (const c of p.cells) { const k = standing(c.id === 'fire' && this.inside ? -2 : over || low || (p.hid && !p.veiled) ? c.from.length - 1 : choose(c.from, c.ring ? nearestOf(c.ring.along, q.copy(eye).applyMatrix4(c.ring.back)) : c.box ? c.box.distanceToPoint(eye) : s.info.alone && !p.covers.includes(this.home) ? besideIt(c.from, this.away(s, p), far) : this.away(s, p), fresh ? -1 : Math.max(-1, c.at), far), s.late); if (k === c.at) continue; c.at = k; c.lists.forEach((l, i) => l.forEach((o) => { o.visible = i === k })) }
  }

  /** Whether a room on its way still waits for a picture. The light form of a bell takes the first size that comes, which is as fine as it asks for: the bell itself may want the same picture finer, and that is no reason to wait. */
  private waitsFor(s: Suite, p: Picture) { return !p.failed && (this.farBell(s) ? p.top > 90 : p.short) }
  private awaited: ReadonlyMap<string, ReadonlySet<string>> = new Map()
  /** A room that others stand in for takes their place only with its pictures. Meanwhile other rooms may come, and under the cover, where rooms come side by side, it waits for none of them. Who goes down into it ends the waiting. */
  private async whole(s: Suite) {
    const patience = new Patience(), here = (p: Picture) => usable(p) || without.has(p.url), waits = () => !this.dead && !under(s.info.above, this.e.camera.position.y) && !s.pictures.every(here) && !patience.ended(true, s.id, s.pictures.filter(here).length, lastByte(), performance.now()); if (!this.awaited.has(s.id) || !waits()) return
    this.count--; try { do { while (waits()) await new Promise((r) => setTimeout(r, 100)); while (this.count && !this.dead && !this.e.hidden) await new Promise((r) => setTimeout(r, 25)) } while (waits()) } finally { this.count++ }
  }
  /** The next turn of a piece of work: with the next picture of the screen, or at once while nothing is seen. */
  /** The next step in setting up a room comes with the next picture. A room somebody waits for goes first, and the others stand still until it is ready. */
  private async turn(s: Suite) { s.steps = (s.steps ?? 0) + 1; if (this.e.hidden) return rest(); do await picture(); while (!this.dead && !this.e.hidden && ((l) => l.length > 0 && !l.includes(s))(this.setting)) }
  /** When it was last looked for what to fetch next: once in so many pictures, but on a slow machine these take minutes, so at least once in ASKS ms. */
  private askedAt = 0
  get diary() { return DIARY }
  private async bring(s: Suite) {
    s.state = 'coming'; s.since = performance.now(); const stop = (s.stop = new AbortController()); this.count++; const page = { id: s.id, at: [] as [string, number][] }, mark = (step: string) => { if (step !== 'asked') s.steps = (s.steps ?? 0) + 1; s.made = step === 'asked' ? 0 : Math.max(s.made ?? 0, (MADE as Record<string, number>)[step] ?? 0); page.at.push([step, Math.round(performance.now())]) }; mark('asked'); DIARY.push(page); if (DIARY.length > 40) DIARY.shift()
    try {
      const list = s.info.flames ? this.spare(s.info.flames.file, bytes(s.info.flames.file, { signal: this.leave.signal }).then((b) => new Float32Array(b))) : null, lists = listsOf(s.info), late = laterOf(lists); s.got = 0; s.late = late; const scenes = await Promise.all(lists.map((_, k) => (k === late ? Promise.resolve(new THREE.Group()) : this.form(lists, k, stop.signal)).then((o) => { s.got++; return o }))), scene = scenes[askedOf(s.info, late)], names = new Set<string>(); s.stop = null; if (this.dead) return
      for (const o of scenes) { relight(s.id, o, named); ceiling(s.id, o) }
      const folk = s.info.crowd ? await this.spare(s.info.crowd.file, this.shape(s.info.crowd.file)) : null; if (this.dead) return; s.solid = bytesOf(...scenes, folk); let skin = ''; folk?.traverse((n) => { if ((n as THREE.Mesh).isMesh) skin = nameOf(n as THREE.Mesh) })
      for (const o of scenes) o.traverse((n) => { if ((n as THREE.Mesh).isMesh) names.add(nameOf(n as THREE.Mesh)) })
      mark('shapes'); const covers = new Map<string, Cover>(), own = new Map<string, Picture[]>(); for (const n of names) { const c = this.cover(s, n); covers.set(n, c.cover); own.set(n, c.own) }
      for (const q of BESIDE.steps) if (s.info.stands?.[q.stand] && s.info.skins[q.skin] && !covers.has(q.skin)) { const c = this.cover(s, q.skin); covers.set(q.skin, c.cover); own.set(q.skin, c.own) }
      for (const [of, wears] of wornBy(s.info.outer)) { if (s.info.skins[wears] && !covers.has(wears)) { const c = this.cover(s, wears); covers.set(wears, c.cover); own.set(wears, c.own) } if (of !== wears) own.set(of, [...(own.get(of) ?? []), ...(own.get(wears) ?? [])]) }
      { const o = s.info.outer; s.broad = new Set((!o || 'all' in o ? [] : [o.wears, o.walls?.wears ?? '']).flatMap((n) => (covers.get(n)?.colour ? [own.get(n)![0]] : []))) }
      const worn = folk ? this.cover(s, skin) : null
      if (s.info.sky) s.sky = this.picture(s, s.info.sky.file, 'cap'); if (s.info.light) s.light = this.picture(s, s.info.light, 'light'); const cubes = (s.info.captures ?? []).map((c) => this.picture(s, c.file, 'cap'))
      await rest(); this.measure(s, scenes, scenes.indexOf(scene), own); if (s.box.isEmpty()) s.box.setFromObject(scene); if (worn) s.points.push({ colour: worn.own, metres: worn.cover.metres, at: Float32Array.from(s.info.crowd!.people.flatMap((p) => [p.at[0], p.at[1] + 1.2, p.at[2]])), door: 1e9 }); await rest()
      const unsorted = (list && (await list)) || flamesOf(s.info.lamps ?? []), sorted = s.info.alone ? lampsFirst(unsorted) : null, fire = sorted?.list ?? unsorted
      if (s.info.beams?.length) { const few = lampsOnly(s.info.beams), whole = !few && !!s.info.apart && this.e.lone, file = whole && s.info.named ? await this.spare(s.info.named, unzipped(s.info.named, { signal: this.leave.signal }).then(namesFrom)) : null, one = whole ? apartOf(s.info.beams, s.box, file) : null, g = few ? lampsOf(s.info.beams, s.box) : await gridSliced(rest, () => this.dead, () => !this.e.unseen, s.info.beams, s.box, undefined, whole, one?.seen); if (!g) return; s.grids.push(g); if (one) s.apart = one; if (s.info.polished?.seen) s.paned = await this.spare(s.info.polished.seen, unzipped(s.info.polished.seen, { signal: this.leave.signal }).then((b) => new Uint8Array(b))); if (one && s.info.shades) { s.shades = {}; for (const [skin, q] of Object.entries(s.info.shades)) { const b = await this.spare(q.file, unzipped(q.file, { signal: this.leave.signal })); if (!b) continue; const t = new THREE.DataArrayTexture(new Uint8Array(b), q.size, q.tall ?? q.size, q.layers); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; s.shades[skin] = { uShade: { value: t }, uShadeAt: { value: new THREE.Vector4(q.box[0], q.box[1], 1 / (q.box[2] - q.box[0]), 1 / (q.box[3] - q.box[1])) }, uShadeOf: { value: [0, 4].map((o) => new THREE.Vector4(...[0, 1, 2, 3].map((m) => q.beams[o + m] ?? -1))) } } } } for (const p of s.places) Object.assign(p.light, { ...(one && { uWho: { value: one.who }, uApart: APART, uLamps: { value: one.list } }), uBeam: { value: g.vector }, uBeamC: { value: g.colour }, uLow: { value: g.low }, uPer: { value: g.per }, uCalm: { value: calmOf(!!s.info.apart, whole) }, uWide: { value: opposed(s.id) ? 1 : 0 }, ...(few && { uFew: { value: 1 } }) }); await rest() }
      if (this.e.tier === 'medium' && !s.apart && PAIRS[s.id]) { const value = pairsOf(s.id, s.info.beams ?? []); if (value) s.pairs = { skins: PAIRS[s.id].skins, light: { uPair: { value: 1 }, uLamps: { value } } } }
      { const q = mirrors(this.e.tier, s.info.polished) ? s.info.polished.panes : undefined; if (q && s.info.beams && !s.apart) { const g = await gridSliced(rest, () => this.dead, () => !this.e.unseen, s.info.beams.filter((_, i) => i < q[0] || i > q[1]), s.box); if (!g) return; s.grids.push(g); s.bare = g } }
      const small = smallFlames(fire); if (small.length) { const g = nearOf(small); s.grids.push(g); for (const p of s.places) Object.assign(p.light, { uNear: { value: g.vector }, uNearLow: { value: g.low }, uNearPer: { value: g.per }, uNearTone: { value: g.tone } }); await rest() }
      const rows = s.id === 'lamp' ? rowsOfHalf() : null; if (rows) { const l = await rowsLight(rows, rest); if (this.dead) return; s.grids.push({ vector: l.uRows.value, colour: l.uRowsWall.value } as never); for (const p of s.places) Object.assign(p.light, l); await rest() }
      mark('lamps'); const all = new Map<Place, Map<string, THREE.RawShaderMaterial>>()
      for (const p of s.places) {
        const made = new Map<string, THREE.RawShaderMaterial>(); all.set(p, made); p.cubes = cubes; p.shapes = scenes.map((o) => this.dress(s, p, o, covers, made)); this.sort(s, p, lists)
        const moves = s.info.motion; if (moves?.parts?.length) { p.motion = [new Motion(moves.parts, p.shapes, partOf)]; if (p.motion[0].missing.length) console.warn('[metal] nothing is called', s.id, p.motion[0].missing) } if (moves?.sparks?.length && !get().still) { p.sparks = this.embers.rise(sparksWith(s.id, moves.sparks), p.id); p.root.add(p.sparks); p.sparks.updateMatrixWorld(true) }
        { const m = thrownIn(s.id)?.shafts(this.given(p)); if (m) { p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true) } }
        const floor = mirrors(this.e.tier, s.info.polished) ? s.info.polished : null, shown = this.e.tier !== 'high' ? floor?.panes : undefined, wide = floor?.lamps ? wideOf(s.info.beams ?? []) : shown ? (s.info.beams ?? []).slice(shown[0], shown[1] + 1) : []; if (wide.length) { const m = panesShown(wide, this.given(p)); p.steps.push(m); p.root.add(m); m.updateMatrixWorld(true) }
        if (fire.length) { p.flames = this.flames.light(fire, p.id, s.id === 'outside', s.info.expose); if (sorted && sorted.within < fire.length / 4) p.lampsIn = [sorted.within, fire.length / 4]; p.flames.visible = false; if (s.info.covers.includes('shaft')) p.flames.traverse((n) => n.layers.enable(RIDES)); else if (mirrors(this.e.tier, s.info.polished) && !s.info.polished.rides) p.flames.traverse((n) => n.layers.enable(LAYER)); p.root.add(p.flames); p.flames.updateMatrixWorld(true) } const cased = Object.keys(s.info.stands ?? {}).map((k) => P.SLOT_BY_ID[k]).filter((q) => q?.case && p.covers.includes(q.room)); if (cased.length) { p.glass = new Glass(cased, p.turn, this.given(p), p.light); p.root.add(p.glass.mesh); p.glass.mesh.updateMatrixWorld(true) } await this.step(s, p, covers); this.hall(s, p, covers); this.close(s, p, covers); this.hang(s, p)
        if (rows) for (const hall of [1, -1] as const) { const lamps = mirrored(rows, [hall]), mirror = mirrors(this.e.tier, s.info.polished), u = this.given(p), f = this.flames.light(flamesOfRows(lamps), `${p.id} rows`, false, s.info.expose), d = doubled(s.id, f); if (mirror) f.layers.enable(LAYER); const walls = wallsOf(lamps); for (const o of [...walls.flatMap((l) => (mirror ? [rowsMesh(l, u, p.light, 24)] : [rowsMesh(l, u, p.light, isHigh(l) ? 10 : 18, true), rowsUnder(l, u, p.light)])), ...(mirror ? [] : [rowsNear(walls, u, p.light)])]) { if (mirror) o.layers.enable(LAYER); p.steps.push(o); p.root.add(o); o.updateMatrixWorld(true) } for (const o of d ? [f, d] : [f]) { p.flames?.add(o); o.updateMatrixWorld(true) } }
        { const f = p.flames && doubled(s.id, p.flames); if (f) { p.flames!.add(f); f.updateMatrixWorld(true) } }
        { const at = SANDS[s.id], l = at ? pairAt(s.info.beams ?? [], at.at[0], at.y + 0.02, at.at[1]) : [], v = (q?: readonly number[]) => new THREE.Vector3(...((q ?? [0, 0, 0]) as V3)), sand = at && sandOf(s.id, this.given(p), p.light, { key: v(l[0]?.light), keyFrom: v(l[0]?.from ?? [0, 1, 0]), rim: v(l[1]?.light), rimFrom: v(l[1]?.from ?? [0, 1, 0]) }, this.e.tier === 'low' ? (P.PLAN.rooms.find((q) => q.id === s.id)?.p as [number, number][]) ?? null : null); if (sand) { p.root.add(sand); sand.updateMatrixWorld(true) } }
        if (folk && worn && s.info.crowd) { p.folk = new Folk(folk, s.info.crowd, roomMaterial(this.given(p), this.lit(s, p, skin), { value: this.pictures.blank.light }, worn.cover, { value: this.pictures.whole }, null, null, { uFade: { value: new THREE.Vector2(...s.info.crowd.fade) } }), named); p.root.add(p.folk.root); if (mirrors(this.e.tier, s.info.polished)) p.folk.root.traverse((o) => { if (o.name !== 'folk feet') o.layers.enable(LAYER) }) }
        { const j = jointOf(p.tray); if (j) { p.steps.push(j); p.root.add(j); j.matrix.copy(p.root.matrixWorld).invert(); j.updateMatrixWorld(true); p.tray.push(j) } }
        p.under = turnedOver(s.id, p.root, this.e.tier === 'low')
        { const m = shineOf(s.id, p.root, this.e.tier === 'low'); if (m) { p.root.add(m); m.updateMatrixWorld(true); p.steps.push(m) } }
        p.deep = [...(p.deep ?? []).filter((d) => d.parent), ...depthFirst(p.root, this.e.tier === 'high')]; if (p.waves) p.root.add(p.waves.early)
      }
      for (const o of scenes) o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) (m.material as THREE.Material).dispose() })
      mark('dressed'); this.aim(); if (s.id === GONG) this.reflect(); for (let i = 0; i < 4800 && !this.dead && (s.pictures.some((p) => this.waitsFor(s, p)) || (s.id === GONG && this.unmirrored)); i++) { await new Promise((r) => setTimeout(r, 25)); this.pictures.quick = this.e.unseen; this.pictures.stream(8) }
      mark('pictures'); await this.whole(s); if (this.dead) return; mark('place')
      const kinds = new Set<string>(), step = (from: number, part: number) => { s.made = Math.max(s.made ?? 0, from + part) }; for (const p of s.places) p.root.traverse((n) => { const m = (n as THREE.Mesh).isMesh ? (n as THREE.Mesh).material : null; for (const q of Array.isArray(m) ? m : m ? [m] : []) kinds.add(recipe(q)) }); let made = 0
      this.lend(); for (const p of s.places) await oneByOne(patient(this.e.gl), p.root, this.e.camera, this.e.scene, () => { made += this.e.hidden ? 8 : 1; step(MADE.dressed, (MADE.programs - MADE.dressed) * Math.min(1, made / Math.max(1, kinds.size))); return this.turn(s) }, () => this.dead, recipe, () => this.e.hidden); if (this.dead) return
      mark('programs'); const drawn = this.e.fresh(s.places.map((p) => p.root)); for (const [i, m] of drawn.entries()) { this.lend(); this.e.drawOnce(m); step(MADE.programs, (1 - MADE.programs) * ((i + 1) / drawn.length)); await this.turn(s); if (this.dead) return }
      mark('here'); s.state = 'here'; s.gave = false; came(s.id); s.freed = 0; s.seen = performance.now(); for (const p of s.places) this.stands(s, p, true); if (late > 0) void this.follow(s, lists[late].file, late, covers, all)
    } catch (x) { if (stop.signal.aborted) { this.clear(s); return } if (!this.dead) { console.warn('[metal] room not here', s.id, x); s.gave = fell(s.id, x) } this.clear(s); s.lost = goneFor(x) ? Infinity : performance.now() } finally { this.count-- }
  }
  /** The middle form of a room comes after its door has opened. Until it is there the near one stands in its place, so nobody sees less than there should be; if it never comes, that stays so. It lets rooms go first that are still on their way. */
  private async follow(s: Suite, file: string, k: number, covers: Map<string, Cover>, all: ReadonlyMap<Place, Map<string, THREE.RawShaderMaterial>>) {
    const own = s.places.map((p) => p.shapes), gone = () => this.dead || s.state !== 'here' || s.places.some((p, i) => p.shapes !== own[i]), pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
    for (let tries = 0; tries < 4 && !gone(); tries++) {
      while (this.count && !gone()) await pause(100)
      if (gone()) return; const from = await this.shape(file).catch((x) => { console.warn('[metal] middle form not here', s.id, x); return null }); if (!from) { await pause(15000); continue }
      const parts: THREE.Mesh[] = []; from.traverse((n) => { if ((n as THREE.Mesh).isMesh) parts.push(n as THREE.Mesh) }); if (gone()) { for (const m of parts) m.geometry.dispose(); return }
      for (const m of parts) if (!covers.has(nameOf(m))) covers.set(nameOf(m), this.cover(s, nameOf(m)).cover)
      s.solid += bytesOf(from); for (const p of s.places) { p.shapes[k].removeFromParent(); p.shapes[k] = this.dress(s, p, from, covers, all.get(p)!) }
      for (const m of parts) (m.material as THREE.Material).dispose()
      for (const p of s.places) await oneByOne(patient(this.e.gl), p.shapes[k], this.e.camera, this.e.scene, picture, gone, recipe); if (gone()) return
      for (const m of this.e.fresh(s.places.map((p) => p.shapes[k]))) { this.lend(); this.e.drawOnce(m); await picture(); if (gone()) return }
      for (const p of s.places) this.join(s, p, k); s.late = -1; return
    }
    if (!gone()) { s.near = true; goOn(file, 'the near form stays in its place') }
  }
  /** A form that came later takes part in all that the others do: cells, rings, moving pieces, doors and gates. */
  private join(s: Suite, p: Place, k: number) {
    const o = p.shapes[k], doors = [...p.hinges]
    if (s.info.lists && p.named) { this.fill(s, p, p.named, k, o); p.cells = [...p.named.values()]; for (const c of p.cells) if (c.ring) { c.ring.nodes.push(...c.lists[k].map((node) => ({ node, base: node.matrixWorld.clone() }))); c.ring.at = NaN } } else p.cells[0].lists[k] = [o]
    if (s.info.motion?.parts?.length) p.motion.push(new Motion(s.info.motion.parts, [o], partOf))
    this.hang(s, p, [o]); for (const h of p.hinges.slice(doors.length)) { const as = doors.find((d) => d.at.distanceTo(h.at) < 1e-3 && d.turn === h.turn); if (as) h.open = as.open > 0.5 ? as.open - 1e-3 : as.open + 1e-3 }
    p.under = [...(p.under ?? []).filter((d) => d.parent), ...turnedOver(s.id, o, this.e.tier === 'low')]
    p.deep = [...(p.deep ?? []).filter((d) => d.parent), ...depthFirst(o, this.e.tier === 'high')]
  }
  /** Whether every room that is here has all its forms. */
  get entire() { return this.suites.every((s) => s.state !== 'here' || s.late < 0 || !!s.near) }
  /** A true room takes the place of what stood in for it, or gives it back. Of the shaft only as high as the room reaches. */
  private stands(s: Suite, p: Place, on: boolean) {
    const pair = s.far ?? this.suites.find((q) => q.far === s); if (pair) { const own = s.far ?? s; if (!inShaft(own)) { this.e.plain?.cover(own.places[s.places.indexOf(p)].covers, on || pair.state === 'here'); return } this.e.plain?.storey(own.id, own.box.min.y, own.box.max.y, on || pair.state === 'here'); return }
    const tall = p.covers.includes(TUBE) && !s.box.isEmpty(), l = tall ? p.covers.filter((c) => c !== TUBE) : p.covers; if (l.length) this.e.plain?.cover(l, on); if (tall) this.e.plain?.storey(s.id, s.box.min.y, s.box.max.y, on)
  }
  private clear(s: Suite) {
    if (s.id === WALL) { this.wallOf?.removeFromParent(); this.wallOf = null; this.wallNew = false }
    const shapes = new Set<THREE.BufferGeometry>(), stuffs = new Set<THREE.Material>()
    for (const p of s.places) {
      for (const o of p.root.children.filter((q) => q.name.startsWith('sand '))) { o.removeFromParent(); for (const m of o.children) (m as THREE.Mesh).geometry.dispose() }
      p.waves?.dispose(); p.waves = null; for (const o of p.shapes) { o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { shapes.add(m.geometry); stuffs.add(m.material as THREE.Material) } }); o.removeFromParent() }
      p.others.clear(); p.glass?.dispose(); p.glass = null; for (const m of p.steps) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose() } p.steps = []; if (p.flames) { p.flames.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); p.flames.removeFromParent() } if (p.sparks) { p.sparks.geometry.dispose(); p.sparks.removeFromParent() } p.folk?.dispose(); p.folk = null; p.flames = p.sparks = p.shake = p.wake = null; p.motion = []; p.air.rest(); p.coals = []; p.deep = p.under = undefined; p.shapes = []; p.cells = []; p.named = undefined; p.rings = []; p.outer = []; p.through = p.lampsIn = p.blades = undefined; p.hinges = []; p.tray = []; p.until = []; p.shutters = []; p.gates = []; p.cubes = []; p.called = 0; p.open = false; p.root.visible = false; for (const k of ['uBeam', 'uBeamC', 'uLow', 'uPer', 'uNear', 'uNearLow', 'uNearPer', 'uNearTone']) delete p.light[k]
      p.light.uCap.value = this.cubes.in; if (p.light.uCap2) p.light.uCap2.value = this.cubes.in; if (p.light.uCap3) p.light.uCap3.value = this.cubes.in
    }
    for (const g of shapes) g.dispose(); for (const m of stuffs) m.dispose(); for (const g of s.grids) { g.vector.dispose(); g.colour.dispose() } s.grids = []; s.bare = undefined; s.apart?.who.dispose(); s.apart?.list.dispose(); s.apart = undefined; s.pairs?.light.uLamps.value.dispose(); s.pairs = undefined; for (const q of Object.values(s.shades ?? {})) q.uShade.value.dispose(); s.shades = undefined; for (const p of s.pictures) this.pictures.give(p); s.pictures = []; s.light = null; s.sky = null; s.points = []; s.solid = 0; s.late = -1; s.near = false; s.state = 'away'; renew()
  }

  /** Sizes in reserve for the pictures of rooms and works: 0 is what the middle of the screen needs, 1 what its corners need as well. The checks set it so high that all are here in full. */
  reserve = SPARE
  /** A phone, or a machine with little memory. */
  readonly small = typeof navigator !== 'undefined' && typeof matchMedia !== 'undefined' && isSmall({ memory: (navigator as { deviceMemory?: number }).deviceMemory, coarse: matchMedia('(pointer: coarse)').matches, short: Math.min(screen.width, screen.height) })
  /** The most that is held, bytes. What is in sight comes even above it. */
  get most() { const m = HOLD[this.e.tier]; return (this.small ? Math.min(m, SMALL) : m) * MB }
  private now = 0
  private roomy = 1
  /** Where the visitor stood when the reserve was given up. */
  private sparse: THREE.Vector3 | null = null
  private wasAt = { p: new THREE.Vector3(), t: 0 }
  /** Which way the visitor walks and how fast, metres a second. */
  private going = new THREE.Vector3()
  /** In how many seconds the visitor walks into a room; never on a ride or under the cover. */
  private enters(s: Suite) {
    if (this.atDoor(s) || (!this.e.hidden && !s.far && !!this.doors.asks && s.places.some((p) => p.covers.includes(this.doors.asks)))) return 0 // whoever stands before its closed door is as good as in it
    if (this.way || this.e.hidden || s.far || s.of || s.id === 'outside' || inShaft(s) || s.box.isEmpty()) return Infinity; const speed = this.going.length(); if (!speed) return Infinity
    return Math.min(...s.places.map((p) => { const m = p.light.uFrame.value as THREE.Matrix4, eye = this.e.camera.position.clone().applyMatrix4(m), to = s.box.clampPoint(eye, new THREE.Vector3()).sub(eye), away = to.length(); return away < 0.01 ? 0 : entersIn(away, speed, to.dot(this.going.clone().transformDirection(m)) / away) }))
  }
  /** What a picture has to be fine enough for: sizes in reserve, and how much nearer the visitor may be before the next one is here. */
  need = { spare: 0, lead: 0, works: 0 }
  private pace() {
    const c = this.e.camera, now = performance.now(), dt = (now - this.wasAt.t) / 1000; if (dt > 0.05) { this.need.lead = leadOf(dt > 2 ? 0 : this.wasAt.p.distanceTo(c.position) / dt); this.going.copy(c.position).sub(this.wasAt.p).multiplyScalar(dt > 2 ? 0 : 1 / dt); this.wasAt.p.copy(c.position); this.wasAt.t = now }
    const whole = this.reserve[this.e.tier], had = this.roomy > 0, r = (this.roomy = reserveOf(whole, this.small || this.e.tier === 'low', this.now, this.most, had, this.gone(this.sparse))), corner = cornerOf(c.fov, c.aspect); if (had && r <= 0) this.sparse = c.position.clone(); this.need.spare = r * corner; this.need.works = (whole === 0 ? 1 : whole) * corner // a work is looked at more closely than a wall: it has the reserve on every quality
  }
  /** Whether the visitor has gone some way from a place where something was given up. */
  private gone(from: THREE.Vector3 | null | undefined) { return !from || from.distanceTo(this.e.camera.position) > ANEW }
  /** The light forms on their way that keep the gate closed before which somebody stands: their first skins go before all else. */
  private holding(): Suite[] { if (this.way || this.e.hidden) return []; const id = this.doors?.storey?.(this.e.camera.position); if (!id) return []; const l = this.keepsShut(id); return l.filter((s) => s.state === 'coming' && (!!s.far || !l.some((q) => q.far === s))) }
  /** Whose pictures are waited for. Only the first room on the way goes before what is too coarse beside the visitor: when it is here, the one behind it waits its turn, or the floor at one's feet would stay blurred meanwhile. The light forms of the bells are waited for wherever they are: among what nobody sees yet they stood in the queue for twenty seconds behind all that a walk asks for. */
  /** The hall somebody is set down in under the cover, by the plan and not by its box: beside it lie others of the same zone. */
  /** Whether this file is of a room the visitor waits for where they are now: set down in it, on the way to it with the gong, or before its gate. */
  private waitedFor(u: string) {
    const at = get().zone, t = performance.now(), was = this.waited_; if (was && was.at === at && t - was.t < 250) return was.files.has(u) /* every file in the row asks this each time a place is free: reckoned anew for each, it stood in the way of the picture */
    const files = new Set(moment(() => this.suites.filter((s) => s.state !== 'here' && (this.needed(s, at, this.e.sight) || this.ownHall(s) || this.gateNext(s) || this.onWay(s) || this.bound(s))).flatMap((s) => listsOf(s.info).map((l) => l.file)))); this.waited_ = { at, t, files }; return files.has(u)
  }
  private waited_: { at: P.ZoneId; t: number; files: ReadonlySet<string> } | null = null
  private ownHall(s: Suite) { return this.covered && !this.way && !s.far && !s.of && s.places.some((p) => p.zones.has(get().zone) && p.covers.some((c) => this.standing.includes(c))) }
  /** Whether a room that somebody waits for just now, under the cover, in the dark or before its closed door, is still to come. Then all works are fetched behind everything else: 251 of them went before the hall one had jumped into. */
  get hallFirst() { return this.said.of('hallFirst', () => { const at = get().zone, dim = this.dim, sight = this.e.sight ?? null; return this.suites.some((s) => s.state !== 'here' && !s.gave && (this.ownHall(s) || (dim ? this.needed(s, at, sight) : !this.covered && this.atDoor(s)))) }) }
  /** Whether that hall has not yet asked for all it needs first, its shapes, its light and its first skins: until then nothing begins for another. */
  private get hallAsks() { return this.suites.some((s) => s.state !== 'here' && !s.gave && this.ownHall(s) && (!s.solid || s.pictures.some((p) => p.short && !p.busy && !p.failed && p.want < 90))) }
  private hasten() { const at = get().zone, all = this.covered, feet = all ? [] : grounded(at, () => this.standing) ?? [], dim = this.dim, tight = dim || (!all && this.wayFirst) /* then only what is needed, stepped on next or closed off is waited for */; for (const s of this.suites) for (const p of s.pictures) p.urgent = p.ahead = false; if (this.suites.every((s) => s.state !== 'coming')) return; const soon = this.suites.filter((s) => s.state !== 'away').map((s) => [s, this.enters(s)] as const), first = Math.min(...soon.map(([, t]) => t || Infinity)); for (const [s, t] of soon) if (s.state === 'coming' && t < SOON.begins) for (const p of s.pictures) { p.urgent = true; p.ahead = t < SOON.first && t <= first } const gate = this.holding(), ends = (s: Suite) => dim && (this.needed(s, at, this.e.sight) || (!!s.far && inShaft(s.far) && this.needed(s.far, at, this.e.sight))) /* a storey that is only on its way shares the line in the dark, and does not go before what ends it */; for (const s of this.suites) if (s.state === 'coming' && (gate.includes(s) || ends(s) || (tight ? this.onto(s) !== null || this.needed(s, at, this.e.sight, false, !dim) : this.standIn(s) || this.nextOn(s) !== null || s.places.some((p) => p.zones.has(at))) || (this.gateNext(s) && !dim /* the gate is closed: in the dark the hall itself comes first */ && !(tight && this.besideStairs(s) !== null)) || (this.early(s) !== null && !(tight && (!dim || this.besideStairs(s) !== null))) || this.underfoot(s, feet) || (!!this.mouth && this.looksOut(s, this.mouth)) || (all && this.needed(s, at, this.e.sight, onGong(at), true)))) for (const p of s.pictures) { p.urgent = true; if (((this.early(s) ?? 100) < 100 && !dim) || gate.includes(s) || (this.gateNext(s) && !dim) || this.underfoot(s, feet) || ends(s) || this.ownHall(s)) p.ahead = true } this.toPorch.forEach((s, k) => { if (s.state === 'coming') for (const p of s.pictures) { p.urgent = true; if (!k) p.ahead = true } }) }
  /** What the film needs next goes before all else, and the first of it before the rest. */
  private hastenTrip() { const first = this.trip.find((s) => s.state !== 'here' && !s.gave); for (const s of this.trip) if (s.state === 'coming') for (const p of s.pictures) { p.urgent = true; if (s === first) p.ahead = true } }
  aim() {
    this.pace(); const { spare, lead } = this.need, ways = (this.howFar ??= new Ways()); this.pictures.walks = lead > 0.3
    this.hasten(); this.hastenTrip()
    { const brief = this.e.hidden && get().zone === 'gong'; for (const s of this.suites) for (const p of s.pictures) { p.close = brief && p.near % HIDDEN < CLOSE_BY; p.brief = brief && !p.close; p.aside = false } if (brief) { const off = this.suites.map((s) => [s, this.aside(s) > OUT_OF_LOOK] as const); for (const [s, o] of off) if (o) for (const p of s.pictures) p.aside = p.brief; /* what a room in the first look shares with one outside it comes as fine as the first look needs */ for (const [s, o] of off) if (!o) for (const p of s.pictures) p.aside = false } }
    const c = this.e.camera, H = this.e.post.scene.height || 720, k = (2 * Math.tan((this.e.camera.fov * Math.PI) / 360)) / H, round: { q: Points; frames: readonly { value: THREE.Matrix4 }[] }[] = [], here = get().zone
    for (const s of this.suites) {
      if (!s.pictures.length) continue; /** It is waited for under the cover and seen only from the gong: as fine as it is seen from there is enough, and what its door asks for follows. */ const brief = this.fromGong(s), later = here === 'gong' && !this.e.hidden && s.state === 'here', early = s.state === 'coming' && !!s.info.door && !brief, entry = s.state === 'coming' && !s.info.door && !brief && !(this.e.hidden && here === 'gong'), step = (d: number, m: number) => sizeAt(d * k, m, -0.2); const inside = s.places.some((p) => p.zones.has(here)); let least = 1e9; /** What nobody sees yet comes after everything in sight. */ const seen = s.places.some((p) => p.root.visible || !!p.hid) ? 0 : HIDDEN
      const frames = s.points.length ? s.places.map((p) => p.light.uFrame as { value: THREE.Matrix4 }) : []; for (const q of s.points) {
        const open = s.places.some((p) => p.root.visible || !!p.hid || s.state !== 'here'), best = ways.to(q, frames, c.position); round.push({ q, frames })
        const d = Math.max(open ? 0.3 : UNSEEN, Math.sqrt(best) - s.grain * 0.56 - lead), px = d * k; least = Math.min(least, d); /** Without the reserve for the way ahead: with it everything within some steps would count as equally near. */ const bare = Math.max(open ? 0.3 : UNSEEN, Math.sqrt(best) - s.grain * 0.56), far = seen + Math.sqrt(best)
        for (const p of q.colour) { if (brief) p.gate = 99; if (brief && s.info.door && q.door < 1e8) p.door = Math.min(p.door, step(q.door, Math.min(q.metres[0] / p.w, q.metres[1] / p.h)) + smaller(this.e.tier, p.files !== null)); if (early && q.door < 1e8) { const g = step(q.door, Math.min(q.metres[0] / p.w, q.metres[1] / p.h)) + smaller(this.e.tier, p.files !== null); p.gate = p.gateRound === this.round ? Math.min(p.gate, g) : g; p.gateRound = this.round } const w = best > 1e8 ? 99 : p.known ? Math.min(p.files && s.broad?.has(p) ? Math.max(...p.steps) : 99, sizeAt(px, Math.max(q.metres[0] / p.w, q.metres[1] / p.h), spare) + smaller(this.e.tier, p.files !== null), later ? p.door : 99) : 5, first = best > 1e8 || !p.known ? 0 : sizeAt(bare * k, Math.max(q.metres[0] / p.w, q.metres[1] / p.h)) + smaller(this.e.tier, p.files !== null); p.plain = p.round === this.round ? Math.min(p.plain, first) : first; if (entry) { const g = p.known && bare < AT_DOOR ? first : 99; p.gate = p.gateRound === this.round ? Math.min(p.gate, g) : g; p.gateRound = this.round } const next = best > 1e8 || !p.known ? 0 : sizeAt(px, Math.max(q.metres[0] / p.w, q.metres[1] / p.h)) + smaller(this.e.tier, p.files !== null); p.soon = p.round === this.round ? Math.min(p.soon, next) : next; p.near = p.round === this.round ? Math.min(p.near, far) : far; p.way = lead; p.want = p.round === this.round ? Math.min(p.want, w) : w; p.round = this.round }
      }
      const fit = (w: number) => Math.max(0, Math.floor(Math.log2((least * k) / (s.lightMetres / w)) + 0.4)); /* a bell and its light form share one picture of their light: while the bell is here or on its way, it says how fine */ if (s.light && !(this.farBell(s) && s.far!.light === s.light && s.far!.state !== 'away')) { s.light.near = seen + least * 0.5; s.light.want = least > 1e4 ? 99 : s.light.known ? Math.min(fit(s.light.w), later ? s.light.door : 99) : 2; s.light.fit = brief ? fit : null; if (brief) { /* light is soft: far off one size less than the eye could tell in a picture is enough; close by it is as fine as the eye can tell */ const first = (w: number) => (least > FAR_OFF ? Math.max(LIGHT_GATE, fit(w) + 1) : fit(w)); s.light.fit = first; s.light.gate = s.light.known ? first(s.light.w) : LIGHT_GATE; s.light.want = s.light.known ? s.light.gate : 2; s.light.door = LIGHT_GATE } }
      const ask = (p: Picture, near: number, want: number) => { const more = p.round === this.round; p.near = more ? Math.min(p.near, near) : near; p.want = more ? Math.min(p.want, want) : want; p.round = this.round } // the rings have the sky and the panorama of the open air: who wants more gets it
      if (s.sky) ask(s.sky, 9e5, s.state === 'coming' ? 2 : brief ? 1 : s.places.some((p) => p.root.visible || p.hid) ? (s.of ? 1 : 0) : 99)
      for (const p of s.places[0].cubes) ask(p, seen + least * 0.5, least > 1e4 ? 99 : s.far ? 3 : brief ? (least > FAR_OFF ? 2 : 1) : inside || early ? 0 : 1)
      if (brief) for (const p of s.places[0].cubes) p.gate = p.want
      if (early) { if (s.light) { s.light.part = this.partFor(s); s.light.gate = LIGHT_GATE; s.light.want = Math.min(s.light.want, LIGHT_GATE) } for (const p of s.places[0].cubes) p.gate = 0 }
    }
    /* a storey of the shaft and its far form share one picture of their light: what the storey on its way waits for is asked for, however coarse the far form wants it, or it would wait for ever */
    for (const s of this.suites) if (s.state === 'coming' && s.light) s.light.want = Math.min(s.light.want, s.light.gate)
    ways.all(round); this.round++
  }
  private round = 1
  /** Under the cover, for whoever begins on the gong: a room round it that is not the gong itself. */
  private fromGong(s: Suite) { return this.e.hidden && get().zone === 'gong' && !s.places.some((p) => p.zones.has('gong') && p.covers.includes('gong')) }
  private partFor(s: Suite) {
    const eye = this.e.camera.position.clone().applyMatrix4(s.places[0].light.uFrame.value as THREE.Matrix4); let best = 1e9, file: string | null = null
    for (const p of s.info.lightParts ?? []) for (const [x, y, z] of p.from) { const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z); if (d < best) { best = d; file = p.file } }
    return file
  }
  private shut(h: Hinge) { return inBar(this.barred.bars, h.world.x, h.world.y, h.world.z) || (h.waits !== null && this.suites.some((s) => s.id === h.waits && s.state !== 'here' && !s.gave)) }
  /** Bells whose outside is not finished: who stands in the open air sees nothing in their place. */
  private raw: ReadonlySet<string> = new Set()
  /** The band that closes the mouth of a bell beside its door. */
  private closedRound(way: End, floor: number, rise = 0) { const bell = P.PLAN.bells.find((b) => b.id === way.to)!, other = waysInto(way.to).sort((a, b) => Math.hypot(b.at[0] - way.at[0], b.at[1] - way.at[1]) - Math.hypot(a.at[0] - way.at[0], a.at[1] - way.at[1]))[0] /* the other door itself, and not the bar on its bridge: the two halves of the band did not meet, and at Thread two leaves were missing */; return skirt(way, floor, ROOM.get(way.to)!.out.rings()[0], bell.centre, other.at, rise) }
  /** The same doors and the same band seen from within, for whoever is set down in a bell before the others are here. They stand higher than the gap, for from within one looks up past the rim. */
  private closeMouth(s: Suite, p: Place) {
    const bell = p.covers.find((c) => BELLS.includes(c)); if (!bell) return; const holds = (id: string, x: number, z: number) => !!ROOM.get(id)?.holds(x, z), back = p.turn.clone().invert(), expo = this.given(p).uExpo as { value: number }, share = s.info.expose ?? 0.5, leaf = bell === 'gold' ? GOLD : GAP
    for (const d of P.LAYOUT.doors) {
      const from = d.a === bell ? d.b : d.b === bell ? d.a : null, end = from ? ends([d], new Set([from]), () => false, holds)[0] : undefined; if (!from || !end) continue
      const way = atBell(end, holds), level = ROOM.get(from)?.floor(...end.at) ?? 0, { band, depth } = this.closedRound(way, level, RISE), inward: End = { ...way, out: [-way.out[0], -way.out[1]] }
      const b = banded(duskOf(band.position, from, back, s.info.dusk, band.index), { normal: band.normal.map((n) => -n), across: band.across }, inward, level, p.turn, leaf, expo, share, insideOf(bell)), m = faced(duskOf(underRim(way, level, depth, RISE), from, back, s.info.dusk), inward, level, p.turn, expo, share, insideOf(bell)); ((m.material as THREE.RawShaderMaterial).uniforms.uSize.value as THREE.Vector2).y = leaf.high; { const k = (depth[0] + depth[1]) / 2 + 0.9; ((m.material as THREE.RawShaderMaterial).uniforms.uLamp.value as THREE.Vector3).set(way.at[0] + way.out[0] * k, level + leaf.high * 0.92, way.at[1] + way.out[1] * k) } /* its lamp hangs before it, however far in it stands: where a door stands askew the lamp was behind it, and it was black between lit leaves */
      for (const n of [b, m]) { n.name = `closed mouth of ${bell} from within`; (n.material as THREE.RawShaderMaterial).uniforms.uDusk.value = 0; n.visible = false; n.userData.mouth = bell; givesWay(n, p.id); p.steps.push(n); p.root.add(n); n.updateMatrixWorld(true) }
    }
  }
  /** The light far form of a bell. */
  private farBell(s: Suite) { return !!s.far && s.far.places.some((p) => p.covers.some((c) => BELLS.includes(c))) }
  /** Whether one gets from here onto the bridges between the bells without a cover: then all eight are on their way before one steps out. On the gong while it stands at the Round or goes there, on the Hold's decks near its upper bridges. */
  private get toBells() { const z = get().zone; return TO_BELLS.includes(z) || z === 'link' || z === 'chain' || ((z === 'gong' || z === 'hold') && (this.e.camera.position.y > -3 && this.e.camera.position.y < 5 || (!!this.way && this.goal === 'mouth'))) }
  /** Whether the hall below is closed to whoever stands on the bridges on this side of it: its own door is held shut, or the leaf behind the small room is. */
  private get porchShut() { const c = this.e.camera.position, id = c.z > 0 ? 'mouth-south' : 'mouth-north', s = this.suites.find((q) => !q.far && !q.of && q.places.some((p) => p.covers.includes(id))); return (this.doors.shut(id) && !this.doors.waited?.(id)) || (s?.state === 'here' && this.leafShut(id, 'round')) }
  /** Whether a bell is in the picture as one looks now: some of it lies between the edges, and nearer bells leave some of it open. */
  private inPicture(s: Suite) {
    /* what the eye is in hides nothing, but for the core: before its doors and in them it grew dark for the bells on its other side, and there the leaves stay closed until these are here */ const b = P.PLAN.bells.find((q) => s.far!.places.some((p) => p.covers.includes(q.id))), c = this.e.camera; if (!b) return true; const v = c.getWorldDirection(new THREE.Vector3()), x = b.centre[0] - c.position.x, z = b.centre[1] - c.position.z, d = Math.hypot(x, z), l = Math.hypot(v.x, v.z)
    return d <= BELL || (l < 0.1 && !this.allRound) || ((this.allRound || Math.acos(Math.max(-1, Math.min(1, (x * v.x + z * v.z) / (d * l)))) < Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect) + Math.asin(BELL / d)) && openTo(c.position, { x: b.centre[0], z: b.centre[1], r: BELL }, [{ x: 0, z: 0, r: CORE.r }, ...P.PLAN.bells.filter((q) => q !== b).map((q) => ({ x: q.centre[0], z: q.centre[1], r: BELL * 0.8 }))].filter((q) => { const off = Math.hypot(q.x - c.position.x, q.z - c.position.z); return off > (q.r === CORE.r ? q.r : BELL) + 2 || (q.r === CORE.r && off > CORE.door) })) > PAST)
  }
  /** Whether the visitor is outside the core of the great Bell. */
  private get outside() { const c = this.e.camera.position; return Math.hypot(c.x, c.z) > CORE.r }
  /** Whether the visitor stands on a bridge or before a bell, round the core of the great Bell: from there one step or one turn shows any of the bells and the great Bell itself. */
  private get onBridge() { const c = this.e.camera.position; return get().zone === 'round' && Math.hypot(c.x, c.z) > CORE.r }
  /** The light form of a bell where the visitor is on the bridges or about to be, or whose near form would have to go: a few megabytes that no want of memory keeps back, for without them a closed door would stand there with no bell round it. */
  private standIn(s: Suite) { return this.hullNext(s) || this.farBell(s) && (this.toBells || (this.full && s.far!.state === 'here')) }
  /** The rooms the visitor stands in. Reckoned once for each place: every room is asked about in every picture. */
  /** Whether this is the bridge in whose doorway the visitor stands. */
  /** Whether the ways between the small bells reach in under the visitor's feet and stand in neither of their forms: one would look down into the open sky. The cover and the dark on foot ask this same question, or the one would close behind the other. */
  private lacksWays(s: Suite, zone: P.ZoneId) { const own = s.far ?? s; return own.state !== 'here' && own.places.some((p) => p.covers.some((c) => c.startsWith('cross-'))) && !this.suites.some((q) => q.far === own && q.state === 'here') && this.underfoot(own, grounded(zone, () => this.standing) ?? []) }
  private underfoot(s: Suite, floor: readonly string[]) { return !s.far && s.places.some((p) => p.covers.some((c) => c.startsWith('cross-') && floor.includes(c))) }
  private get standing() { const { x, y, z } = this.e.camera.position, was = this.on_; return was && was.x === x && was.y === y && was.z === z ? was.ids : (this.on_ = { x, y, z, ids: P.SIGHT.standing({ x, y, z }) }).ids }
  private on_: { x: number; y: number; z: number; ids: readonly string[] } | null = null
  /** The view is dark round somebody on foot: nothing is seen (`hidden`), but no cover lies over it, for that takes the picture itself to nothing. */
  get dim() { return this.e.hidden && !this.way && ((this.e.post.shut <= 0 && this.e.post.fade > 0) || !!this.e.flight) /* from the air no way leads on: the cover there waits for what is seen, and for nothing a step away */ }
  /** The line is kept for the hall: it lacks something the visitor needs soon, or now. Works in other bells wait meanwhile. */
  get keeps() { return this.said.of('keeps', () => { return this.dim || this.toPorch.length > 0 || this.hallAhead || this.wayFirst || !!this.mouth /* behind the closed mouth of a bell nobody sees works in others: 45 MB of them kept its doors closed for two minutes */ }) }
  /** Whether a cover lies over an arrival and still waits for a room: works it does not wait for begin after it. */
  veiled = false
  /** The storey of the shaft one is set down in, on the gong: it is all one sees there, so it comes before the rooms under and over it. */
  private storeyRound(s: Suite) { return this.covered && !this.way && get().zone === GONG && !s.far && inShaft(s) && !s.box.isEmpty() && around({ low: s.box.min.y, top: s.box.max.y }, this.e.camera.position.y - P.EYE) }
  /** A cover lies over the museum: it opens, or somebody arrives. */
  private get covered() { return this.e.hidden && !this.dim }
  /** Something of the hall one walks to, or stands in, has no form yet: the small room, the hall, the gong or the light form of a storey. */
  private get hallAhead() { return this.said.of('hallAhead', () => { return !this.covered && !this.wayFirst /* on the landing somebody turns to the stairs, not to the hall */ && (PORCH.test(this.doorAt ?? '') || !this.suites.some((s) => s.state !== 'here' && !s.gave && this.atDoor(s))) /* whoever stands before a closed door that is not the hall's own has turned from the hall, and what the door hides goes first */ && inward(get().zone, this.e.camera.position) !== null && this.suites.some((s) => { if (s.state === 'here' || s.gave) return false; const k = this.early(s); return k !== null && k < 100 }) }) }
  /** The light form of a storey of the shaft next to the flight the visitor is on. */
  private besideStairs(s: Suite) { return s.far && inShaft(s.far) && !this.way && !s.far.box.isEmpty() ? byTheStairs(get().zone, this.e.camera.position.y, { low: s.far.box.min.y, top: s.far.box.max.y, light: true }) : null }
  /** On the way into the hall: what of it comes beside all else, and in which order. Its first pictures go before finer sizes of the rooms one has passed: behind those they stood for ten seconds, and the hall was dark at its door. */
  private early(s: Suite) { if (s.of || this.way || (s.far && !inShaft(s.far))) return null /* what stands in the open air has its own lane, and the rest waits for it */; const own = s.far ?? s, eye = this.e.camera.position, beside = this.besideStairs(s); return beside !== null ? beside : firstIn(inward(get().zone, eye), own.places.flatMap((p) => p.covers), inShaft(own) ? { low: own.box.min.y, top: own.box.max.y, light: !!s.far } : null, inHall(eye)) }
  /** Whether the light form of a storey of the shaft is enough for whoever steps onto the gong: it stands there already, and the storey itself comes behind it. For the storey round the visitor too: on a slow line one stood in the dark for a minute for it. A ride waits for its storeys before it begins (`wayThere`), and needs no dark for that. */
  private lightDoes(s: Suite) { return inShaft(s) && !s.far && this.suites.some((q) => q.far === s && q.state === 'here') }
  /** What a suite is reckoned at before it is here. The light form of a bell has the archive's figure for the whole bell beside it, which is not meant. */
  private cost(s: Suite) { return s.freed || (this.farBell(s) ? LIGHT_BELL : likely(s.info.bytes?.first)) }
  private get outdoors() { return OUT_OF_DOORS.includes(get().zone) }
  /** Whether the true Fire is shown to somebody within the core. The bed of embers and the tall flames that the open air holds under the bell for whoever looks from outside would lie over its floor. */
  private inside = false
  private within(eye: THREE.Vector3) { return bedGoes(eye, this.suites.some((s) => s.id === 'fire' && s.state === 'here' && s.places.some(stands))) || (eye.y < 0 && byTheFire(eye.x, eye.y, eye.z)) /* the walls of the stairs hide the bed, and on the landing below it lay across the floor */ }
  /** A small bell on the other side of the core: its hull tells where it stands and how wide it is. */
  private behind(s: Suite, eye: THREE.Vector3) { const id = (s.far ?? s).id as P.ZoneId, b = P.PLAN.bells.find((q) => q.id === id), h = s.info.hull; return !!b && !!h && behindCore(eye, b.centre[0], b.centre[1], Math.max(...h.profile.map(([r]) => r)) + 1) }
  /** Whether somebody in the open air has it in the picture from where the eye is. From the ground most of a far bell may lie behind the core and the nearer bells, and what lies flat on the ground is a line from some way off: these come right after the cover has lifted. From up on the Lip one sees them all. */
  private standsOut(s: Suite) {
    const eye = this.e.camera.position; if (eye.y < -1 || eye.y > CORE.top - 1) return true
    const covers = s.places.flatMap((p) => p.covers), bell = P.PLAN.bells.find((b) => covers.includes(b.id)), before = [{ x: 0, z: 0, r: CORE.r }, ...P.PLAN.bells.filter((b) => b !== bell).map((b) => ({ x: b.centre[0], z: b.centre[1], r: BELL * 0.8 }))]
    if (bell) return openTo(eye, { x: bell.centre[0], z: bell.centre[1], r: BELL }, before) > PAST
    const l = P.PLAN.rooms.filter((r) => covers.includes(r.id)), at = l.flatMap((r) => r.p); if (!at.length || l.some((r) => r.y > eye.y)) return true
    if (Math.min(...at.map(([x, z]) => Math.hypot(x - eye.x, z - eye.z))) < 40) return true
    if (covers.every((c) => /^(cross|hold-bridge)-?/.test(c))) return false
    return l.some((r) => { const x = r.p.reduce((n, q) => n + q[0], 0) / r.p.length, z = r.p.reduce((n, q) => n + q[1], 0) / r.p.length; return openTo(eye, { x, z, r: Math.max(...r.p.map((q) => Math.hypot(q[0] - x, q[1] - z))) }, before) > PAST })
  }
  private away(s: Suite, p: Place) { const eye = this.e.camera.position.clone().applyMatrix4(p.light.uFrame.value as THREE.Matrix4); return s.box.isEmpty() ? 0 : s.box.distanceToPoint(eye) }
  /** Whoever stands in the crown sees of all the open air only the great rings: they pass over it between the leaves. The rest lies below its wall, and what the Outside has in place of the crown would stand in the true one. Everywhere else they come and go with the open air. */
  private seen(s: Suite, p: Place, sees: readonly P.ZoneId[], sight: Seen | null): boolean {
    if (s.far) return s.far.state !== 'here' && ((this.isHull(s.far) && this.bridgeIn(sight)) || this.seen(s.far, s.far.places[Math.max(0, s.places.indexOf(p))], sees, sight))
    if (s.of) return get().zone === 'dancer' || (!sight && sees.includes('dancer')) || this.seen(s.of, s.of.places[0], sees, sight)
    if (this.outdoors && p.covers.every((c) => this.raw.has(c))) return false
    if (!sight) return [...p.zones].some((z) => sees.includes(z))
    if (!p.covers.some((c) => sight.rooms.has(c)) && !(s.state === 'here' && this.isHull(s) && this.bridgeIn(sight))) return false
    return !p.covers.includes('shaft') || s.box.isEmpty() || (s.box.min.y < sight.high && s.box.max.y > sight.low)
  }
  /** While the film plays, a small bell that is loaded is drawn, in its light form for the whole flight: from there one cannot tell it from the true one, and no change of form is seen. The true one stands only where the light one will not come. The table of sights knows only floors: it names nothing to an eye that flies, and the finished bells lay unseen behind their shells until the bridge. Only for the picture; nothing is fetched for it. */
  private flown(s: Suite, p: Place) { const own = s.far ?? s, at = own.places[Math.max(0, s.places.indexOf(p))]; return this.filmed && this.small8(at) && at.covers.every((c) => !this.raw.has(c)) && (!!s.far || !this.suites.some((q) => q.far === s && !q.gave)) }
  /** The true small bells that have just taken the place of their light form, seen from afar in the open air, and how much of each is seen, 0 to 1: it grows out of its light form, which stays until then. */
  private grows = new Map<Suite, number>()
  private grow(dt: number, sees: readonly P.ZoneId[], sight: Seen | null, eye: THREE.Vector3) {
    for (const f of this.suites) { const s = f.far; if (!s || !this.small8(s.places[0])) continue; const p = s.places[0], was = this.grows.get(s), at = P.PLAN.bells.find((b) => p.covers.includes(b.id))!.centre, far = Math.hypot(eye.x - at[0], eye.z - at[1]) > AFAR_BELL, on = s.state === 'here' && !this.filmed && this.outdoors && far && !this.e.unseen && this.seen(s, p, sees, sight)
      if (was === undefined ? !(on && !p.root.visible && !p.hid && f.places[0].root.visible) : false) continue; const k = on && f.state === 'here' ? Math.min(1, (was ?? 0) + dt / FADES) : 1; appear(p.root, k); if (k < 1) this.grows.set(s, k); else this.grows.delete(s) }
    /* so does a light form out of the air, for whoever would not wait for it: its plain dark shell was seen beside the finished ones */
    for (const f of this.suites) { const own = f.far; if (!own || !this.small8(own.places[0])) continue; const p = f.places[0], was = this.grows.get(f), on = f.state === 'here' && !this.filmed && this.outdoors && !this.e.unseen && this.seen(f, p, sees, sight)
      if (was === undefined ? !(on && !p.root.visible && !p.hid && get().eager) : false) continue; const k = on ? Math.min(1, (was ?? 0) + dt / FADES) : 1; appear(p.root, k); if (k < 1) this.grows.set(f, k); else this.grows.delete(f) }
  }
  /** Whether the film flies outside, where the light forms stand for the small bells. Within the museum it sees them as a visitor does. */
  private get filmed() { const f = this.e.film; return !!f?.playing && (f.flies ?? true) }
  /** Whether the eye is over a floor of the plan. */
  get onFloor() { return this.standing.length > 0 }
  /** What the film needs in the next seconds, the first of it first. It is fetched before all that is merely in sight, and stays. */
  get trip(): readonly Suite[] { return this.trip_ ?? [] }
  set trip(l: readonly Suite[]) { this.trip_ = l }
  private trip_?: readonly Suite[]
  /** What has to be here for an eye at this place, wherever it looks: the rooms round it, and of those farther off their light form where there is one. */
  private asksAt(eye: Spot, kept?: { sight: Seen | null; on: string[] }): Suite[] {
    const { sight, on } = kept ?? { sight: look(eye), on: P.SIGHT.standing(eye) }, out: { s: Suite; d: number }[] = [], at = new THREE.Vector3(eye.x, eye.y, eye.z)
    if (!sight) return this.suites.filter((s) => s.id === 'outside' || s.of?.id === 'outside' || (this.farBell(s) && s.far!.state !== 'here'))
    /* in the Fire the ceiling is closed until every storey over it is here: the film never shows that lid */ const below = eye.y < 0 && on.some((id) => id.startsWith('fire')), inside = byGong(eye), without = beyondCore(eye, on), hold = beyondHold(eye, on)
    for (const s of this.suites) {
      if (s.far || s.of) continue; const own = s.places.some((p) => p.covers.some((c) => on.includes(c))), tube = inShaft(s), over = tube && below; if (!own && !tube && this.aback(s, eye)) continue; if (!own && !over && !s.places.some((p) => p.covers.some((c) => sight.rooms.has(c)))) continue; if (!own && ((without && IN_CORE.test(s.id)) || (hold && IN_HOLD.test(s.id)) || (!tube && (inside || HALLS.test(s.id)) && this.offLevel(s, eye.y - P.EYE)))) continue
      if (tube && !over && !s.box.isEmpty() && !(s.box.min.y < sight.high && s.box.max.y > sight.low)) continue
      const d = own || s.box.isEmpty() ? 0 : s.box.distanceToPoint(at), far = this.suites.find((q) => q.far === s && !q.gave), close = own || (d < 8 && !tube); if (this.small && !close && !over && d > 10) continue
      out.push({ s: close || !far || s.state === 'here' ? s : far, d })
      if (s.id === 'outside') { const r = this.suites.find((q) => q.of === s); if (r) out.push({ s: r, d: d + 1 }) }
    }
    return out.sort((a, b) => a.d - b.d).map((q) => q.s)
  }
  /** Whether a room lies wholly beside or behind the picture of the film, which nobody turns: it looks one way only. By the points of the compass, with a margin for what it turns between two looks. A room that stands in several places is always asked for. */
  private aback(s: Suite, eye: Spot) {
    if (!eye.to || s.id === 'outside' || s.places.length > 1 || s.box.isEmpty()) return false; const { min, max } = s.box, dx = eye.to.x - eye.x, dz = eye.to.z - eye.z, d = Math.hypot(dx, dz); if (d < 0.4 * Math.hypot(d, eye.to.y - eye.y) || (eye.x > min.x - 3 && eye.x < max.x + 3 && eye.z > min.z - 3 && eye.z < max.z + 3)) return false
    const c = this.e?.camera, half = Math.min(80 * RAD, Math.atan(Math.tan(((c?.fov ?? 58) * RAD) / 2) * Math.max(c?.aspect ?? 1, 16 / 9)) + ASIDE), at = [[min.x, min.z], [min.x, max.z], [max.x, min.z], [max.x, max.z]].map(([x, z]) => { const u = x - eye.x, w = z - eye.z; return [(u * dx + w * dz) / d, (w * dx - u * dz) / d] }), sin = Math.sin(half), cos = Math.cos(half)
    return [1, -1].some((k) => at.every(([on, off]) => k * off * cos - on * sin > 0))
  }
  /** From the gong a hall far above or below the feet is seen as its closed leaves, which stand in the gates of the shaft until it is here. */
  private offLevel(s: Suite, feet: number) { if (s.id === 'outside') return false; let ys = this.levels.get(s.id); if (!ys) this.levels.set(s.id, (ys = P.PLAN.rooms.filter((r) => s.places.some((p) => p.covers.includes(r.id))).map((r) => r.y))); return ys.length > 0 && ys.every((y) => Math.abs(y - feet) >= LEVEL) }
  private levels = new Map<string, number[]>()
  /** The rooms in sight whose works the film waits for: a hall behind such leaves hides its works too. */
  onLevel(rooms: ReadonlySet<string>, eye: Spot): ReadonlySet<string> { const back = new Set(eye.to ? this.suites.filter((s) => !s.far && !s.of && !inShaft(s) && this.aback(s, eye)).flatMap((s) => s.places.flatMap((p) => p.covers)) : []), inside = byGong(eye), on = P.SIGHT.standing(eye), without = beyondCore(eye, on), hold = beyondHold(eye, on); return new Set([...rooms].filter((id) => { if (on.includes(id)) return true; if (back.has(id) || (without && IN_CORE.test(id)) || (hold && IN_HOLD.test(id))) return false; if (!inside && !HALLS.test(id)) return true; const r = P.PLAN.rooms.find((q) => q.id === id); return !r || Math.abs(r.y - (eye.y - P.EYE)) < LEVEL })) }
  /** Whether all of that is here. */
  hereFor(eye: Spot) { return this.asksAt(eye).every((s) => s.state === 'here') }
  /** The places the film comes to next, in their order. */
  wish(way: readonly Spot[], later: readonly Spot[], gate: string | null = null) {
    /* a closed door on the way opens for its own rooms, which one need not see from it: the storey above, the gong */ const near = new Set([...(gate ? this.keepsShut(behindIt(gate)) : []), ...way.flatMap((p) => this.asksAt(p))]); this.tripNear = near.size
    const views = this.views, all = later.flatMap((p) => { const id = `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`; let v = views.get(id); if (!v) views.set(id, (v = { sight: look(p), on: [...P.SIGHT.standing(p)] })); return this.asksAt(p, v) }); this.trip = [...new Set([...near, ...all])]
  }
  private views = new Map<string, { sight: Seen | null; on: string[] }>()
  /** So many of these are needed in the next seconds; the others are fetched only into memory that is free. */
  private tripNear = 0
  /** Whether something of the next seconds is still on its way. */
  get lacksTrip() { return this.trip.slice(0, this.tripNear).some((s) => s.state !== 'here' && !s.gave) }
  /** Works of the film's next half minute are not here: until they are, no room begins that is needed only later. */
  worksFirst = false
  private bringTrip(now: number) {
    if (get().eager && !(this.e.film.playing && this.e.film.tour)) this.trip = [] /* the film is not seen: what it asked for shared the line with the hall */
    if (!this.trip.length) return; let on = 0; for (const s of this.trip) { if (s.state === 'here') { if (this.trip.indexOf(s) < this.tripNear) s.seen = now } else if (s.state === 'coming') on++ }
    const soon = new Set(this.trip.slice(0, this.tripNear)); for (const [i, s] of this.trip.filter((q) => q.state !== 'here').entries()) {
      if (on >= (this.small ? 2 : 4)) return; if (this.worksFirst && !soon.has(s)) return; if (s.state !== 'away' || now - s.lost <= (s.gave ? 60000 : 15000)) continue
      const need = this.cost(s); if (!mayFetch(need, true, this.held, this.most)) { if (!soon.has(s)) return; /* what comes later gives way to what comes next */ this.trip = this.trip.slice(0, this.tripNear); this.roomFor(need); if (i > 0 && !mayFetch(need, true, this.held, this.most)) return } on++; void this.bring(s)
    }
  }
  private small8(p: Place) { return p.covers.some((c) => BELLS.includes(c)) }
  /** Between which heights the gong is about to carry the visitor. Those storeys of the shaft, and the rooms it is open to there, are fetched before all else and stay: a ride waits once, before it begins, and does not go dark at every storey. */
  way: readonly [number, number] | null = null
  private onWay(s: Suite) { const w = this.way; if (!w || s.far) return false; if (inShaft(s)) return !s.box.isEmpty() && s.box.max.y > w[0] - 1 && s.box.min.y < w[1] + 4; return !s.of && opensTo(s.info, w[0] + P.EYE, w[1] + P.EYE) }
  /** The storey it goes to. Its halls are fetched from the moment the visitor has chosen, but the gong does not wait for them: they have the ride to come. */
  goal: string | null = null
  private bound(s: Suite) { return !!this.way && !!this.goal && !s.far && !s.of && s.info.covers.some((c) => c.startsWith(`${this.goal}-hall-`)) }
  /** Whether every storey on that way is there, or will not come. */
  get wayThere() { return this.suites.every((s) => !this.onWay(s) || s.state === 'here' || !!s.gave) || (this.moved > 0 && this.now_ - this.moved > STUCK) }
  /** When something of the way was last on its way here. If there is no place for the rest, nobody waits for it. */
  private moved = 0
  private now_ = 0
  private waiting(now: number) { this.now_ = now; if (!this.way) this.moved = 0; else if (!this.moved || this.suites.some((s) => s.state === 'coming' && this.onWay(s))) this.moved = now }
  /** What is fetched first. From the crown the only way goes down into the bell, so the open air is not fetched there in advance either: its rings are enough. */
  private rank(s: Suite, p: Place, sees: readonly P.ZoneId[], sight: Seen | null, here: P.ZoneId) { if (this.onWay(s)) return -200 + this.away(s, p) / 10; if (this.mouth && this.looksOut(s, this.mouth)) return s.id === WALL ? -48 : -46 + this.away(s, p) / 100; if (this.covered && this.shellSeen(s, here, sight)) return -45 + this.away(s, p) / 100; if (this.hullNext(s)) return -120; if (this.bound(s)) return -110; if (this.standIn(s) && !this.seen(s, p, sees, sight)) return -40 + this.away(s, p) / 10; if (s.far && !inShaft(s.far)) return (this.outdoors || (this.farBell(s) && this.toBells)) && this.seen(s, p, sees, sight) ? Math.min(-1, this.away(s, p) / 10 - 50) : Infinity; if (s.far) return this.seen(s, p, sees, sight) ? -50 : inTube(sight) ? 290 : this.early(s) !== null ? 295 : Infinity; if (here === 'dancer' && s.id === 'outside' && !this.seen(s, p, sees, sight)) return Infinity; const near = p.zones.has(here), on = this.nextOn(s), old = (near && (!sight || this.seen(s, p, sees, sight)) ? -100 : this.seen(s, p, sees, sight) ? 0 : near || [...p.zones].some((z) => P.SEES[here].includes(z)) ? 300 : 1000) + this.away(s, p); return on === null ? old : Math.min(old, -70 + on * 10 + this.away(s, p) / 100) }
  /** Under the cover on the gong: what lies in the direction of the first look comes first, metres added to the others. */
  private aside(s: Suite) { if (!this.fromGong(s) || s.box.isEmpty()) return 0; const p = s.places[0], c = this.e.camera, to = s.box.getCenter(new THREE.Vector3()).applyMatrix4(p.root.matrixWorld).sub(c.position); return to.lengthSq() < 1 ? 0 : 10 * (1 - to.normalize().dot(c.getWorldDirection(new THREE.Vector3()))) }
  /** A room on its way whose first skins are held back while the line is kept for another. It gives up its place in the row to a room that is waited for, and to no other: four such light forms filled it, and the one that was waited for could not begin; and once others had these places too, they shared the line with it. */
  private stuck(s: Suite) { return !!this.pictures.bound && s.state === 'coming' && s.pictures.some((p) => !p.urgent && !p.ahead && !p.stop && this.waitsFor(s, p)) }
  /** While something is waited for in the dark the line is never idle: if not a byte has come for a while, whatever held the rest back is let go for some seconds, and the first that is waited for begins beside all that is on its way. The rules above are meant to need it never; three times they stood in each other's way, and only the limit of half a minute ended it. */
  private darkSince = 0
  private freed_ = -Infinity
  private silent(now: number, dark: boolean) { if (!dark) { this.darkSince = 0; return false } this.darkSince ||= now; return now - Math.max(lastByte(), this.darkSince) > IDLE }
  stream(sees: readonly P.ZoneId[], sight: Seen | null = null) {
    this.bringTrip(performance.now()); this.closesMouth(); renew(); const now = performance.now(), here = get().zone, tube = inTube(sight); const line = this.dim ? 'dark' : this.hallAhead ? 'ahead' : null; /* under the cover nothing is sharpened and nothing else comes until all is here that it waits for: after a jump into the Hold that was 170 of 205 MB */ const veil = this.covered && !this.way && (this.workless || this.suites.some((s) => s.state !== 'here' && !s.gave && this.needed(s, here, sight, onGong(here), true))); this.veiled = veil; const flies = !this.covered && this.lacksTrip /* the film: the line carries only what lies on its way */, shut = !!this.mouth && !this.covered && !this.way && !line /* the mouth of a bell is closed: until it opens the line carries only what it waits for. By a link to Copper 35 of 181 MB went to finer pictures of what was here already, and the great Bell waited for them */; const porch = veil || shut || flies ? [] : this.toPorch; this.pictures.only = veil || shut || flies ? 'dark' : porch.length ? 'way' : line ?? (this.wayFirst || this.holding().length ? 'way' : null); this.pictures.bound = veil || shut || flies || (line === 'dark' ? this.workless || this.suites.some((s) => s.state !== 'here' && !s.gave && this.needed(s, here, sight)) : !line && this.wayFirst); const idle = this.silent(now, veil || shut || flies || (line === 'dark' && this.pictures.bound)); if (idle) this.freed_ = now; if (now - this.freed_ < FREED) { this.pictures.only = null; this.pictures.bound = false } this.pictures.hall = this.pictures.only === 'dark' && this.hallAsks; this.pictures.gate = this.holding().length > 0 || this.doorAt !== null; this.pictures.quick = this.e.unseen; this.pictures.stream(this.e.hidden || this.e.post.fade <= 0 ? 10 : 6); this.waiting(now)
    // giving back goes on while rooms load: on a ride something always does, and all that was passed would stay
    const slow_ = now - this.askedAt > ASKS; const later_ = this.count > 0 && ((this.calls++ % (this.e.hidden ? 5 : 30) > 0 && !slow_) || spares()); if (!later_) this.askedAt = now; if (later_ && this.calls % 6) return
    const most = this.most, atDoor = new Set(this.suites.filter((s) => this.atDoor(s))), ahead = (s: Suite) => atDoor.has(s) || this.gateNext(s) ? false : s.far && inShaft(s.far) ? !tube && this.besideStairs(s) === null : s.places.every((p) => !p.zones.has(here) && !this.seen(s, p, sees, sight))
    let held = (this.now = this.held); this.full = held > most * SPARING; if (this.way) for (const s of this.suites) if (s.state === 'here' && (this.onWay(s) || this.bound(s))) s.seen = now; this.over = held >= most * (this.over ? 0.9 : 1); if (tight(held, most)) { this.makeRoom(held, now, sight); held = this.held }
    if (this.full) this.pictures.trim(Math.max(0, most * SPARING - (held - this.pictures.weight)), this.over || !!this.way && tight(held, most)); if (later_) return
    const promised = this.suites.reduce((n, s) => n + (s.state === 'coming' ? Math.max(0, this.cost(s) - s.solid - s.pictures.reduce((k, p) => k + p.bytes, 0)) : 0), 0)
    const under_ = grounded(here, () => this.standing) ?? [], feet = this.covered ? [] : under_
    const needs = (s: Suite) => line === 'dark' ? this.needed(s, here, sight) : (!s.far && !(this.covered && this.behindShut(s, sight)) && s.places.some((p) => p.zones.has(here) && this.seen(s, p, sees, sight))) || this.needed(s, here, sight, onGong(here), true)
    const wait = later(this.suites, (s) => s.places.flatMap((p) => p.covers), (s) => Math.min(...s.places.map((p) => this.away(s, p))), (s) => needs(s) || atDoor.has(s) || s.places.some((p) => this.seen(s, p, sees, sight)))
    // in the dark only what ends it, and what is needed one step on: a storey of the shaft waits for its light form, which is enough on foot
    const lightOf = (s: Suite) => this.suites.find((q) => q.far === s && !q.gave), ends = (s: Suite) => (s.far && inShaft(s.far) ? needs(s.far) : needs(s) && !(inShaft(s) && lightOf(s))) || (this.early(s) ?? 100) < 100 || this.underfoot(s, feet)
    // given up for want of memory while one stood here, and neither seen nor needed: asked for now it would only go again, and so on for ever
    const given = (s: Suite) => !this.gone(s.out) && this.onto(s) === null && !needs(s) && !atDoor.has(s) && !this.standIn(s) && this.early(s) === null && !this.onWay(s) && !this.bound(s) && !this.underfoot(s, feet) && !s.places.some((p) => this.seen(s, p, sees, sight))
    // what the cover waits for goes before all that is merely in sight, or it would lie until those are here too
    // under the cover no room out of sight begins: it would only make the wait longer. In the open air not even the near form of one in sight: its light form stands there, and the rest comes once the cover has lifted
    // whatever the cover waits for has a place in the line: by a link onto the ring of bridges it waited for the light form of the Lip, which had none, and never lifted
    const held_ = (s: Suite) => this.covered && needs(s), place = (s: Suite, k: number) => (held_(s) ? Math.min(k, 1000) : k)
    const all = this.suites.filter((s) => s.state === 'away' && !wait.has(s) && !given(s) && now - s.lost > (s.gave ? 60000 : 15000) && (this.standIn(s) || mayFetch(this.cost(s), ahead(s) && !held_(s), held + promised, most)) && (!ahead(s) || needs(s) || this.standIn(s) || this.early(s) !== null || this.onto(s) !== null || this.onWay(s) || this.bound(s) || this.lasts(s, held + promised, most))).map((s) => ({ s, k: place(s, this.underfoot(s, feet) || this.storeyRound(s) ? -190 : this.ownHall(s) ? -180 : this.covered && this.underfoot(s.far ?? s, under_) ? -60 /* after the hall itself, before all that stands farther off */ : this.gateNext(s) ? -170 + (this.besideStairs(s) ?? this.overGate(s, this.e.camera.position.y - P.EYE) ?? 3) / 10 : s.id === GONG && !this.covered && !!this.gateOf && this.lacksGong(this.gateOf) ? -165 /* the closed gate waits for it, after the storeys behind it */ : atDoor.has(s) ? (s.places.some((p) => p.covers.includes(this.doorAt ?? '')) ? -160 : -150) + Math.min(...s.places.map((p) => this.away(s, p))) / 10 : Math.min(...s.places.map((p) => this.rank(s, p, sees, sight, here))) + this.aside(s)), first: this.e.unseen && needs(s) ? 0 : 1 })).filter((x) => x.k < 1030 && (!this.mouth || this.covered || this.looksOut(x.s, this.mouth) || this.underfoot(x.s, feet)) /* a closed mouth opens first: the near form of the bridges and the shaft shared the line with what it waits for */ && (line !== 'dark' || ends(x.s)) && (!this.covered || needs(x.s) || !veil && !this.outdoors && !x.s.far && x.s.places.some((p) => this.seen(x.s, p, sees, sight)))).sort((a, b) => a.first - b.first || a.k - b.k)
    // the room that ends the dark, or the one ahead, has the line for itself: files of others that are still on their way are broken off
    if (this.pictures.bound) { const keeps = (s: Suite) => this.trip.includes(s) || (line === 'dark' ? ends(s) : veil ? needs(s) : this.needed(s, here, sight)) || this.onto(s) !== null || this.enters(s) === 0 || this.underfoot(s, feet) || atDoor.has(s) || (!!this.mouth && this.looksOut(s, this.mouth)); for (const s of this.suites) if (s.state === 'coming' && s.stop && !s.stop.signal.aborted && (s.cuts ?? 0) < CUTS && !keeps(s)) { s.cuts = (s.cuts ?? 0) + 1; s.stop.abort() } if (this.next.busy) { const l = new Set(this.suites.filter(keeps).flatMap((s) => listsOf(s.info).map((f) => f.file))); this.next.cut((u) => l.has(u)) } }
    if (idle) { const x = all.find((q) => (line === 'dark' ? ends(q.s) : needs(q.s))); if (x) { void this.bring(x.s); return } }
    if (flies) { this.next.want([]); return }
    // so does what the closed leaves to the hall below wait for; what is on its way already runs to its end, and nothing else begins until all of it does
    { const x = porch.filter((s) => s.state === 'away' && now - s.lost > 15000), on = porch.filter((s) => s.state === 'coming').length; if (x.length || on) { for (const s of x.slice(0, Math.max(0, (this.small ? 3 : 6) - on))) void this.bring(s); this.next.want([]); return } }
    // what the closed mouth of a bell waits for comes side by side: one after the other, the parts of the Hold alone took 20 s at a line that was half empty
    if (shut) { const on = this.suites.filter((s) => s.state === 'coming').length; for (const { s } of all.slice(0, Math.max(0, (this.small ? 3 : 6) - on))) void this.bring(s); this.next.want([]); return }
    // the room behind the door ahead begins beside whatever is on its way, and the one behind it after it
    const path = !this.covered && !this.way && this.wayFirst, lone = path ? all.filter((x) => this.onto(x.s) !== null).sort((a, b) => this.onto(a.s)! - this.onto(b.s)!) : [], onIts = path ? this.suites.filter((s) => s.state === 'coming' && this.onto(s) !== null).length : 0; for (const { s } of lone.slice(0, Math.max(0, (this.small ? 1 : 2) - onIts))) void this.bring(s)
    const bells = this.suites.some((s) => s.state === 'coming' && this.farBell(s)) /* a bell seen from a flight goes before the storeys, which are seen only at its top */
    // on the way to the next room only what is lacking where one stands goes beside it: under the cover the storeys count too, on foot they would fill the line
    const must = (s: Suite) => (path ? this.needed(s, here, sight) : needs(s))
    // the storeys behind the gate ahead wait for nothing but the rooms one stands in while it is dark: they begin beside whatever is on its way, some side by side, for the gate waits for all of them
    if (!this.covered && line !== 'dark') for (const x of all.filter((q) => this.gateNext(q.s) && !((path || bells) && this.besideStairs(q.s) !== null) /* on the stairs the next room goes before it */).slice(0, Math.max(0, (this.small ? 1 : 3) - this.suites.filter((s) => s.state === 'coming' && this.gateNext(s)).length))) void this.bring(x.s)
    // and so does the gong, once the light storeys have begun: it stood last in the line of the finer rooms, of which one comes after the other, and the closed gate waited for them
    if (!this.covered && line !== 'dark' && this.gateOf && this.lacksGong(this.gateOf) && !all.some((q) => q.s.state === 'away' && this.gateNext(q.s))) { const x = all.find((q) => q.s.id === GONG && q.s.state === 'away'); if (x) void this.bring(x.s) }
    const waited = (s: Suite) => (path ? must(s) : (s.far && inShaft(s.far) ? needs(s.far) : needs(s) && !(inShaft(s) && lightOf(s))) || this.underfoot(s, feet)), idles = (l: Suite[]) => l.filter((s) => this.stuck(s)).length
    // the light forms of the bells come beside all else, and until the last of them has begun nothing begins but what the visitor stands in or rides through
    const lights = all.filter((x) => x.s.state === 'away' && this.standIn(x.s) && (!path || must(x.s) || atDoor.has(x.s) /* the door to the bridge opens when they are here too: they began only when the bridge had come */)), forms = this.suites.filter((s) => s.state === 'coming' && this.standIn(s)), lane = this.covered ? 0 : Math.max(0, (this.small ? 2 : 4) - forms.length), more = this.covered ? 0 : Math.max(0, (this.small ? 2 : 4) - forms.length + idles(forms)); for (const { s } of lights.slice(0, lane)) void this.bring(s); for (const { s } of lights.filter((x) => waited(x.s)).slice(0, more)) if (s.state === 'away') void this.bring(s)
    // so does what the hall needs, two at a time, once those have begun and nothing is lacking that stands in the open air
    // what the closed door hides that somebody stands before or comes up to waits for no room that is only on its way: it begins beside them
    if (atDoor.size && !this.covered) for (const { s } of all.filter((x) => atDoor.has(x.s) && x.s.state === 'away').slice(0, Math.max(0, (this.small ? 1 : 3) - [...atDoor].filter((s) => s.state === 'coming').length))) void this.bring(s)
    const inner = this.covered || lights.length > lane || [...atDoor].some((s) => s.state !== 'here' && !s.gave) || all.some((x) => this.farBell(x.s) && !this.standIn(x.s)) ? [] : all.filter((x) => x.s.state === 'away' && (!path || must(x.s))).map(({ s }) => ({ s, k: this.early(s) })).filter((x): x is { s: Suite; k: number } => x.k !== null && !(line && x.k >= 100) && !(bells && this.besideStairs(x.s) !== null)).sort((a, b) => a.k - b.k), early = this.suites.filter((q) => q.state === 'coming' && this.early(q) !== null), two = (this.small ? 1 : 2) - early.length; for (const { s } of inner.slice(0, Math.max(0, two))) void this.bring(s); for (const { s } of inner.filter((x) => waited(x.s)).slice(0, Math.max(0, two + idles(early)))) if (s.state === 'away') void this.bring(s)
    const due = this.covered ? all : all.filter((x) => x.s.state === 'away' && !this.standIn(x.s) && this.early(x.s) === null && (!path || must(x.s) || this.onto(x.s) !== null || this.enters(x.s) === 0) && (lights.length <= lane || needs(x.s) || this.onWay(x.s) || this.enters(x.s) === 0) && (line !== 'ahead' || !!x.s.far || this.needed(x.s, here, sight) /* not all that is in sight: the near form of a bell beside the way is as heavy as the hall */ || this.onWay(x.s) || this.underfoot(x.s, feet) || this.enters(x.s) === 0)), next = standFirst(due, this.awaited), others = this.suites.filter((s) => s.state === 'coming' && (this.covered || (!this.standIn(s) && this.early(s) === null))), busy = (this.covered ? this.count : others.length) - (next && waited(next.s) ? idles(others) : 0)
    // the bridge in whose doorway somebody stands in the dark waits for no turn at all
    { const x = due.find((q) => this.underfoot(q.s, feet)); if (x) { void this.bring(x.s); return } }
    // whoever stands in the dark does not wait until another room is done: the one around him begins beside it
    // and of several rooms in sight, as on the gong, some come side by side
    const asks = (s: Suite) => (this.e.hidden && needs(s)) || this.onWay(s) || this.bound(s)
    // the hall one is set down in waits for nothing that is on its way already: by a link to the Cymbals three light forms from the start of the page kept the open air back for 13 s
    if (this.covered && !this.way) { const x = all.find((q) => this.ownHall(q.s)); if (x) { void this.bring(x.s); return } }
    // on a bridge the great Bell comes beside the light forms of the eight, not after them: the cover waits for both
    if (this.e.hidden && this.onBridge && !this.small && this.suites.filter((s) => s.state === 'coming' && !s.far && asks(s)).length < 3) { const x = due.find((q) => !q.s.far && asks(q.s)); if (x) { void this.bring(x.s); return } }
    if (busy && next && asks(next.s)) { const own = this.suites.filter((s) => s.state === 'coming' && asks(s)).length; if (own < (this.small ? 2 : next.s.far && this.e.hidden ? 6 : 3) && (busy <= own + 1 || !own)) { void this.bring(next.s); return } }
    // the room the visitor walks into next begins beside the others, and one that takes long does not hold up the rest
    if (!this.covered && !this.way) { const soon = due.map((x) => ({ x, t: this.enters(x.s) })).filter((q) => q.t < SOON.begins).sort((a, b) => a.t - b.t)[0], go = soon && busy < (this.small ? 2 : 3) ? soon.x : busy === 1 && this.suites.every((s) => s.state !== 'coming' || now - (s.since ?? now) > (this.nextOn(s) === null ? SOON.long : SOON.steps)) ? next : undefined; if (go) { void this.bring(go.s); return } }
    const filesOf = (s: Suite) => [...listsOf(s.info).filter((_, k, l) => k !== laterOf(l)).map((l) => l.file), ...(s.info.crowd ? [s.info.crowd.file] : [])]
    if (busy) { this.next.want((next ? [next, ...due.filter((x) => x !== next)] : due).flatMap(({ s }) => filesOf(s)), new Set(due.filter(({ s }) => atDoor.has(s) || (this.covered ? needs(s) : line === 'dark' && ends(s))).flatMap(({ s }) => filesOf(s)))); return } if (next) { void this.bring(next.s); return }
    { const x = this.covered || this.count ? undefined : this.suites.find((s) => this.beside?.has(s.id) && s.state === 'away' && this.gone(s.out) && now - s.lost > (s.gave ? 60000 : 15000) && settles(this.cost(s), held + promised, most)); if (x) { void this.bring(x); return } }
    this.next.want([])
  }
  /** What a better place for the eye before an opened work needs: it comes when nothing else is waited for, and only where nothing has to go for it. */
  beside: ReadonlySet<string> = new Set()
  /** Whether a room out of sight would stay if it were fetched now: it was not thrown out while the visitor stood here, and one far off fits without another having to go. */
  private lasts(s: Suite, held: number, most: number) { return this.gone(s.out) && (s.places.some((p) => this.away(s, p) <= PASSED.hard) || settles(this.cost(s), held, most)) }
  /** Whether room has to be made: then works in the distance give up sizes nobody can see, too. */
  full = false
  /** Whether more is held than should be. Then what was passed goes sooner, and also while other rooms load. */
  over = false
  /** The room that was seen longest ago goes, or pictures finer than anybody can see them from here. One at a time. */
  private makeRoom(held: number, now: number, sight: Seen | null = this.e.sight ?? null, hand = false): boolean {
    // what is needed here may have been out of sight for a while: thrown out it would be asked for again at once, and the view go dark for it
    const wanted = (s: Suite) => this.trip.includes(s) || this.atDoor(s) || (this.isHull(s.far ?? s) && this.bridgeIn(sight)) || (!this.way && !!sight && this.needed(s, get().zone, sight, this.covered && onGong(get().zone), this.covered))
    const hard = hand || this.over || !!this.way, old = this.count && !hard ? undefined : this.suites.filter((s) => s.state === 'here' && !(this.farBell(s) && (this.toBells || s.far!.state === 'here')) && now - s.seen > (hard ? 6000 : 25000) && (s.places.every((p) => this.away(s, p) > (hard ? PASSED.hard : PASSED.soft)) || (s.far?.state === 'here' && !inShaft(s.far))) && this.spared(s) && !wanted(s) && !this.missedIf(s, sight)).sort((a, b) => a.seen - b.seen)[0]; if (old) { for (const p of old.places) this.stands(old, p, false); this.clear(old); old.freed = held - this.held; old.out = this.e.camera.position.clone() }
    return !!old
  }
  /** Under the cover: whether it would wait for this room, or for its other form, once this one is given back. While both are here neither is asked for, and both went one after the other. */
  private missedIf(s: Suite, sight: Seen | null) { if (!this.covered || this.way || !sight || s.state !== 'here') return false; const z = get().zone; s.state = 'away'; renew(); try { return this.suites.some((q) => (q === s || q.far === s || s.far === q) && q.state !== 'here' && this.needed(q, z, sight, onGong(z), true)) } finally { s.state = 'here'; renew() } }
  /** Makes room for what is taken into the hand, before it is laid on the card: rooms go that are not needed here, one after the other, until it fits or none is left. */
  roomFor(bytes: number) { while (this.held + bytes > this.most && this.makeRoom(this.held, performance.now(), undefined, true)); }
  /** A storey of the shaft goes only when its light far form is here to stand in for it, or will not come at all; so does a bell, wherever one is. */
  private spared(s: Suite) { const f = this.suites.find((q) => q.far === s); if (!inShaft(s) && !(f && this.farBell(f))) return true; return !f || f.state === 'here' || !!f.gave }
  private get solid() { return this.suites.reduce((n, s) => n + s.solid, 0) }
  /** All that the museum holds, bytes, by kind: on the graphics card, and what lies here still packed. */
  get kinds() { return this.said.of('kinds', () => { const p = this.pictures; return { rooms: p.weight, shapes: this.solid, lamps: this.suites.reduce((n, s) => n + s.grids.reduce((k, g) => k + sizeOf3(g.vector) + sizeOf3(g.colour), 0) + Object.values(s.shades ?? {}).reduce((k, q) => k + sizeOf3(q.uShade.value), 0), 0), works: this.e.works.weight, targets: this.e.post.weight, packed: p.packed + this.next.weight } }) }
  /** Bytes that may still come before it is too much. */
  get room() { return this.most - this.held }
  get held() { return Object.values(this.kinds).reduce((n, k) => n + k, 0) }
  private turnWord = 0
  /** Which of three pictures the next one is: what is reckoned only now and then keeps out of each other's way. */
  get thirdOf() { return this.turnWord % 3 }
  private howFar?: Ways
  private view = new THREE.Frustum()
  private seenBy = new THREE.Matrix4()
  /** A polished floor mirrors only what stands high about it, and not the core of the great bell: so what the core hides from the eye is there for the mirror all the same, in its lightest form. `on`: before the mirror is drawn. */
  mirrored(on: boolean) {
    for (const back of this.lent.splice(0)) back()
    if (on && this.onPlate) { const y = P.THE_GONG.y; for (const { s, p } of this.storeys) { /* only the storeys low over the plate, and in their lighter shape: the mirrored picture is small */
      if (s.box.max.y < y + 1 || s.box.min.y > y + TALL) { if (p.root.visible) { p.root.visible = false; this.lent.push(() => { p.root.visible = true }) } continue }
      for (const c of p.cells) { const was = c.at, k = Math.max(was, Math.min(1, c.lists.length - 1)); if (was < 0 || k === was) continue; const show = (n: number) => c.lists.forEach((l, i) => l.forEach((o) => { o.visible = i === n })); show(k); this.lent.push(() => show(was)) }
    } }
    /* the table speaks of the mirror of one floor; under another all is drawn */ const known = !on || !this.veil || this.floorNow === this.floorId
    for (const s of this.suites) for (const p of s.places) { if (p.hid) p.root.visible = on && !(p.gone && known); if (!p.parts?.said || (on && !p.root.visible)) continue; /* put back in any case: a room may be hidden for another reason */ if (known && this.known) for (const q of p.parts.odd) put(q.m, on ? q.below : q.eye); else for (const q of p.parts.list) put(q.m, !on && q.n !== undefined && p.parts.said.eye.has(q.n)) }
    this.known = known
  }
  show(sees: readonly P.ZoneId[], dt: number, sight: Seen | null = null) {
    this.howFar?.step(this.e.camera.position, AIMS); if (++this.turnWord % AIMS === 0) this.aim(); this.pictures.step(dt); this.reflect(); this.lend(); this.tall.value = this.e.post.scene.height || 720
    const eye = this.e.camera.position, gong = P.THE_GONG, docked = gong.aloft && gong.still, now = performance.now(), own = this.suites.some((s) => s.id === GONG && s.state === 'here'), hall = get().zone === 'dancer', calm = get().still, local = new THREE.Vector3(), bare = flameless(this.standing, eye); for (const id of ['iron', 'thread']) thrownIn(id)?.step(now / 1000, this.e.hours.at, calm); yields(get().zone, dt); this.pit.stands(own || gong.aboard({ x: eye.x, y: eye.y - P.EYE, z: eye.z }) || !this.suites.some((s) => s.id === GONG && !s.gave), dt, this.e.unseen); this.inside = this.within(eye); for (const s of this.suites) if (s.far && inShaft(s.far) && (inTube(sight) || this.besideStairs(s) !== null)) s.seen = now // it stays loaded wherever the shaft can be seen, or will be at the top of the flight
    this.grow(dt, sees, sight, eye); for (const s of this.suites) for (const p of s.places) {
      const on = s.state === 'here' && (this.filmed && this.small8((s.far ?? s).places[Math.max(0, s.places.indexOf(p))]) ? this.flown(s, p) : this.seen(s, p, sees, sight) || (!!s.far && this.grows.has(s.far))) && !this.lone(s); const was = p.hid && !p.veiled; p.veiled = on && this.unveil(s, p); p.hid = on && (p.veiled || this.behind(s, eye)); p.root.visible = on && !p.hid; if (on) s.seen = now; if (!on) { p.air.rest(); continue } if (p.root.visible && p.deep && this.turnWord % AIMS === 3) sparing(p.deep, eye)
      if (p.under?.length) throughDoors(s.id, p.under, this.e.camera); this.swing(p, dt); this.pick(s, p, was && !p.hid); if (p.outer.length && s.info.hull) { local.copy(eye).applyMatrix4(p.light.uFrame.value as THREE.Matrix4); const n = beneath(s.info.hull, local.x, local.y, local.z) ? 0 : Infinity; for (const m of p.outer) m.geometry.setDrawRange(0, n) } if (p.through) { const out = !p.covers.includes(this.home) && outOfDrum(eye.x, eye.y, eye.z); for (const t of p.through) t.g.setDrawRange(0, out ? t.within : Infinity); if (p.lampsIn && p.flames) (p.flames.geometry as THREE.InstancedBufferGeometry).instanceCount = p.lampsIn[out ? 0 : 1] } if (p.blades) for (const t of p.blades) t.g.setDrawRange(0, t.out(eye.x, eye.y, eye.z) ? t.within : Infinity); if (p.folk) { const c = this.e.camera; this.view.setFromProjectionMatrix(this.seenBy.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); p.folk.step(local.copy(eye), reach(this.e.post.scene.height || 720, c.fov), this.view) } if (!calm) for (const m of p.motion) m.tick(this.e.u.uTime.value as number); for (const c of p.coals) c.glow.copy(c.own).multiplyScalar(calm ? 1 : glowOf(c.by, this.e.u.uTime.value as number)); if (p.shake) { local.copy(eye).applyMatrix4(p.light.uFrame.value as THREE.Matrix4); if (calm) p.air.rest(); else { p.air.step(local.x, local.y, local.z, dt); p.shake.uTime.value += dt } p.air.write(p.shake.uVisitor.value, local.x, local.y, local.z) } if (p.sparks) p.sparks.visible = !calm; if (p.flames) { p.flames.visible = true; if (s.id === 'outside') for (const f of p.flames.children) f.visible = !this.inside && !bare } p.glass?.step(this.e.held?.slot.id ?? null, dt); for (const t of p.tray) t.visible = docked && !own
      for (const m of p.steps) (m.userData.fullBowls as ((c: THREE.Camera) => void) | undefined)?.(this.e.camera)
      for (const m of p.steps) if (m.userData.beyond) m.visible = this.hallsAt(m.userData.side as number); else if (m.userData.dusk) { const k = (m.material as THREE.RawShaderMaterial).uniforms.uDusk; const first = !m.userData.met; m.userData.met = true; /* drawn for the first time with all behind it here it stands open: a hall that came behind its patterned gate showed its own dark leaf there for half a second, with its flames shining through */ k.value = this.fromBridge(m) ? 0 : dusk(k.value as number, this.leafOpen(m), dt, first || calm || this.e.unseen /* who stood in the dark before it finds it open */); m.visible = k.value > 0 && !(m.userData.own && this.suites.some((q) => q.id === m.userData.own && !q.gave)); const f = (m.material as THREE.RawShaderMaterial).uniforms.uFace; f.value = faceOf(f.value as number, m.userData, gong.state === 'moving', dt, calm) }
      p.waves?.step(); if (p.wake) this.awake(s, p, local.copy(eye).applyMatrix4(p.light.uFrame.value as THREE.Matrix4), p.zones.has(get().zone), dt, calm)
      for (const m of p.steps) if (m.userData.shines) (m.material as THREE.RawShaderMaterial).uniforms.uOpen.value = openOf(gong.gateAt(m.userData.shines) * this.pit.ready, this.plateBefore(s.id))
      for (const g of p.gates) { const k = g.id ? gong.gateAt(g.id) * this.pit.ready : gong.leaf; if (k === g.sunk) continue; g.sunk = k; g.node.visible = k < 0.985; g.node.matrix.copy(g.base).premultiply(new THREE.Matrix4().makeTranslation(0, -SUNK * k, 0)); g.node.updateMatrixWorld(true) }
      if (p.hinges.some((h) => !h.door)) { p.called = docked && hall ? p.called + dt : 0; const open = p.called > LEAVES_WAIT; if (open !== p.open) { p.open = open; tell({ k: 'leaves', open }) } }
      for (const h of p.hinges) { const want = h.door ? (!this.shut(h) && ((Math.hypot(eye.x - h.world.x, eye.z - h.world.z) < 3.4 && Math.abs(eye.y - h.world.y) < 3) || !!this.e.film?.soon?.some((q) => Math.hypot(q.x - h.world.x, q.z - h.world.z) < 2.4 && Math.abs(q.y - h.world.y) < 3)) ? 1 : 0) : p.open ? 1 : 0, was = h.open; h.open += Math.sign(want - h.open) * Math.min(Math.abs(want - h.open), dt / (h.door ? 1.1 : 6)); if (h.open === was) continue; const k = h.open * h.open * (3 - 2 * h.open); h.node.matrix.copy(h.base).premultiply(new THREE.Matrix4().makeTranslation(-h.at.x, -h.at.y, -h.at.z)).premultiply(new THREE.Matrix4().makeRotationAxis(h.axis, h.turn * k)).premultiply(new THREE.Matrix4().makeTranslation(h.at.x, h.at.y, h.at.z)); h.node.updateMatrixWorld(true) }
    }
    for (const s of this.suites) if (/^shaft-lamp(-far)?$/.test(s.id)) for (const p of s.places) if (p.root.visible) rideCeiling(p.root, gong.y, eye)
    this.closePit(sight) /* after the storeys, so that it is gone in the same picture in which the last of them is drawn */
    const veiled = new Set<string>(this.outdoors ? this.raw : []); if (Math.abs(eye.y) < BEYOND.level && this.halls) for (const c of INNER) veiled.add(c)
    for (const c of this.unbuiltFrom(eye)) veiled.add(c); if (this.suites.some((s) => this.lone(s))) veiled.add(BRIDGE)
    for (const s of this.suites) for (const p of s.places) for (const u of p.until) {
      const q = this.suites.find((r) => r.id === u.id); u.node.visible = standsIn(u.node, !!q && (q.places.some((r) => r.root.visible || r.hid) || under(q.info.above, eye.y)), u.cell)
      if (q && q.state !== 'here' && p.root.visible && u.node.visible) for (const r of q.places) for (const c of r.covers) veiled.add(c)
    }
    /* No gate shows the sky: its leaves stay closed until the hall behind them is here. */
    for (const s of this.suites) for (const p of s.places) for (const u of p.shutters) { const q = u.hall === null ? undefined : this.bySpace.get(u.hall); u.node.visible = standsIn(u.node, !!q && this.suites.some((r) => r.state === 'here' && r.places.includes(q)), u.cell) }
    /* The plain shaft gives way before the closed gate somebody stands at: the frame of its own door stood black before the leaves. */ { const g = this.doors.gates.find((q) => q.way && STOREY.test(q.to) && this.doors.shut(q.to) && eye.y > q.floor && eye.y < q.floor + 5 && Math.hypot(eye.x, eye.z) > plateAt(q.way)); this.e.plain?.gate(g ? { low: g.floor - 0.6, high: g.floor + 5, r: plateAt(g.way!) } : null) }
    this.e.plain?.shells(this.filmed || this.outdoors ? shellsOf(P.PLAN.bells.filter((b) => (this.filmed || !get().eager) && !this.raw.has(b.id) && !(eye.y > b.lip && eye.y < b.high && Math.hypot(eye.x - b.centre[0], eye.z - b.centre[1]) < BELL + 1)).map((b) => b.id), this.suites.flatMap((s) => s.places.map((p) => ({ covers: (s.far ?? s).places[Math.max(0, s.places.indexOf(p))].covers, drawn: s.state === 'here' && (p.root.visible || !!p.hid) })))) : null); this.e.plain?.veil(veiled); this.e.plain?.dim(this.finished)
  }
  exposure(zone: P.ZoneId): number | null { let best = 1e9, e: number | null = null; for (const { s, p } of this.byZone.get(zone) ?? []) { if (s.state !== 'here') continue; const d = this.away(s, p); if (d < best) { best = d; e = 2 ** (s.info.expose ?? 0.5) } } return e }
  bare(sees: readonly P.ZoneId[], sight: Seen | null = null) { const now = performance.now(); return this.suites.some((s) => s.state !== 'here' && !s.gave && now - s.lost > 15000 && s.places.some((p) => this.seen(s, p, sees, sight))) }
  /** Whether the room of a zone is all here. One that failed to come is not here either: it is asked for again, and nobody sees its plain walls meanwhile. */
  there(zone: P.ZoneId, sight: Seen | null = null, all = false, tube = false) { return this.suites.every((s) => s.state === 'here' || !this.needed(s, zone, sight, all, tube)) }
  /** Of a zone, what can be seen from where one stands. The clock waits for these pieces and for no others: `stream` leaves flights of stairs that are out of sight for later, and throws out what nobody has seen for a while, so whoever waited for them would wait for ever. `all`: everything in sight, whatever zone it belongs to. The gong has railings and no walls: the storeys round it are its walls, and without them one would look into the open sky. `tube`: a cover over a start or a jump waits for every storey of the shaft in sight as well, at least in its light far form; on the gong, where it waits for the storeys themselves, only for one that will not come. And in the open air it waits for all that one sees across it, the small bells, the crossings, the Lip and the Hold, in the same light form. And it waits for the rooms of this zone that come into sight one step on, on a bridge for the hall behind the gate: the picture would go black again there. On the bridges a bell in the picture is waited for on foot too: its closed door never stands there without it; and a cover waits for the two nearest whichever way one looks. Who rides waits as well for the room into which the shaft is open where the plate is just now: its storey has no wall there. */
  /** The great gong itself, for whoever is set down in the hall or on a landing where it stands: the gate before it is open, and without it one would look into its pit. */
  private inGate(s: Suite, sight: Seen | null) { const c = this.e.camera.position; return this.e.unseen && s.id === GONG && !!sight?.rooms.has(GONG) && Math.hypot(c.x, c.z) < IN_GATE && Math.abs(c.y - P.EYE - P.THE_GONG.y) < 1.5 }
  /** The great bell's own hull and its rings, for whoever arrives on the Lip or on the Hold's decks: they belong to the open air by the chain, but they stand over every open place, and without them one would see their plain walls. */
  private overhead(s: Suite, zone: P.ZoneId, sight: Seen | null) { return (OUT_OF_DOORS.includes(zone) || zone === 'hold' || (this.e.unseen && TO_BELLS.includes(zone))) && (s.of ?? s).places.some((p) => p.covers.includes(HULL)) && !!sight && (sight.rooms.has(HULL) || (this.e.unseen && this.onBridge)) }
  /** What one sees of this zone after one step to any side. Reckoned once for each place, and only while the picture is covered: on foot it would cost every frame too much. */
  private stepOn(zone: P.ZoneId): ReadonlySet<string> {
    const { x, y, z } = this.e.camera.position, was = this.step_; if (was && was.zone === zone && Math.hypot(was.x - x, was.y - y, was.z - z) < 0.02) return was.rooms
    const rooms = new Set<string>(), floor = y - P.EYE
    for (let k = 0; k < 8; k++) for (const far of [STEP / 2, STEP]) { const u = x + Math.cos((k * Math.PI) / 4) * far, w = z + Math.sin((k * Math.PI) / 4) * far; if (!P.walkable(u, w, floor)) break; const on = P.groundY(u, w, floor); if (Math.abs(on - floor) > 0.8 || P.zoneIn(u, on + 1, w) !== zone) continue; for (const r of look({ x: u, y: on + P.EYE, z: w })?.rooms ?? []) rooms.add(r) }
    this.step_ = { x, y, z, zone, rooms }; return rooms
  }
  private step_: { x: number; y: number; z: number; zone: P.ZoneId; rooms: Set<string> } | null = null
  /** Before an opened work the eye may stand in the open air, where the table of sight says nothing. That is no reason to wait for every storey of the shaft. */
  private blindBefore(zone: P.ZoneId, sight: Seen | null) { return !sight && zone !== GONG && !!get().open }
  /** Whether one stands in a room that goes over into this one without a door: the bridge of the Market; or on that bridge, where the wall of the great bell belongs to it, which lies with the open air. It was no part of the zone one stood in, so nothing waited for it, and where it should have stood there were clouds behind a net. */
  private opensOnto(s: Suite, sight: Seen | null) { return !!sight && !s.far && !s.of && !s.gave && s.state !== 'here' && (s.id === WALL ? this.standing.some((id) => BRIDGES.has(id) || ON_IT.test(id)) : s.places.some((p) => p.covers.some((c) => sight.rooms.has(c) && this.standing.some((id) => BRIDGES.get(id) === c)))) }
  /** What stands across the open air and is seen under the rim of a small bell or through the door to a bridge: the Hold with its outer wall, and the Lip. The cover waits for its light form, or a strip of open sky stood in its place; where that will not come, for the thing itself. On foot it darkens nothing. */
  private shellSeen(s: Suite, zone: P.ZoneId, sight: Seen | null) {
    if (!this.e.unseen || !sight || s.gave || s.of || !(BELLS.includes(zone) || TO_BELLS.includes(zone) || zone === GONG)) return false; const own = s.far ?? s, light = s.far ? s : this.suites.find((q) => q.far === s); if (own.state === 'here' || (!s.far && (!light || light.state === 'here' || !light.gave))) return false
    return this.isHull(own) ? this.bridgeIn(sight) : BELLS.includes(zone) && own.places.some((p) => p.covers.some((c) => SHELL.test(c) && sight.rooms.has(c)))
  }
  /** Whether the visitor has come near to a small bell: there it is waited for again, whoever would not wait. */
  private closeTo(s: Suite) { const b = this.farBell(s) ? P.PLAN.bells.find((q) => s.far!.places.some((p) => p.covers.includes(q.id))) : null, c = this.e.camera.position; return !!b && Math.hypot(c.x - b.centre[0], c.z - b.centre[1]) < BELL * 3 }
  /** The leaves behind which somebody is set down: he stands in the doorway, between the closed leaf and the border of the next room. He has not walked through it, so nothing had asked for what it hides, and the room he names is still the one before the leaf: at the north door of the Round the cover lifted from a view into the bare walls of the landing. */
  private get overLeaves(): readonly Leaf[] {
    const c = this.e.camera.position; let on = this.over_; if (!on || on.x !== c.x || on.y !== c.y || on.z !== c.z) on = this.over_ = { x: c.x, y: c.y, z: c.z, l: (LEAVES ??= leavesOf()).filter((q) => (behindLeaf(q.way, q.level, c) ?? -1) > 0) }
    return on.l
  }
  /** The rooms that begin behind the closed leaf somebody is set down in. The cover waits for that one room, and not for what lies open or behind a further door beyond it: at the north door of the Round it went on through the landing and the shut door to the bridge, out to every small bell, and took 70 s where the hall alone takes 17. */
  private get onlyThat(): ReadonlySet<string> { const zone = get().zone; return new Set(this.overLeaves.map((q) => q.way.to).filter((id) => ROOM.get(id)?.zone !== zone)) }
  /** Whether closed gates hide this room from the gong while it is not here: all but the gong, the shaft, the Round and the Fire, which lie open to it, and the hall at whose level one is set down. The cover asked for whatever the table of sight names from there, some forty rooms, a hundred seconds; who steps onto the gong from the hall sees the same picture with a dozen. */
  private behindGates(s: Suite, sight: Seen | null) {
    if (!this.covered || this.way) return false; const y = this.e.camera.position.y - P.EYE, own = s.far ?? s.of ?? s, stop = P.THE_GONG.stops.find((q) => Math.abs(q.y - y) < 1.5)?.id
    return own.places.some((p) => p.covers.some((c) => !!sight?.rooms.has(c))) && own.places.every((p) => p.covers.length > 0 && p.covers.every((c) => c !== GONG && c !== 'shaft' && c !== 'round' && !/^fire(?:-hall|$)/.test(c) && !(stop && c.startsWith(`${stop}-hall`))))
  }
  /** Every room one sees by turning round where one is set down, as far as no closed leaf, no closed mouth of a bell and no plate over the pit hides it, and that stands there in neither form: from room to room through every open passage. A passage out onto the bridges has no leaf: from the stairs beside it, from the ring of bridges and from the sill of a bell one saw the open sky where the Lip or the next bell belongs. */
  /** The cover has waited for these in vain, while nothing was on its way: it asks for them no longer, until it has lifted. */
  released = false
  /** Whether nothing that was asked for is on its way any more. */
  get nothingComes() { return !this.count && this.suites.every((s) => s.state !== 'coming') }
  /** Under the cover: what it waits for and nobody has asked for is asked for now, whatever the order of the line says. Gives their names. */
  asksFor(zone: P.ZoneId, sight: Seen | null, all: boolean, tube: boolean, now: number): string[] { const l = this.suites.filter((s) => s.state === 'away' && !s.gave && now - s.lost > 15000 && this.needed(s, zone, sight, all, tube)); for (const s of l) void this.bring(s); return l.map((s) => s.id) }
  private get openly(): ReadonlySet<Suite> {
    return this.said.of('openly', () => {
      const out = new Set<Suite>(), sight = this.e.sight ?? null; if (this.released || !sight || !this.covered || this.way || this.e.flight || this.e.film?.playing) return out
      const of = (id: string) => this.suites.filter((s) => !s.far && !s.of && s.places.some((p) => p.covers.includes(id))), whole = (id: string) => of(id).some((s) => s.state === 'here'), light = (id: string) => this.suites.some((q) => !!q.far && q.state === 'here' && of(id).includes(q.far)), leaves = (LEAVES ??= leavesOf()), over = this.overLeaves, air = this.suites.some((s) => this.lacksAir(s)), bells = !OUT_OF_DOORS.includes(get().zone) /* out there a small bell fades in when it is finished */
      const went = (a: string, b: string) => this.suites.some((s) => s.state === 'here' && s.places.some((p) => p.steps?.some((m) => { const l = m.userData.leaf as Leaf | undefined; return !!l && l.way.from === a && l.way.to === b && !!m.userData.went }))) /* open already: it does not close again */, through = (id: string) => whole(id) || ((id.startsWith('cross-') || (bells && BELLS.includes(id))) && light(id)) /* the ring of bridges hides nothing, in either form, and past a bell one sees the next */, beyond = this.onlyThat, row = this.standing.filter(through), met = new Set<string>(row)
      for (let a = row.pop(); a; a = row.pop()) for (const { a: p, b: q } of P.LAYOUT.doors) {
        const b = p === a ? q : q === a ? p : null; if (!b || met.has(b) || !sight.rooms.has(b) || a === GONG || b === GONG || (this.mouth === a && b.startsWith('cross-')) || (!bells && BELLS.includes(b)) || (beyond.has(a) && !b.startsWith('cross-') && !OPEN_AIR.includes(ROOM.get(b)?.zone ?? 'link')) /* only the open air, where that room's own door to it stands open */) continue
        const leaf = leaves.filter((l) => l.way.from === a && l.way.to === b), past = leaf.some((l) => over.includes(l)), there = whole(b); if (leaf.length && !past && (!there || (air && overTheAir(a, b)) || (this.bridgeAt(b).length > 0 && !went(a, b)))) continue
        met.add(b); if (through(b)) row.push(b); else if (!light(b)) for (const s of of(b)) if (!s.gave) out.add(s)
      }
      return out
    })
  }
  private over_: { x: number; y: number; z: number; l: readonly Leaf[] } | null = null
  private needed(s: Suite, zone: P.ZoneId, sight: Seen | null, all = false, tube = false): boolean { if (all && zone === GONG && this.behindGates(s, sight)) all = false; if (zone === GONG && !s.far && inShaft(s) && get().eager && this.covered && this.suites.some((q) => q.far === s && !q.gave)) return false /* who would not wait goes in with the light forms of the storeys, as whoever steps onto the gong from the hall */; if (this.past && this.hides(this.past.leaf, s)) return true; if (this.overLeaves.some((q) => this.hides(q, s) && this.suites.some((r) => r.state === 'here' && !r.far && !r.of && r.places.some((p) => p.covers.includes(q.way.from))) /* the room with the leaf first */) && this.covered && !this.way && !this.e.flight && !this.e.film?.playing) return true; if ((s.far ?? s).places.some((p) => p.covers.some((c) => unleaved().has(c))) && (s.far ? !s.gave && s.state !== 'here' && this.openly.has(s.far) : this.openly.has(s) && !this.suites.some((q) => q.far === s && !q.gave))) return true /* its light form is enough where it has one */; if (zone === 'hold' && !tube && this.standing.some((id) => id.startsWith(BRIDGE)) && this.lacksAir(s)) return true /* on foot only the Hold's own rooms were asked for there: at the end of the bridge the core stood black over the clouds, without a floor before it */; if (tube && this.e.unseen && s.state !== 'here' && this.leavesAhead().some((q) => this.hides(q.leaf, s))) return true; if (get().eager && s.far && s.state !== 'here' && OUT_OF_DOORS.includes(zone) && !s.gave && !this.lacksWays(s, zone) && !this.closeTo(s)) return false /* who would not wait stands in the open air before what is far off there is here: a small bell is not seen until it is finished, and then fades in */; if (this.behindShut(s, sight) || (tube && (this.behindGate(s) || this.overGong(s)))) return false; if (this.opensOnto(s, sight)) return true; if (tube && this.shellSeen(s, zone, sight)) return true; if (tube && !s.far && !s.gave && (this.overhead(s, zone, sight) || this.inGate(s, sight))) return true; if (tube && this.e.unseen && !s.gave && this.lacksWays(s, zone)) return !!s.far || !this.suites.some((q) => q.far === s && !q.gave) /* under the cover their light form alone is asked for */; if (s.far) return !s.gave && (((tube || (get().eager && zone === GONG && this.covered)) && (inShaft(s.far) ? (!all || !!s.far.gave) && !this.blindBefore(zone, sight) : OUT_OF_DOORS.includes(zone) && this.standsOut(s.far))) || (this.farBell(s) && TO_BELLS.includes(zone) && ((tube && this.e.unseen) || (this.inPicture(s) && (tube || all || !enclosed(this.standing, this.e.camera.position)))) && !s.far.places.some((p) => p.zones.has(zone)))) && s.places.some((p, i) => (tube && this.e.unseen && this.farBell(s) && s.far!.state !== 'here' && this.onBridge) || this.seen(s, p, P.SEES[zone], sight) || (tube && this.e.unseen && s.far!.state !== 'here' && this.farBell(s) && (s.far!.places[i] ?? s.far!.places[0]).covers.some((c) => this.stepOn(zone).has(c)))); const ride = !all && zone === GONG && !!sight && wallless(s.info, this.e.camera.position.y); if (!tube && !s.gave && this.lightDoes(s)) return false; const floor = tube || all ? null : grounded(zone, () => this.standing); if (floor && !s.gave && this.underfoot(s, floor) && this.lacksWays(s, zone)) return true /* in the doorway to a bridge that is not here one would stand over the open sky */; return !s.gave && s.places.some((p) => floor && !p.covers.some((c) => floor.includes(c)) ? false : all || ride ? this.seen(s, p, (sight?.zones as readonly P.ZoneId[] | undefined) ?? P.SEES[zone], sight) : this.seen(s, p, [zone], null) && (!sight || (tube && this.e.unseen && (zone === 'round' || p.covers.some((c) => this.stepOn(zone).has(c)))) || this.seen(s, p, [zone], sight))) }
  /** What of all that the dark waits for stands in no form at all, and the hall one stands in even when it was given up: without it one would see the open sky, or have no floor. No waiting ends the dark over that. A room that stands in its light form, or lacks only works, holds nobody for ever. */
  hollow(zone: P.ZoneId, sight: Seen | null): Suite[] {
    const lone = (s: Suite) => s.state !== 'here' && !this.suites.some((q) => (q.far === s || s.far === q) && q.state === 'here'), l = this.suites.filter((s) => lone(s) && this.needed(s, zone, sight)), on = this.standing, round = this.suites.filter((s) => !s.far && !s.of && !inShaft(s) && s.places.some((p) => p.covers.some((c) => on.includes(c)))), at = round.filter((s) => s.places.some((p) => p.zones.has(zone))), own = at.length ? at : round /* on a sill the zone may still be that of the room one comes from */
    return !own.length || own.some((s) => !lone(s)) ? l : [...new Set([...l, ...own])]
  }
  /** The rooms that are still waited for. */
  awaits(zone: P.ZoneId, sight: Seen | null = null, all = false, tube = false) { return this.suites.filter((s) => s.state !== 'here' && this.needed(s, zone, sight, all, tube)).map((s) => s.id) }
  /** Whether all pictures of a room on its way are listed, and told how fine they have to be. Before that the first one or two stand for all of them: a third of the Heavens counted as three quarters, and the number, which never goes back, stood still for 17 s. */
  private listed(s: Suite) { return (s.made ?? 0) >= MADE.dressed }
  private partHere(s: Suite) { if (s.state !== 'coming') return s.state === 'here' ? 1 : 0; const l = this.listed(s) ? s.pictures.filter((p) => p.want < 90) : [], files = listsOf(s.info); return comingOf(shareOf({ files: files.length, got: s.got, coming: files.reduce((n, q) => n + comeOf(q.file), 0), pictures: l.length, held: l.filter(usable).length, drawing: l.reduce((n, p) => n + (usable(p) ? 0 : p.coming), 0) }), s.made ?? 0) }
  /** How much of it is here, 0 to 1. */
  share(zone: P.ZoneId, sight: Seen | null = null, all = false, tube = false) { const need = this.suites.filter((s) => this.needed(s, zone, sight, all, tube)); return need.length ? need.reduce((n, s) => n + this.partHere(s), 0) / need.length : 1 }
  /** How many steps of work the rooms still waited for have done. When all their files and pictures are here their shapes are made ready one by one; on a slow computer that takes longer than nothing may move, and the share stands still meanwhile. */
  steps(zone: P.ZoneId, sight: Seen | null = null, all = false, tube = false) { return this.suites.reduce((n, s) => n + (s.state !== 'here' && this.needed(s, zone, sight, all, tube) ? (s.steps ?? 0) + (this.listed(s) ? 0 : s.pictures.filter(usable).length /* the number does not show them yet; whoever waits for a sign of life does */) : 0), 0) }
  get sky() { for (const s of this.suites) if (s.sky && s.state === 'here' && s.sky.top < 90) return s.sky.held.value; return null }
  /** Whether a room is on its way. */
  get loads() { return this.count > 0 }
  get idle() { return !this.count && this.pictures.idle && !this.pictures.list.some((p) => p.want < 90 && p.lacks && !p.failed) }
  dispose() { this.dead = true; this.leave.abort(); this.next.stop(); for (const s of this.suites) { s.stop?.abort(); this.clear(s) } this.root.removeFromParent(); this.pictures.dispose(); this.flames.dispose(); this.embers.dispose(); for (const t of Object.values(this.cubes)) t.dispose() }
}
const sizeOf3 = (t: THREE.Texture) => { const i = t.image as { data?: ArrayBufferView | null } | null; return i?.data?.byteLength ?? 0 }
const suiteOf = (id: string, info: PackedRoom): Suite => ({ id, info, places: [], state: 'away', got: 0, late: -1, pictures: [], light: null, lightMetres: 0.02, points: [], seen: 0, lost: -1e9, box: info.bounds ? new THREE.Box3(new THREE.Vector3(...info.bounds.min), new THREE.Vector3(...info.bounds.max)) : new THREE.Box3(), grids: [], sky: null, grain: 0.625, solid: 0, freed: 0 })
/** The rings as a room without a floor: their own shapes and their own small picture of light; the skins, the lamps, the panorama and the sky are those of the open air. */
export const ringsOf = (o: PackedRoom, own: NonNullable<PackedRoom['rings']>): PackedRoom => ({ covers: [], hull: o.hull, captures: o.captures, sky: o.sky, beams: o.beams, bounds: o.bounds, expose: o.expose, gleams: o.gleams, skins: o.skins, ...(o.polished && { polished: { ...o.polished, skins: [] } }), ...own })
/** A storey of the shaft in its light far form: its own shape for the distance, with its own light, lamps and skins, so it is the same place in fewer triangles. It stands there whenever the storey itself is not here. */
export const farOf = (o: PackedRoom): PackedRoom => ({ ...o, glb: o.far!, mid: undefined, distant: undefined, far: undefined, from: undefined, lists: undefined, named: undefined, apart: undefined, shades: undefined, lightParts: undefined })
const ASKS = 1000
/** The room whose hull is the wall of the great Bell. */
const WALL = 'outside'
/** The rooms across the open air that have an outside of their own to be seen, but for the small bells and the ways, which have rules of their own. */
const SHELL = /^(?:lip|span|hold-(?:out|bridge|east|west))(?:-|$)/
/** Whether the core of the great Bell, or the bells beside it, hide a place from whoever stands anywhere in a small bell: of the seven others the three farthest, but for a strip, and the parts of the Hold for the bells in the south. Only the ways and the rings, which go round everything, are seen from each. */
export function behindTheCore(bell: string, id: string): boolean {
  const key = `${bell} ${id}`, was = HIDDEN_BY.get(key); if (was !== undefined) return was; const from = P.PLAN.bells.find((b) => b.id === bell), bellTo = P.PLAN.bells.find((b) => b.id === id), out = ROOM.get(id)?.out.rings()[0]; let is = false
  if (from && id === OUTER) is = P.LAYOUT.rooms.every((r) => r.zone !== 'hold' || !/^hold-(?!bridge)/.test(r.id) || behindTheCore(bell, r.id)) /* the hull has no floor of its own: it stands round the halls */
  else if (from && bellTo) is = Math.hypot(bellTo.centre[0] - from.centre[0], bellTo.centre[1] - from.centre[1]) > Math.hypot(...from.centre) * Math.SQRT2 + 1 && !STRIPS.includes(key) /* more than two places on round the ring */
  else if (from && out && id.startsWith('hold-')) { const eyes = ROOM.get(bell)!.out.rings()[0].filter((_, i) => i % 6 === 0); is = !eyes.some(([x, z]) => out.filter(([u, w]) => Math.hypot(u, w) > CORE.r && !passes([x, z], [u, w], [0, 0], CORE.r - 0.5) && !P.PLAN.bells.some((b) => b !== from && passes([x, z], [u, w], b.centre, BELL * 0.8))).length > out.length * 0.15) }
  HIDDEN_BY.set(key, is); return is
}
/** Of two of these farthest bells a strip 1.5 m wide shows past the core all the same, from the edge of the gallery: the doors wait for them too. Of the others it is nothing, or half a metre at most from a few places. */
const STRIPS: readonly string[] = ['copper thread', 'brass gold']
const HIDDEN_BY = new Map<string, boolean>(), passes = (a: readonly number[], b: readonly number[], c: readonly number[], r: number) => { const x = b[0] - a[0], z = b[1] - a[1], k = Math.max(0, Math.min(1, ((c[0] - a[0]) * x + (c[1] - a[1]) * z) / (x * x + z * z || 1))); return Math.hypot(a[0] + x * k - c[0], a[1] + z * k - c[1]) < r }
/** The crossing before the south door of the hall below. */
const SOUTH = 'cross-4'
const STAIRS: readonly string[] = ['treasury', 'drawers']
/** So long leaves away from the gong stay closed for the works of the room behind them, ms. */
const LEAF_WAITS = 3000
/** The bridges that begin in a room without a door between, by that room. */
const BRIDGES = new Map(P.PLAN.links.flatMap(([a, b]) => (/^span-/.test(a) ? [[b, a] as const] : /^span-/.test(b) ? [[a, b] as const] : [])))
/** Those rooms, each with all that lie next door. */
const NEXT_DOOR = new Map([...BRIDGES.keys()].map((id) => [id, [id, ...[...P.LAYOUT.doors.map(({ a, b }) => [a, b]), ...P.PLAN.links].flatMap(([a, b]): string[] => (a === id ? [b] : b === id ? [a] : []))]] as const)), FLIGHT = /-up-(?:east|west)$/, ON_IT = /^span-/
/** Where it is asked what one sees behind the gate of a storey, on the line of both gates: from one sill over the gong to the other, metres. */
const BEHIND_GATE = [-10.6, -8, -4, 0, 4, 8, 10.6]
/** The two small rooms before the hall, and the ways out of them that a leaf can close. */
const MOUTH_ROOM = /^mouth-(north|south)$/, SMALL_ROOM = /^(?!cross-)[a-z]+-(?:north|south)$/, /** The hall below with the small rooms before it. */ BEHIND_PORCH = /^(?:round$|mouth-)/, MOUTH_WAYS = P.LAYOUT.doors.flatMap(({ a, b }) => [[a, b], [b, a]] as const).filter(([a, b]) => MOUTH_ROOM.test(a) && !b.startsWith('mouth-up-')), /** From the hall below: its own leaves to the small rooms, and theirs to the bridges. */ HALL_WAYS = P.LAYOUT.doors.flatMap(({ a, b }) => [[a, b], [b, a]] as const).filter(([a, b]) => (a === 'round' && MOUTH_ROOM.test(b)) || (MOUTH_ROOM.test(a) && b.startsWith('cross-'))), /** The storey behind the gates of each hall round the shaft, by the rooms of that hall. */ GATED = new Map(storeyGates(P.LAYOUT.doors).flatMap((g) => { const k = g.way!.from.split('-')[0]; return P.LAYOUT.rooms.filter((r) => new RegExp(`^${k}-(?:hall-)?(?:north|south|east|west)$`).test(r.id)).map((r) => [r.id as string, g.to] as const) }))
/** So near to the feet, metres of height, a hall has to lie for the film to wait for it from the gong. */
const LEVEL = 5
/** What lies within the core of the great Bell over and under the Mouth, by the name of the room or of its archive: from outside its walls and the leaves of its doors hide it. */
const IN_CORE = /^(?:fire|house|market|field|voice|body|sky|lamp|crown|last-steps|shaft-)/, HALLS = /^(?:fire|house|market|field|voice|body|sky|lamp)(?:$|-(?:hall|east|west))/
const beyondCore = (eye: { x: number; z: number }, on: readonly string[]) => Math.hypot(eye.x, eye.z) > CORE.r && !on.some((id) => IN_CORE.test(id))
/** So far beside the picture a room is still asked for, radians. */
const ASIDE = (18 * Math.PI) / 180
/** The halls within the hull of the Hold. From the Lip above it and from beyond the great Bell one sees its closed hull and its shut doors, never its halls. */
const IN_HOLD = /^hold-(?:engine|steam|water|hand|quiet)$/, HOLD_AT = { z: -52, far: 60, over: 8 }
const beyondHold = (eye: { x: number; y: number; z: number }, on: readonly string[]) => (eye.y > HOLD_AT.over || Math.hypot(eye.x, eye.z - HOLD_AT.z) > HOLD_AT.far) && !on.some((id) => id.startsWith('hold-'))
/** On the gong, or in a gate before it. */
const byGong = (eye: { x: number; z: number }) => Math.hypot(eye.x, eye.z) < P.SHAFT.r + P.SHAFT.wall + 1.2
const inShaft = (s: Suite) => s.places.some((p) => p.covers.includes(TUBE))
/** What one sees across the open air, with nothing to close the view: no door is shut before it and no doorway dark, so where it is missing there is only the sky. */
export const acrossAir = (o: PackedRoom, covers: readonly string[]) => !!o.outer || covers.some((c) => /^(lip|cross|hold-(out|bridge|east|west))(-|$)/.test(c))
/** Such a room as one sees it from afar: its shape for the distance, with its light and its lamps; nobody walks in it and nothing moves. */
export const awayOf = (o: PackedRoom): PackedRoom => ({ ...farOf(o), door: undefined, stands: undefined, crowd: undefined, motion: undefined, polished: undefined, dusk: undefined, blocked: undefined })
/** Whether the shaft can be seen; where nobody can tell, it can. */
const inTube = (sight: Seen | null) => !sight || sight.rooms.has(TUBE)
const named = (o: THREE.Object3D | null) => (o ? ((o.userData as { name?: string }).name ?? o.name) : '')
/** So long a program may be waited for; after that it is made at the first picture that needs it. */
const patient = (gl: THREE.WebGLRenderer) => ({ compileAsync: (...a: Parameters<THREE.WebGLRenderer['compileAsync']>) => within(30000, gl.compileAsync(...a), 'a program') })
/** What bringing a room took, step by step, ms since the page began: read by the checks. The last forty. */
const DIARY: { id: string; at: [string, number][] }[] = []
const rest = () => new Promise((r) => setTimeout(r, 0))
const picture = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(0) }) })
const partOf = (o: THREE.Object3D, part: string) => named(o) === part || (cellOf(named(o.parent)) || cellOf(named(o))) === part
const BLANK: Cover = { colour: null, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [0.4, 0.36, 0.3], rough: 0.5, metal: 0, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false }
const nameOf = (m: THREE.Mesh) => { const x = m.material as THREE.Material; return (x.userData as { skin?: string })?.skin ?? x.name }
const flamesOf = (l: Lamp[]) => Float32Array.from(l.filter((q) => q.kind === 'flame' || (!q.kind && (q.size ?? 1) < 0.12)).flatMap((q) => [...q.at, (q.size ?? 0.04) * 1.6]))
