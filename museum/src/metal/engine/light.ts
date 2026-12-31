import * as THREE from 'three'
import { ZSTDDecoder } from 'three/examples/jsm/libs/zstddec.module.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { bytes, part, partOf, READ, within } from './again'
import { RANK } from './line'
import { came, fell } from './without'
import { chipOf, cubesByBuffer, giveByBuffer } from './cubes'
import { Helpers, stepsOf, type Files } from './helpers'
import { upwards, wrapOf } from './sharp'
import { BESIDE, HIDDEN } from './sizes'

export type Kind = 'light' | 'cap' | 'skin'
export type Source = string | Files
interface Level { at: number; size: number; full: number }
const ID = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a], ROW = 24, HEAD = 80
/** So many pictures more may be under way at once when they are too coarse right beside the visitor. */
const MORE = 4
const FIRST: Record<Kind, number> = { skin: 96 << 10, light: 64 << 10, cap: 256 << 10 }

const whole = (n: DataView, at: number) => n.getUint32(at, true) + n.getUint32(at + 4, true) * 2 ** 32

export function levelsOf(b: Uint8Array) {
  if (b.length < HEAD || ID.some((x, i) => b[i] !== x)) throw new Error('not a packed picture')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = Math.max(1, v.getUint32(40, true)); if (b.length < HEAD + n * ROW) throw new Error('too little of the picture')
  const levels: Level[] = Array.from({ length: n }, (_, i) => ({ at: whole(v, HEAD + i * ROW), size: whole(v, HEAD + i * ROW + 8), full: whole(v, HEAD + i * ROW + 16) }))
  return { w: v.getUint32(20, true), h: v.getUint32(24, true), faces: v.getUint32(36, true), levels }
}

export function fromLevel(b: Uint8Array, k: number): ArrayBuffer {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), { w, h, levels } = levelsOf(b), kept = levels.slice(k), about = v.getUint32(48, true), long = v.getUint32(52, true), start = HEAD + kept.length * ROW, size = kept.reduce((n, l) => n + l.size, start + long + 8)
  const out = new Uint8Array(size), o = new DataView(out.buffer); out.set(b.subarray(0, HEAD)); out.set(b.subarray(about, about + long), start)
  o.setUint32(20, Math.max(1, w >> k), true); o.setUint32(24, Math.max(1, h >> k), true); o.setUint32(40, kept.length, true); o.setUint32(48, start, true)
  for (const at of [56, 60, 64, 68, 72, 76]) o.setUint32(at, 0, true)
  let at = Math.ceil((start + long) / 8) * 8
  for (let i = kept.length - 1; i >= 0; i--) { const l = kept[i], row = HEAD + i * ROW; out.set(b.subarray(l.at, l.at + l.size), at); for (const [q, x] of [[0, at], [8, l.size], [16, l.full]]) { o.setUint32(row + q, x, true); o.setUint32(row + q + 4, 0, true) } at += l.size }
  return out.buffer.slice(0, at)
}

