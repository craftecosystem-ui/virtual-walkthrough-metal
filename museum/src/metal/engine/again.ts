import { Homes, homes, PATIENCE } from './direct'
import { line, RANK, type Line, type Rank } from './line'
const PAUSES = [400, 1200, 3000]
const SILENT = 15000, QUEUED = 45000
/** A file that is not there is asked for twice more: a store that has just been filled may not know it everywhere yet. */
const GONE = 2

export interface Asking {
  /** Only these bytes of the file: from the first up to, but not with, the second. The whole file may come all the same: `from` of the answer says so. */
  only?: [from: number, to: number]
  signal?: AbortSignal
  /** Behind everything else that is on its way. */
  low?: boolean
  /** Its place among those that wait for the line (line.ts), asked for anew as long as it waits. */
  rank?: Rank
  /** Told when the store has answered and the first bytes are on the line, in every try. */
  began?: () => void
  within?: number
  silent?: number
  queued?: number
  hangs?: number
  pauses?: number[]
  get?: typeof fetch
  /** Where the file lies (direct.ts): the first question goes straight to the store, every further one to the site. */
  homes?: Homes
  line?: Line
}
const cutOff = (b: Uint8Array, n: number) => { if (n < 12) return false; const v = new DataView(b.buffer, b.byteOffset); return v.getUint32(0, true) === 0x46546c67 && v.getUint32(8, true) > n }
/** A model says at its head how long it is: so the place for one that came packed is made once. */
const lengthOf = (b: Uint8Array) => { if (b.length < 12) return 0; const v = new DataView(b.buffer, b.byteOffset); return v.getUint32(0, true) === 0x46546c67 ? Math.min(v.getUint32(8, true), 256 * 1048576) : 0 }
export class Lost extends Error {
  constructor(readonly url: string, readonly status: number, why: string, readonly mute = false) { super(`${url} ${why}`); this.name = 'Lost' }
  get passing() { return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500 }
}
/** Whether the store says that there is no such file. It has been asked for three times then; whoever hears this never asks again. */
export const goneFor = (x: unknown) => x instanceof Lost && !x.passing
const ended = (s: AbortSignal) => (s.reason instanceof Error ? s.reason : new DOMException('stopped', 'AbortError'))
let heard = 0
const rooms = new Map<string, number>(), roomIn = (url: string) => /\/rooms\/([^/]+)\//.exec(url)?.[1]
/** When the last byte came: of all files, or of those of one room. */
export const lastByte = (room?: string) => (room === undefined ? heard : rooms.get(room) ?? 0)
const came = (url: string) => { const room = roomIn(url), now = performance.now(); if (room) rooms.set(room, now); return (heard = now) }
/** The helpers fetch the skins outside this file, and tell of their bytes here. */
export const hear = () => { heard = performance.now() }

/** Of each file on its way: how much of it is here, 0 to 1. A cover counts it, or its number stands still for as long as one heavy file takes. */
const onWay = new Map<string, number>()
export const partOf = (url: string) => onWay.get(url) ?? 0

/** What has come of files that broke off: the next question asks only for the rest. Only files whose name says what is in them, for one that may change cannot be put together from two answers. */
const rests = new Map<string, { b: Uint8Array<ArrayBuffer>; n: number }>(), NAMED = /\.[0-9a-f]{8,}\.\w+$/, RESTS = 64 * 1048576
const keep = (url: string, b: Uint8Array<ArrayBuffer>, n: number) => { rests.delete(url); rests.set(url, { b, n }); let all = 0; for (const [u, r] of [...rests].reverse()) if ((all += r.b.length) > RESTS) rests.delete(u) }

