import { placeOf } from '../sky/place'
import { hourAt, sunHeight } from '../sky/sun'
import { isOwn } from '../world/cases'
import { BY_PERMISSION, PIECES } from '../world/collection'
import { NEAR } from '../world/layout'
import { GONG, groundY, PLANNED } from '../world/plan'
import { sameMetal } from './built'
import { gongAt } from './course'
import { checkFit } from './fit'
import { shutOff } from './ways'
import { LICENSES, STOREYS, type Dims, type FilmStop, type Hour, type Sky, type Storey, type OpeningHour, type Problem, type StonePiece } from './types'

export class FieldError extends Error {
  constructor(readonly field: string, message: string) { super(message) }
}
const no = (field: string, message: string): never => { throw new FieldError(field, message) }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export const HOURS: readonly Hour[] = ['day', 'gold', 'night']
export const OPENINGS: readonly OpeningHour[] = [...HOURS, 'local']
export const isOpening = (v: unknown): v is OpeningHour => OPENINGS.includes(v as OpeningHour)
export const hourFor = (o: OpeningHour, now = new Date()): Hour => {
  if (o !== 'local') return o
  const p = placeOf(undefined, now); return hourAt(sunHeight(now, p.lat, p.lon))
}

export const TEXT_MAX = { title: 120, place: 120, date: 120, material: 120, text: 1200, credit: 240, source: 500, releaseNote: 600 } as const
export const RANGE = { height: [0.001, 40], real: [0.001, 40], below: [0, 40], mount: [0, 10], turn: [-180, 180], front: [-180, 180], warmth: [1800, 9000], light: [0, 3], polish: [0, 1] } as const
const MODEL_RE = /^(\/pieces\/[a-z0-9][a-z0-9_.-]*|(\/media\/|https:\/\/)[^\s?#]+\.glb)$/i

export const isBundledModel = (m: string) => m.startsWith('/pieces/')
export const heldModels = new Set(PIECES.filter((p) => p.held).map((p) => p.model))

function readDims(v: unknown): Dims | undefined {
  if (!isObj(v)) return undefined
  const { w, h, d, triangles, bytes } = v
  return [w, h, d, triangles, bytes].every((x) => finite(x) && x > 0) ? { w, h, d, triangles, bytes } as Dims : undefined
}

export function normalizePiece(v: unknown): StonePiece {
  if (!isObj(v)) return no('', 'A piece must be an object.')
  if (typeof v.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(v.id)) return no('id', 'The id may use letters, digits, “-” and “_”.')
  const s = (k: keyof typeof TEXT_MAX): string => {
    const x = v[k] ?? ''
    if (typeof x !== 'string') return no(k, 'This must be text.')
    const t = x.trim()
    return t.length > TEXT_MAX[k] ? no(k, `Too long: at most ${TEXT_MAX[k]} characters.`) : t
  }
  const n = (k: keyof typeof RANGE): number | undefined => {
    const x = v[k]
    if (x === undefined || x === null || x === '') return undefined
    const [a, b] = RANGE[k]
    return finite(x) && x >= a && x <= b ? x : no(k, `This must be between ${a} and ${b}.`)
  }
  const flag = (k: string, d: boolean) => (v[k] === undefined ? d : typeof v[k] === 'boolean' ? (v[k] as boolean) : no(k, 'This must be on or off.'))
  const title = s('title') || no('title', 'Give it a title.')
  const model = typeof v.model === 'string' ? v.model.trim() : ''
  if (model && (!MODEL_RE.test(model) || model.includes('..'))) no('model', 'Choose a model from the media library.')
  if (v.license !== undefined && v.license !== '' && !LICENSES.includes(v.license as never)) no('license', `The licence must be one of ${LICENSES.join(', ')}.`)
  const source = s('source')
  if (source && !/^https:\/\/[^\s]+$/i.test(source)) no('source', 'The source must be an https address.')
  if (v.tint !== undefined && v.tint !== '' && !/^#[0-9a-f]{6}$/i.test(String(v.tint))) no('tint', 'The tint must be a colour like #8a8378.')
  const slot = v.slot === undefined || v.slot === null ? '' : typeof v.slot === 'string' ? v.slot : no('slot', 'Choose where it stands.')
  if (slot && !PLANNED.has(slot)) no('slot', `“${slot}” is not a place in this building.`)
  const p: StonePiece = {
    id: v.id, kind: 'stone-piece', title, place: s('place'), date: s('date'), material: s('material'), text: s('text'), slot, model,
    height: n('height') ?? no('height', 'Set the height it is shown at.'), credit: s('credit'), confirmed: flag('confirmed', false), visible: flag('visible', true),
  }
  for (const k of ['real', 'turn', 'front', 'warmth', 'light', 'polish', 'below', 'mount'] as const) { const x = n(k); if (x !== undefined) p[k] = x }
  if (v.own !== undefined && v.own !== null) { if (isOwn(v.own)) p.own = { ...(v.own.turn && { turn: v.own.turn }), ...(v.own.shift && { shift: v.own.shift }), ...(v.own.points && { points: true }), ...(v.own.centre && { centre: v.own.centre }) }; else no('own', 'Its own turn and shift are three numbers each, degrees and metres.') }
  if (v.license) p.license = v.license as StonePiece['license']
  if (source) p.source = source
  if (v.tint) p.tint = String(v.tint).toLowerCase()
  for (const k of ['sacred', 'mirror', 'grey', 'held'] as const) if (flag(k, false)) p[k] = true
  const note = s('releaseNote'), dims = isBundledModel(model) ? undefined : readDims(v.dims)
  if (note) p.releaseNote = note
  if (dims) p.dims = dims
  return p
}

export function holdReason(p: Pick<StonePiece, 'material' | 'confirmed' | 'releaseNote'>): { field: string; message: string } | null {
  if (!p.material) return { field: 'material', message: 'Say what it is made of before lifting the hold.' }
  if (!p.confirmed) return { field: 'confirmed', message: 'Mark the details as confirmed before lifting the hold.' }
  if ((p.releaseNote ?? '').length < 10) return { field: 'releaseNote', message: 'Write who confirmed the material, and how, before lifting the hold.' }
  return null
}

export function guardPiece(prev: Record<string, unknown> | null, next: Record<string, unknown>, restoring: boolean): StonePiece {
  const p = normalizePiece({ ...next, kind: 'stone-piece' })
  if (p.held) return p
  if (heldModels.has(p.model) && prev?.model !== p.model) return { ...p, held: true }
  if (prev?.held !== true) return p
  if (restoring) return { ...p, held: true }
  const why = holdReason(p)
  if (why) no(why.field, why.message)
  return p
}

const NOT_METAL = /\b(ivory|tusk|bone|horn|antler|tortoise ?shell|coral)\b/i
const block = (on: string, field: string, message: string): Problem => ({ level: 'block', on, field, message })
const warn = (on: string, field: string, message: string): Problem => ({ level: 'warn', on, field, message })

export function checkRecord(p: StonePiece): Problem[] {
  const out: Problem[] = []
  if (!p.model) out.push(block(p.id, 'model', 'It has no 3D model.'))
  if (!p.license) out.push(block(p.id, 'license', 'Choose its licence.'))
  if (!p.credit) out.push(block(p.id, 'credit', 'Credit whoever made or scanned it.'))
  if (p.license === 'CC BY 4.0' && !p.source) out.push(block(p.id, 'source', 'CC BY needs a link to the original.'))
  if (p.license === 'Public domain' && !p.source) out.push(block(p.id, 'source', '“Public domain” needs a link to the page of the museum that holds the work and says so.'))
  if (p.license === 'Shown by permission of the owner') {
    if (!BY_PERMISSION.includes(p.id)) out.push(block(p.id, 'license', 'No permission of the owner is known for this work.'))
    if (!p.source) out.push(block(p.id, 'source', 'A work shown by permission needs a link to the page of its owner.'))
  } else if (BY_PERMISSION.includes(p.id)) out.push(block(p.id, 'license', 'The owner allowed only this museum to show it. It has no other licence.'))
  if (p.license === 'CC0' && !p.source) out.push(warn(p.id, 'source', 'Add a link to the original, so others can find it.'))
  if (NOT_METAL.test(p.material) && !sameMetal(p)) out.push(block(p.id, 'material', `“${p.material}” is not metal, so it cannot be shown here.`))
  if (heldModels.has(p.model)) { const why = holdReason(p); if (why) out.push(block(p.id, why.field, why.message)) }
  if (p.license === 'Workshop' && (p.place || p.date || p.material) && !p.confirmed) out.push(warn(p.id, 'confirmed', 'The label states facts nobody has confirmed yet.'))
  if (!p.text) out.push(warn(p.id, 'text', 'It has no story.'))
  if (p.dims && p.dims.bytes > 60e6) out.push(block(p.id, 'model', `The model is ${Math.round(p.dims.bytes / 1e6)} MB. Visitors need it under 60 MB.`))
  else if (p.dims && p.dims.bytes > 20e6) out.push(warn(p.id, 'model', `The model is ${Math.round(p.dims.bytes / 1e6)} MB, which is slow on a phone.`))
  return out
}

export const isShown = (p: Pick<StonePiece, 'visible' | 'held'>) => p.visible && !p.held

export function checkContent(c: { pieces: readonly StonePiece[]; film: readonly FilmStop[] }, opts: { routes?: boolean } = {}): Problem[] {
  const shown = c.pieces.filter(isShown), out: Problem[] = shown.flatMap((p) => [...checkRecord(p), ...checkFit(p, shown)])
  if (!shown.length) out.push(block('collection', 'pieces', 'Nothing would be on show.'))
  try { normalizeFilm(c.film) } catch (e) { out.push(block('film', e instanceof FieldError ? e.field : '', (e as Error).message)) }
  if (opts.routes !== false) {
    const u = shutOff(shown)
    for (const r of u.rooms) out.push(block('route', 'slot', `Visitors could no longer walk to ${r}.`))
    for (const id of u.pieces) out.push(block(id, 'slot', 'Visitors could not get close to it.'))
  }
  return out
}

export const FILM_MAX = 200
const SKIES: readonly Sky[] = ['clear', 'rain', 'storm']
const EYE_MIN = 0.4
export function normalizeFilm(v: unknown): FilmStop[] {
  if (!Array.isArray(v)) return no('film', 'A film is a list of stops.')
  if (v.length < 2 || v.length > FILM_MAX) return no('film', `A film has between 2 and ${FILM_MAX} stops.`)
  let last = -1
  const under = (i: number) => no(`film[${i}].p`, `Stop ${i + 1} is under the floor.`), onPlate: number[] = []
  const all = v.map((s, i) => {
    const at = `film[${i}]`, name = `Stop ${i + 1}`
    if (!isObj(s)) return no(at, `${name} cannot be read.`)
    const vec = (k: 'p' | 'l'): [number, number, number] => {
      const a = s[k]
      if (!Array.isArray(a) || a.length !== 3 || !a.every((x) => finite(x) && Math.abs(x) <= 400)) return no(`${at}.${k}`, `${name}: the ${k === 'p' ? 'camera' : 'view'} position must be three numbers within 400 m.`)
      return a as [number, number, number]
    }
    const t = finite(s.t) ? s.t : no(`${at}.t`, `${name} needs a time.`)
    if (i === 0 && t !== 0) no(`${at}.t`, 'The first stop is at 0 seconds.')
    if (i > 0 && t - last < 0.5) no(`${at}.t`, `${name} must come at least half a second after the one before.`)
    if (t > 1800) no(`${at}.t`, 'A film lasts at most 30 minutes.')
    last = t
    const p = vec('p'), l = vec('l')
    if (Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) < 0.1) no(`${at}.l`, `${name} must look at something other than itself.`)
    /* on the gong the floor is its plate, at the height where this film has it, and not where it lies now */ if (Math.hypot(p[0], p[2]) < GONG.edge && v.some((q) => isObj(q) && q.gong)) onPlate.push(i); else if (p[1] < 14 && p[1] < groundY(p[0], p[2], p[1] - NEAR) + EYE_MIN) under(i)
    const out: FilmStop = { t, p, l }
    if (s.say !== undefined && s.say !== '') out.say = typeof s.say === 'string' && s.say.trim().length <= 240 ? s.say.trim() : no(`${at}.say`, `${name}: the line may have at most 240 characters.`)
    if (s.hour !== undefined && s.hour !== '') out.hour = HOURS.includes(s.hour as Hour) ? (s.hour as Hour) : no(`${at}.hour`, `${name}: the hour is day, gold or night.`)
    if (!out.say) delete out.say
    if (s.sky !== undefined && s.sky !== '') out.sky = SKIES.includes(s.sky as Sky) ? (s.sky as Sky) : no(`${at}.sky`, `${name}: the weather is clear, rain or storm.`)
    if (s.gong !== undefined && s.gong !== '') out.gong = STOREYS.includes(s.gong as Storey) ? (s.gong as Storey) : no(`${at}.gong`, `${name}: the gong stops at ${STOREYS.join(', ')}.`)
    for (const k of ['cut', 'strike'] as const) if (s[k] !== undefined && s[k] !== false) { if (s[k] !== true) no(`${at}.${k}`, `${name}: ${k} is yes or no.`); out[k] = true }
    if (i === 0) delete out.cut
    return out
  })
  for (const i of onPlate) { const g = gongAt(all, all[i].t); if (all[i].p[1] < 14 && all[i].p[1] < (g ? g.y : groundY(all[i].p[0], all[i].p[2], all[i].p[1] - NEAR)) + EYE_MIN) under(i) }
  return all
}

export const stable = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))