const zstd = new ZSTDDecoder()
export interface Mask { data: Uint8Array<ArrayBuffer>; w: number; h: number }
export async function withPart(b: Uint8Array, part: Uint8Array): Promise<{ file: ArrayBuffer; mask: Mask }> {
  await zstd.init()
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), { w, h, levels } = levelsOf(b), about = v.getUint32(48, true), long = v.getUint32(52, true), p = new DataView(part.buffer, part.byteOffset, part.byteLength)
  if (part.length < 24 || p.getUint32(0, true) !== 0x54524150 || p.getUint32(4, true) !== 1 || p.getUint32(8, true) !== w || p.getUint32(12, true) !== h) throw new Error('not a part of this picture')
  const tile = p.getUint32(16, true), count = p.getUint32(20, true), row = w / 4, tx = row / tile, ty = h / 4 / tile, all = zstd.decode(part.subarray(24), tx * ty + count * tile * tile * 16), mask = new Uint8Array(all.subarray(0, tx * ty)), finest = new Uint8Array(row * (h / 4) * 16)
  let from = tx * ty; if (count) { finest.set(all.subarray(from, from + 16)); for (let n = 16; n < finest.length; n *= 2) finest.copyWithin(n, 0, Math.min(n, finest.length - n)) }
  for (let i = 0; i < mask.length; i++) if (mask[i]) for (let j = 0; j < tile; j++) { finest.set(all.subarray(from, from + tile * 16), ((Math.floor(i / tx) * tile + j) * row + (i % tx) * tile) * 16); from += tile * 16 }
  if (from !== all.length) throw new Error('the part does not fit its mask')
  const zipped = v.getUint32(44, true) === 2, data = [finest, ...levels.slice(1).map((l) => { const x = b.subarray(l.at, l.at + l.size); return zipped ? zstd.decode(x, l.full) : x })], start = HEAD + data.length * ROW; let at = Math.ceil((start + long) / 16) * 16
  const out = new Uint8Array(data.reduce((n, d) => n + Math.ceil(d.length / 16) * 16, at)), o = new DataView(out.buffer); out.set(b.subarray(0, HEAD)); out.set(b.subarray(about, about + long), start); o.setUint32(44, 0, true); o.setUint32(48, start, true); for (const x of [56, 60, 64, 68, 72, 76]) o.setUint32(x, 0, true)
  for (let i = data.length - 1; i >= 0; i--) { out.set(data[i], at); for (const [q, x] of [[0, at], [8, data[i].length], [16, data[i].length]]) { o.setUint32(HEAD + i * ROW + q, x, true); o.setUint32(HEAD + i * ROW + q + 4, 0, true) } at += Math.ceil(data[i].length / 16) * 16 }
  return { file: out.buffer, mask: { data: mask, w: tx, h: ty } }
}