/** `address`: where it is asked for, `url` the name it goes by here. `squeezed`: packed for the way, though nobody says so: what is told of its length is another length. */
async function once(url: string, o: Asking, past: boolean, address = url, squeezed = false, there?: Homes): Promise<{ body: ArrayBuffer; type: string; from: number }> {
  const stop = new AbortController(), off = () => stop.abort(ended(o.signal!)), silent = o.silent ?? SILENT, queued = Math.max(silent, o.queued ?? QUEUED)
  const way = o.line ?? line; let last = performance.now(), bell: ReturnType<typeof setTimeout> | undefined, at = last, still = 0, own = 0; const beat = Math.min(1000, silent / 5)
  const rest = o.only || squeezed || !NAMED.test(url) ? undefined : rests.get(url), only = o.only ?? (rest && ([rest.n, rest.b.length] as const)); let got: { b: Uint8Array<ArrayBuffer>; n: number } | null = rest ?? null; if (rest) rests.delete(url)
  /* Only the time counts in which the page could listen. Where one picture takes 18 seconds the bytes lie at the door meanwhile, and this bell rings before anybody has opened: by the clock every file was given up there, again and again, and the door stayed shut for forty minutes. */
  /* At the store nothing is broken off while it lives: a byte of any file shows it, or its sign of life (direct.ts), and if that does not come `gone` ends every download there. One file alone is given up there only when no other has brought a byte for as long. */
  const gone = () => stop.abort(new Lost(url, 0, 'the store is gone', true)), doubts = Math.min(PATIENCE, silent)
  const watch = () => { const t = performance.now(), k = Math.min(t - at, silent / 5); still = Math.max(last, heard) >= at ? 0 : still + k; own = last >= at ? 0 : own + k; at = t; if (there && still >= doubts) void there.doubt(); if (there ? there.stuck(own, queued) : still >= silent || own >= queued) stop.abort(new Lost(url, 0, 'went silent', true)); else bell = setTimeout(watch, beat) }
  o.signal?.addEventListener('abort', off, { once: true }); there?.left.add(gone); bell = setTimeout(watch, beat)
  const over = new Promise<never>((_, no) => stop.signal.addEventListener('abort', () => no(ended(stop.signal)), { once: true })); over.catch(() => {})
  try {
    const r = await Promise.race([(o.get ?? fetch)(address, { signal: stop.signal, ...(past ? { cache: 'reload' as const } : {}), ...(o.low ? { priority: 'low' as const } : {}), ...(only ? { headers: { Range: `bytes=${only[0]}-${only[1] - 1}` } } : {}) }), over]); last = came(url); if (r.status < 500) there?.heard(); if (r.ok) o.began?.()
    if (!r.ok && rest) { got = null; void r.body?.cancel().catch(() => {}); throw new Lost(url, 0, `the rest: ${r.status}`) }
    if (!r.ok) { void r.body?.cancel().catch(() => {}); throw new Lost(url, r.status, String(r.status)) }
    const from = o.only && r.status === 206 ? o.only[0] : 0, type = r.headers.get('content-type') ?? '', packed = squeezed || !!r.headers.get('content-encoding'), on = rest && r.status === 206 && !packed ? rest : null, whole = on ? on.b.length : packed ? 0 : Number(r.headers.get('content-length')) || 0
    if (!on) got = null
    if (!r.body) { const body = await Promise.race([r.arrayBuffer(), over]); return { body, type, from } }
    const source = r.body.getReader(); let to = on ? on.b : new Uint8Array(whole || 65536), n = on ? on.n : 0, long_ = 0; const keeps = !o.only && whole > 0 && NAMED.test(url)
    for (;;) {
      const { done, value } = await Promise.race([source.read(), over]); if (done) break
      last = came(url); there?.heard(); way.add(packed ? value.length * 0.45 : value.length); if (!n && packed) { long_ = lengthOf(value); if (long_ > to.length) to = new Uint8Array(long_) } if (n + value.length > to.length) { const more = new Uint8Array(Math.max(to.length * 2, n + value.length)); more.set(to.subarray(0, n)); to = more }
      to.set(value, n); n += value.length; { /* of what is packed the head tells how long it is; where nothing does, nothing is said */ const all = whole || (packed && long_ ? long_ : 0); if (all) onWay.set(url, Math.min(1, n / all)) } if (keeps && n < whole) got = { b: to, n }
    }
    if (n >= whole) got = null
    if (cutOff(to, n)) throw new Lost(url, 0, `broke off at ${n}`)
    if (n < whole) throw new Lost(url, 0, `broke off at ${n} of ${whole}`)
    return { body: n === to.length ? to.buffer : to.buffer.slice(0, n), type, from }
  } catch (e) {
    if (got) keep(url, got.b, got.n)
    throw stop.signal.aborted ? ended(stop.signal) : e instanceof Lost ? e : new Lost(url, 0, String(e))
  } finally { onWay.delete(url); clearTimeout(bell); there?.left.delete(gone); o.signal?.removeEventListener('abort', off) }
}
/** One question, when there is a place on the line for it. */
async function turn(url: string, o: Asking, past: boolean, address: string, squeezed?: boolean, there?: Homes) { const place = (o.line ?? line).take(o.rank ?? (o.low ? RANK.later : RANK.soon), o.signal), free = typeof place === 'function' ? place : await place; try { return await once(url, o, past, address, squeezed, there) } finally { free() } }
const pause = (ms: number, s?: AbortSignal) => new Promise<void>((ok, no) => { const off = () => { clearTimeout(t); no(ended(s!)) }, t = setTimeout(() => { s?.removeEventListener('abort', off); ok() }, ms); s?.addEventListener('abort', off, { once: true }) })

