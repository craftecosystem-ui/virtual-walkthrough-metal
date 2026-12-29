/**
 * What the curators changed, apart from what the build brings.
 *
 * A release keeps its whole content, and beside it `over`: only what differs, on purpose, from the build it was published over.
 * Visitors get the build that runs now with `over` laid on it. So a later build's new works and corrected words arrive, and what a
 * curator wrote, added or took away stays. Sutradhar writes the same (src/server/museum/built.ts there).
 */
import { isShown, stable } from '../metal/content/check'
import { hasPlace } from '../metal/content/fit'
import type { FilmStop, OpeningHour, StoneContent, StonePiece, StoneTexts } from '../metal/content/types'

export type Snapshot = Pick<StoneContent, 'pieces' | 'film' | 'opening' | 'texts'>
type Fields = Record<string, unknown>
export interface Over {
  v: 1
  /** Fields of the build's own works; null: the field was taken away. */
  pieces: Record<string, Fields>
  /** Works the build does not have. */
  added: StonePiece[]
  /** Works of the build that are not to be seen: deleted, hidden or held. */
  gone: string[]
  film?: FilmStop[]
  opening?: OpeningHour
  texts?: Partial<StoneTexts>
}
/** A release as it was published. Without `over`: from before 30 December 2026, shown as it was stored. */
export interface Released { content: Snapshot; over?: Over }

export const same = (a: unknown, b: unknown) => stable(a) === stable(b)
const rec = (p: StonePiece | undefined) => (p ?? {}) as unknown as Fields
/** The fields in which `mine` is another than `base`. */
export function differing(base: StonePiece, mine: StonePiece): Fields {
  const a = rec(base), b = rec(mine), out: Fields = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k] ?? null, b[k] ?? null)) out[k] = b[k] ?? null
  return out
}
function withFields(base: StonePiece, f: Fields): StonePiece {
  const out = { ...rec(base) }
  for (const [k, v] of Object.entries(f)) if (v === null) delete out[k]; else out[k] = v
  return out as unknown as StonePiece
}

/**
 * A stored row as the working copy shows it: the build's work with the fields a curator changed. Which these are is known from the
 * release on show: named in its `over`, or changed since it was published. Without such a release every field that differs counts.
 */
export function current(row: StonePiece, base: StonePiece, live: Released | undefined): StonePiece {
  const was = live?.over && live.content.pieces.find((p) => p.id === row.id), named = live?.over?.pieces[row.id] ?? {}
  if (!was) return withFields(base, differing(base, row))
  const now = differing(base, row), since = differing(was, row)
  return withFields(base, Object.fromEntries(Object.entries(now).filter(([k]) => k in named || k in since)))
}

export function overOf(now: Snapshot, build: Snapshot & { all: readonly StonePiece[] }, usual: StoneTexts): Over {
  const mine = new Map(now.pieces.map((p) => [p.id, p])), known = new Map(build.all.map((p) => [p.id, p])), out: Over = { v: 1, pieces: {}, added: [], gone: [] }
  for (const p of now.pieces) {
    const base = known.get(p.id)
    if (!base) { out.added.push(p); continue }
    const f = differing(base, p)
    if (Object.keys(f).length) out.pieces[p.id] = f
  }
  out.gone = build.all.filter((p) => isShown(p) && !mine.has(p.id)).map((p) => p.id)
  if (!same(now.film, build.film)) out.film = now.film
  if (now.opening !== build.opening) out.opening = now.opening
  const t = Object.fromEntries(Object.entries(now.texts ?? {}).filter(([k, v]) => v && v !== usual[k as keyof StoneTexts])) as Partial<StoneTexts>
  if (Object.keys(t).length) out.texts = t
  return out
}

/** The build that runs now, with what the curators changed. */
export function layOver(build: Snapshot & { all: readonly StonePiece[] }, over: Over, usual: StoneTexts): Snapshot {
  const gone = new Set(over.gone), known = new Set(build.all.map((p) => p.id)), added = over.added.filter((p) => !known.has(p.id))
  const theirs = build.all.filter((p) => !gone.has(p.id)).map((p) => (over.pieces[p.id] ? withFields(p, over.pieces[p.id]) : p)).filter(isShown)
  // where a curator put a work, a later build's own work for that place waits when there is no room beside it
  const put = (p: StonePiece) => 'slot' in (over.pieces[p.id] ?? {}), on = [...added, ...theirs.filter(put)], taken = new Set(on.map((p) => p.slot).filter(Boolean)), stays = new Set<string>()
  for (const p of theirs) if (put(p) || !taken.has(p.slot)) stays.add(p.id); else if (hasPlace(p.slot, on)) { stays.add(p.id); on.push(p) }
  return {
    pieces: [...theirs.filter((p) => stays.has(p.id)), ...added],
    film: over.film ?? build.film, opening: over.opening ?? build.opening, texts: over.texts ? { ...usual, ...over.texts } : null,
  }
}