export class Picture {
  readonly mask: THREE.IUniform<THREE.Texture> = { value: WHOLE }
  part: string | null = null
  readonly held: THREE.IUniform<THREE.Texture | null>
  w = 0
  h = 0
  levels: Level[] = []
  top = 99
  want = 99
  /** Fine enough for the middle of the screen from where one stands. What is finer than this is a reserve: it comes after everything that somebody waits for. */
  plain = 0
  /** Fine enough for where one will be in a moment, going on like this. Between that and `want` lies what the corners of the screen and a turn of the head may ask for. */
  soon = 0
  gate = 99
  /** One begins on the gong, and the cover is still down: what the middle of the screen needs is enough, and the reserve for its corners comes once the cover has lifted. */
  brief = false
  /** The size that its room asks for at its own door, where the room was first shown from further off with a smaller one. */
  door = 99
  /** How large it has to be, told once its own size is known. */
  fit: ((w: number) => number) | null = null
  /** How far the eye is from the nearest place that shows it, metres. */
  near = 1e9
  users = 1
  busy = false
  failed = 0
  got: Uint8Array | null = null
  /** Of the size that is on its way, how much is here, 0 to 1. */
  private come = 0
  tell = (k: number) => { this.come = k }
  get coming() { return this.busy ? Math.max(this.come, partOf(this.url)) : 0 }
  open = 0
  loose = 0
  round = 0
  gateRound = 0
  /** The room one stands in waits for it. */
  urgent = false
  /** The visitor walks into its room within a few steps, and the room is not here yet. */
  ahead = false
  /** Metres the visitor walks on before a finer size is here. */
  way = 0
  /** The file of the hour it shows; `base` is the evening's, by which it is known. */
  url: string
  readonly base: string
  /** Another hour's file is on its way: what was there is shown until all of them are here. */
  turning = false
  next: { t: THREE.Texture; k: number } | null = null
  readonly files: Files | null
  readonly steps: number[]
  /** Its picture does not repeat upwards. */
  once = false
  constructor(source: Source, readonly kind: Kind, readonly empty: THREE.Texture) { this.held = { value: empty }; this.files = typeof source === 'string' ? null : source; this.steps = this.files ? stepsOf(this.files).map(([k]) => k) : []; this.url = this.base = typeof source === 'string' ? source : stepsOf(source)[0][1]; if (this.files) { this.w = this.files.w; this.h = this.files.h } }
  /** Breaks off what is on its way, and how often that was done. */
  stop: AbortController | null = null
  cuts = 0
  get known() { return this.files !== null || this.levels.length > 0 }
  get rest() { return this.aim(Math.max(0, Math.ceil(Math.log2(Math.max(this.w, this.h) / 512)))) }
  fits(k: number) { return ((this.w >> k) % 4 === 0 && (this.h >> k) % 4 === 0) || k === 0 }
  /** The size to ask for instead of `k`: of the files the next finer one, and beyond the smallest file any smaller size made from it, down to 64 points. */
  aim(k: number) { if (this.files) { const last = Math.max(...this.steps); if (k <= last) return this.steps.find((s) => s <= k) ?? 0; let l = Math.min(k, Math.floor(Math.log2(Math.min(this.w, this.h) / 64))); while (l > last && !this.fits(l)) l--; return Math.max(last, l) } let l = Math.max(0, Math.min(k, this.levels.length - 1)); while (l > 0 && !this.fits(l)) l--; return l }
  /** What it waits for under the cover on the gong. */
  get first() { return this.aim(Math.max(this.want, this.plain) + (this.aside ? 1 : 0)) }
  /** Out of the first look: it begins one size smaller, and the rest follows as soon as the cover has lifted. */
  aside = false
  get short() { return this.top > 90 || this.top > this.aim(this.gate) }
  /** The museum is seen just now, and not hidden by the dark or the cover. */
  shown = false
  /** One begins on the gong, the cover is still down, and this will be seen from close by when it lifts: it comes whole. */
  close = false
  get finishing() { return this.close && this.top <= 90 && this.lacks }
  /** Too coarse for the eye and right beside the visitor, who sees it. */
  get beside() { return this.shown && this.near < BESIDE && this.want < 90 && this.behind }
  /** Two sizes too coarse or more at the visitor's feet: plainly blurred. Nothing goes before it, not even the room ahead. */
  get blurred() { return this.beside && this.aim(Math.max(this.want, this.plain)) <= this.top - 2 }
  /** It will be as blurred for where the visitor stands within the next steps. It comes right after the first pictures of the room ahead: before them, all that lies on the way kept the door black. */
  get blurs() { return this.shown && this.near < BESIDE + this.way && this.want < 90 && this.known && this.aim(Math.max(this.want, this.soon)) <= this.top - 2 }
  /** Its place in the queue, the smallest first: what is plainly blurred at the visitor's feet, then the first pictures of the room ahead, then what will be blurred within the next steps, then what is too coarse right beside the visitor, then what the room one stands in waits for, then what is too coarse for the eye, the nearest before all others, then the reserve. */
  get rank() { return (this.blurred ? -3e7 : this.ahead && this.short ? -2e7 : this.blurs ? -1.5e7 : this.beside ? -1e7 : this.finishing ? -5e6 : this.urgent && this.short ? 0 : this.behind ? 1e7 : this.nearly ? 2e7 : 3e7) + (this.short ? Math.min(this.near, 9e6) % HIDDEN : Math.min(this.near, 9e6)) }
  /** What is asked for next beside the way: only the reserve is left after it. */
  get nearly() { return this.aim(Math.max(this.want, this.soon)) < this.top }
  get behind() { return this.turning ? !this.next : !this.known || this.aim(Math.max(this.want, this.plain)) < this.top }
  /** The size to fetch now. The first is the smallest file at least, for a smaller one would only have to be fetched again. */
  get now() { if (this.brief && this.known) return this.first; if (this.top > 90) return this.close ? this.aim(this.want) : Math.min(this.aim(this.gate), Math.max(this.files ? Math.max(...this.steps) : 0, this.brief ? this.first : this.aim(this.want))); return this.aim(this.behind ? Math.max(this.want, this.plain) : this.nearly ? Math.max(this.want, this.soon) : this.want) }
  get lacks() { return this.turning ? !this.next : !this.known || this.aim(this.want) < this.top }
  get cut() { return this.mask.value !== WHOLE }
  get bytes() { const top = this.cut ? 0 : this.top; return top > 90 ? 0 : (4 / 3) * (this.w >> top) * (this.h >> top) * (this.kind === 'cap' ? 6 : 1) }
}