async function asked(url: string, o: Asking) {
  const pauses = o.pauses ?? PAUSES, from = o.homes ?? homes, site = from.second(url), there = from.first(url, !!o.only); let hangs = 0
  // at the store once; whatever is wrong there, the site is asked in the same breath
  if (there) {
    if (o.signal?.aborted) throw ended(o.signal)
    try { return await turn(url, o, false, there.url, there.packed, from) } catch (e) { if (o.signal?.aborted || !(e instanceof Lost)) throw e; if (e.passing) void from.doubt() }
  }
  for (let k = 0; ; k++) {
    if (o.signal?.aborted) throw ended(o.signal)
    try { return await turn(url, o, k > 0, site) } catch (e) { if (o.signal?.aborted || !(e instanceof Lost) || k >= (e.passing ? pauses.length : Math.min(GONE, pauses.length)) || (e.mute && ++hangs >= (o.hangs ?? Infinity))) throw e }
    await pause(pauses[k] * (1 + 0.3 * Math.random()), o.signal)
  }
}
async function fetched(url: string, o: Asking = {}) {
  if (!o.within) return asked(url, o)
  const stop = new AbortController(), off = () => stop.abort(ended(o.signal!)), bell = setTimeout(() => stop.abort(new Lost(url, 0, 'took too long')), o.within); if (o.signal?.aborted) off(); o.signal?.addEventListener('abort', off, { once: true })
  try { return await asked(url, { ...o, signal: stop.signal }) } finally { clearTimeout(bell); o.signal?.removeEventListener('abort', off) }
}

/** No wait without an end: what neither comes nor fails, a worker that died with its task, is given up after `ms`. A page that itself stood still, a laptop that slept, begins the time anew: a bell that rings much too late says nothing about the file. */
export async function within<T>(ms: number, p: Promise<T>, what: string): Promise<T> {
  let bell: ReturnType<typeof setTimeout> | undefined; const end = new Promise<never>((_, no) => { const set = () => { const at = Date.now(); bell = setTimeout(() => (Date.now() - at > ms * 1.02 + 200 ? set() : no(new Error(`${what} took longer than ${ms / 1000} seconds`))), ms) }; set() })
  try { return await Promise.race([p, end]) } finally { clearTimeout(bell) }
}
/** So long a file that is here may take to be read. */
export const READ = 60000
/** What lies packed in a file of ours. */
export const unzipped = async (url: string, o?: Asking): Promise<ArrayBuffer> => { const b = await bytes(url, o); return within(READ, new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), url) }
export const bytes = async (url: string, o?: Asking): Promise<ArrayBuffer> => (await fetched(url, o)).body
export const part = async (url: string, from: number, to: number, o?: Asking): Promise<{ from: number; b: Uint8Array }> => { const r = await fetched(url, { ...o, only: [from, to] }); return { from: r.from, b: new Uint8Array(r.body) } }
export const json = async <T>(url: string, o?: Asking): Promise<T> => JSON.parse(new TextDecoder().decode(await bytes(url, o))) as T
export const blob = async (url: string, o?: Asking): Promise<Blob> => { const { body, type } = await fetched(url, o); return new Blob([body], { type }) }
export async function image(url: string, o?: Asking): Promise<HTMLImageElement> {
  const at = URL.createObjectURL(await blob(url, o)), i = new Image()
  try { i.src = at; await i.decode(); return i } finally { URL.revokeObjectURL(at) }
}
export const parsed = async <T>(by: { parseAsync(b: ArrayBuffer, path: string): Promise<T> }, url: string, o?: Asking): Promise<T> => { const b = await bytes(url, o); return within(READ, by.parseAsync(b, url.slice(0, url.lastIndexOf('/') + 1)), url) }