const plain = (cube: boolean, v: [number, number, number, number]) => {
  const px = () => new Uint8Array([...v]), t = cube ? new THREE.CubeTexture(Array.from({ length: 6 }, () => new THREE.DataTexture(px(), 1, 1)) as unknown as HTMLImageElement[]) : new THREE.DataTexture(px(), 1, 1)
  t.needsUpdate = true; return t
}
const WHOLE = plain(false, [255, 255, 255, 255])
const masked = (m: Mask) => { const t = new THREE.DataTexture(m.data, m.w, m.h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t }

export class Pictures {
  private ktx: KTX2Loader
  private all = new Map<string, Picture>()
  private empty = { skin: plain(false, [128, 128, 128, 255]), light: plain(false, [40, 36, 32, 255]), cap: plain(true, [40, 36, 32, 255]) }
  private busy = 0
  /** Pictures on their way to a smaller size: beside the others, and never in their place. */
  private less = 0
  private dead = false
  private leave = new AbortController()
  private line: Promise<unknown> = Promise.resolve()
  /** Nothing is seen just now: the pictures go to the card one straight after the other, and not one with each picture of the screen. */
  get quick() { return this.quick_ }
  set quick(on: boolean) { this.quick_ = on; if (this.helpers) this.helpers.hurry = on || this.gate }
  /** Somebody stands before a closed gate, and what comes is what opens it. */
  gate = false
  private quick_ = false
  /** What the helpers did: pictures made, seconds of fetching and of making. */
  get took() { return this.helpers?.took ?? null }
  sent = 0
  private helpers: Helpers | null = null
  readonly ready: Promise<void>
  constructor(private gl: THREE.WebGLRenderer, private sharp: number) {
    this.ktx = new KTX2Loader().setTranscoderPath('/basis/').setWorkerLimit(3).detectSupport(gl); const g = gl.getContext() as WebGL2RenderingContext; if (cubesByBuffer(chipOf(g))) giveByBuffer(g)
    const h = Helpers.can(gl) ? new Helpers() : null; this.ready = h ? h.up.then((ok) => { if (ok && !this.dead) this.helpers = h; else h.stop() }) : Promise.resolve()
  }
  get helped() { return this.helpers !== null }
  /** One packed picture that belongs to no room. */
  unpack(b: ArrayBuffer): Promise<THREE.Texture> { return new Promise((ok, no) => this.ktx.parse(b, ok as (t: THREE.CompressedTexture) => void, no)) }

  take(source: Source, kind: Kind): Picture {
    const p = new Picture(source, kind, this.empty[kind]), had = this.all.get(p.base); if (had) { had.users++; return had }
    p.url = this.hourly(p.base); this.all.set(p.base, p); return p
  }
  give(p: Picture) { if (--p.users > 0) return; this.all.delete(p.base); this.free(p); p.got = null }
  private free(p: Picture) { if (p.held.value && p.held.value !== p.empty) p.held.value.dispose(); p.held.value = p.empty; p.top = 99; p.next?.t.dispose(); p.next = null; p.turning = false; this.unmask(p, WHOLE) }
  /** The file that shows a picture at the hour the museum is turned to. A picture without another hour is the same at all of them. */
  hourly: (base: string) => string = (base) => base
  /** Asks for the files of the hour. Those that are not shown yet begin with the right one; the others keep what they show until `turned`. */
  turn() {
    for (const p of this.all.values()) { const to = this.hourly(p.base); if (to === p.url) continue; p.url = to; p.levels = []; p.got = null; p.failed = 0; p.next?.t.dispose(); p.next = null; p.turning = p.top < 90 }
  }
  /** Whether the hour's files are here for all that is looked at. */
  get turnable() { return [...this.all.values()].every((p) => !p.turning || p.next || p.want > 90) }
  /** Shows them, all in the same picture. What nobody looks at is given back and comes again when it is wanted. */
  turned() {
    for (const p of this.all.values()) { if (!p.turning) continue; const old = p.held.value, n = p.next; p.turning = false; p.next = null; p.open = 0; this.unmask(p, WHOLE); p.held.value = n?.t ?? p.empty; p.top = n?.k ?? 99; if (old && old !== p.empty) old.dispose() }
  }
  private unmask(p: Picture, to: THREE.Texture) { const old = p.mask.value; p.mask.value = to; if (old !== WHOLE) old.dispose() }

  private async part(p: Picture, from: number, to: number): Promise<{ from: number; b: Uint8Array }> {
    const r = await part(p.url, from, to, { signal: p.stop?.signal ?? this.leave.signal, rank: () => (p.short && p.ahead ? RANK.now : p.short || p.blurred ? RANK.soon : RANK.later) }); this.sent += r.b.length; return r
  }
  /** Whether the file is here so far. When the hour has turned meanwhile, what comes belongs to another file: kept, its beginning would stand before the rest of the new one, and that could never be read. */
  private async reach(p: Picture, to: number): Promise<boolean> {
    const { url, got } = p, had = got?.length ?? 0; if (had >= to) return true
    const { from, b } = await this.part(p, had, to); if (p.url !== url || p.got !== got) return false; if (!from) { p.got = b; return true }
    const all = new Uint8Array(from + b.length); all.set(got!); all.set(b, from); p.got = all; return true
  }
  private async whole_(url: string) { const b = new Uint8Array(await bytes(url, { signal: this.leave.signal })); this.sent += b.length; return b }
  private async made(p: Picture, lower?: number): Promise<{ t: THREE.Texture; k: number } | null> {
    const f = p.files, k = lower ?? p.now; if (lower === undefined && k >= p.top) return null
    return { t: await this.helpers!.texture(f!, k, lower !== undefined, () => p.rank, p.stop?.signal, p.tell), k }
  }
  private async unpacked(p: Picture, lower?: number): Promise<{ t: THREE.Texture; k: number; mask?: Mask } | null> {
    const { url } = p; if (!p.known) { if (!(await this.reach(p, FIRST[p.kind]))) return null; const l = levelsOf(p.got!); p.w = l.w; p.h = l.h; p.levels = l.levels; if (p.fit) p.want = p.gate = p.fit(p.w) }
    const have = p.got?.length ?? 0, here = p.levels.findIndex((l) => l.at + l.size <= have), gate = p.gate < 90 ? p.aim(p.gate) : 0, want = p.turning ? p.aim(Math.min(p.want, p.top)) : p.top > gate ? Math.max(gate, p.aim(p.want)) : p.aim(p.want), first = here >= 0 && p.top > 90 ? p.aim(here) : 99, k = lower ?? (first < 90 && first > want && p.levels[first].at + p.levels[first].size <= have ? first : want); if (lower === undefined && !p.turning && k >= p.top) return null
    const last = p.levels[k], read = (b: ArrayBuffer) => new Promise<THREE.Texture>((ok, no) => this.ktx.parse(b, ok as (t: THREE.CompressedTexture) => void, no)), read_ = (b: ArrayBuffer) => within(READ, read(b), p.url), part = lower === undefined && k === 1 && k === gate && p.part && !p.turning && p.url === p.base ? this.whole_(p.part) : null; const came_ = await this.reach(p, last.at + last.size); if (!came_ || this.dead || !p.users) return null
    if (part) try { const { file, mask } = await withPart(p.got!, await part); if (this.dead || !p.users) return null; return { t: await read_(file), k, mask } } catch (x) { console.warn('[metal] part of the light not here', p.part, x) }
    if (p.url !== url) return null; const t = await read_(fromLevel(p.got!, k)).catch((x) => { if (p.url === url) { p.got = null; p.levels = [] } /* what is here is spoilt: the next try begins anew */ throw x }); if (k === 0) p.got = null; return { t, k }
  }
  private async bring(p: Picture, lower?: number) {
    p.busy = true; p.tell(0); const stop = lower === undefined ? (p.stop = new AbortController()) : null; if (lower === undefined) this.busy++; else this.less++; const { url, turning } = p
    try {
      const got = await (p.files ? this.made(p, lower) : this.unpacked(p, lower)); if (!got) return; const { t, k } = got, mask = (got as { mask?: Mask }).mask; if (this.dead || !p.users) { t.dispose(); return }
      t.wrapS = wrapOf(p.kind); t.wrapT = upwards(p.kind, p.once); t.anisotropy = p.kind === 'skin' ? this.sharp : 1; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
      await (this.line = this.line.then(() => (this.quick ? new Promise<void>((r) => setTimeout(r, 0)) : next()))); if (this.dead || !p.users || (lower !== undefined && p.want < 90 && p.aim(p.want) < lower)) { t.dispose(); return }
      if (p.url !== url || p.turning !== turning) { t.dispose(); return }
      this.gl.initTexture(t); this.lighten(t); if (turning) { p.next = { t, k }; p.failed = 0; came(p.url); return } const old = p.held.value, was = p.top, cut = p.cut; p.held.value = t; p.top = k; if (mask || cut) this.unmask(p, mask ? masked(mask) : WHOLE); if (old && old !== p.empty) old.dispose(); if (was < 90 && k < was && !cut && !mask) { p.open = was - k; this.soften(p) } p.loose = 0
      p.failed = 0; came(p.url)
    } catch (x) { if (stop?.signal.aborted) return; p.failed = performance.now(); if (!this.dead && lower === undefined) { console.warn('[metal] picture not here', p.url, x); fell(p.url, x) } } finally { p.busy = false; p.stop = null; if (lower === undefined) this.busy--; else this.less-- }
  }
  private lighten(t: THREE.Texture) { const c = t as THREE.CompressedTexture; if (Array.isArray(c.mipmaps)) c.mipmaps = []; if (Array.isArray(t.image)) for (const f of t.image as { mipmaps?: unknown[] }[]) f.mipmaps = [] }
  private soften(p: Picture) {
    const gl = this.gl.getContext() as WebGL2RenderingContext, to = p.kind === 'cap' ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, own = (this.gl.properties.get(p.held.value) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!own) return
    this.gl.state.activeTexture(gl.TEXTURE15); this.gl.state.bindTexture(to, own); gl.texParameterf(to, gl.TEXTURE_MIN_LOD, p.open > 0 ? p.open : -1000)
  }
  step(dt: number) { for (const p of this.all.values()) if (p.open > 0) { p.open = Math.max(0, p.open - dt * 2.5); this.soften(p) } }

  /** The visitor walks: the reserve, the largest pictures of all, comes one by one, and only when nothing else is under way. */
  walks = false
  /** What the line is kept for. 'ahead': the hall one walks to has no form yet, so nothing finer goes before it, but for what is plainly blurred at one's feet, and that only while no first picture is lacking. 'dark': nobody sees anything, and the line carries only what the view waits for, as long as there is something of it to fetch. 'way': the next room is on its way, and the pictures of all others wait for it, but for what is plainly blurred at one's feet. */
  only: 'ahead' | 'dark' | 'way' | null = null
  /** The room that ends the dark, or the one behind the door ahead, is on its way or not even asked for: until it has come nothing else of a first picture passes, or the skins of bells far off fill the line while its shapes are read. */
  bound = false
  /** The hall one is set down in still has something of its own to ask for: until then no other room's pictures begin. */
  hall = false
  /** Whether this may be fetched now. `waited`: something the view waits for lacks its first size. */
  private may(p: Picture, waited: boolean) { if (this.hall && !p.ahead) return false; return !this.only || (this.only === 'way' ? (p.short ? p.urgent || p.ahead || !(waited || this.bound) : p.blurred && !waited) : this.only === 'ahead' ? p.short || (p.blurred && !waited) : p.short && (p.urgent || p.ahead || !(waited || this.bound))) }
  /** What is on its way for another room is broken off while the next one waits for the line, each picture twice at the most. */
  private cut(waited: boolean) { if (this.bound && (this.only === 'dark' || this.only === 'way')) for (const p of this.all.values()) if (p.stop && !p.stop.signal.aborted && !p.turning && p.cuts < CUTS && !this.may(p, waited)) { p.cuts++; p.stop.abort() } }
  stream(most = 6) {
    // those already under way count too: they may still stand in the line of the helpers
    for (const p of this.all.values()) p.shown = !this.quick
    const waited = !!this.only && [...this.all.values()].some((p) => p.short && p.want < 90 && (p.urgent || p.ahead) && !p.failed); this.cut(waited)
    if (this.helpers) { let on = false; for (const p of this.all.values()) if (p.near < BESIDE && p.want < 90 && !p.failed && p.behind) { on = true; break } this.helpers.pressed = on }
    if (this.quick && this.helpers) most = Math.max(most, this.helpers.most + 2)
    // what is too coarse beside the visitor does not wait until the pictures of another room have left a place free
    const most_ = most + MORE; if (this.busy >= most_) return
    const now = performance.now(), list = [...this.all.values()].filter((p) => !p.busy && p.want < 90 && p.lacks && (!p.failed || now - p.failed > 8000)).sort((a, b) => Number(b.blurred) - Number(a.blurred) || Number(b.ahead && b.short) - Number(a.ahead && a.short) || Number(b.blurs) - Number(a.blurs) || Number(b.beside || b.finishing) - Number(a.beside || a.finishing) || Number(b.urgent && b.short) - Number(a.urgent && a.short) || Number(a.known) - Number(b.known) || a.rank - b.rank)
    for (const p of list) { if (!this.may(p, waited)) continue; if (p.brief && !p.short && p.top <= p.first) continue; if (this.walks && !this.quick && p.known && !p.short && !p.behind && !p.nearly && this.busy) continue; if (this.busy >= (p.blurs || p.beside || (p.ahead && p.short) ? most_ : p.behind || p.finishing ? most : most / 2)) return; void this.bring(p) }
  }
  /** `soon`: more is held than should be, so several go side by side, and sooner after the visitor has passed. */
  trim(most: number, soon = false) {
    if (this.less > (soon ? 3 : 1) || this.weight <= most) return; const now = performance.now(); let best: Picture | null = null, to = 0, gain = 0
    for (const p of this.all.values()) { if (p.top > 90 || p.busy || p.turning) continue; const k = p.want > 90 ? p.rest : p.aim(p.want); if (k <= p.top) { p.loose = 0; continue } p.loose ||= now; if (now - p.loose < (soon ? 1500 : 5000)) continue; const g = p.bytes * (1 - 4 ** (p.top - k)); if (g > gain) { gain = g; best = p; to = k } }
    if (best) void this.bring(best, to)
  }
  get idle() { return !this.busy }
  get weight() { let n = 0; for (const p of this.all.values()) n += p.bytes; return n }
  /** Files that lie here still packed. */
  get packed() { let n = 0; for (const p of this.all.values()) n += p.got?.byteLength ?? 0; return n }
  get list() { return [...this.all.values()] }
  dispose() { this.dead = true; this.leave.abort(); for (const p of this.all.values()) { p.stop?.abort(); this.free(p) } this.all.clear(); for (const t of Object.values(this.empty)) t.dispose(); this.ktx.dispose(); this.helpers?.stop() }
  get blank() { return this.empty }
  get whole() { return WHOLE }
}
/** So often one picture, or one room, may be broken off for the next room's sake. */
export const CUTS = 2
const next = () => new Promise<void>((r) => { let done = false; const go = () => { if (!done) { done = true; r() } }; requestAnimationFrame(go); setTimeout(go, 60) })
