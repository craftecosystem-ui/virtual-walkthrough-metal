/**
 * What the public content reads from Sutradhar's tables in the shared database: only reads, and only when it is switched on.
 *
 *   SUTRADHAR_PREVIEW_SECRET=…      32 characters or more, the same in Sutradhar: `?preview=<token>` shows the drafts in `sd_changes`
 *   SUTRADHAR_VALUES=1              the values this museum declares (src/metal/sutradhar/settings.ts), from `sd_values`
 *
 * Without them nothing is asked, and the museum is as it was made.
 *
 * Token: `v1.<payload>.<signature>`, both base64url. Payload: JSON { m: museum, e: exhibition id, exp: seconds since 1970, at most
 * an hour ahead }. Signature: HMAC-SHA256 with the secret over `sutradhar-preview.v1.<payload>`.
 */
import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { isShown, normalizePiece } from '../metal/content/check'
import type { StoneContent, StonePiece } from '../metal/content/types'
import { type Row } from '../metal/sutradhar/reach'
import { cleanRows, LINES } from '../metal/sutradhar/settings'
import { type ExhibitionRow, listItems } from './contentStore'
import type { Queryable } from './db'
import { siteId } from './site'

type Rec = Record<string, unknown>
interface ChangeRow { type: string; item: string; path: string; after: unknown; op: string }

const sign = (secret: string, payload: string) => createHmac('sha256', secret).update(`sutradhar-preview.v1.${payload}`).digest()
export function tokenHolds(token: string, secret: string, want: { museum: string; exhibition: string }, now = Date.now()): boolean {
  const [v, payload, mark, more] = token.split('.')
  if (secret.length < 32 || token.length > 1000 || v !== 'v1' || !payload || !mark || more !== undefined) return false
  const given = Buffer.from(mark, 'base64url')
  const right = sign(secret, payload)
  if (given.length !== right.length || !timingSafeEqual(given, right)) return false
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Rec
    const left = Number(p.exp) - now / 1000
    return p.m === want.museum && p.e === want.exhibition && left > 0 && left <= 3600
  } catch {
    return false
  }
}

/* The paths and their meaning are Sutradhar's (src/server/museum/paths.ts and drafts.ts there). */
const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor'])
function stepsOf(path: string): (string | number)[] | null {
  const out: (string | number)[] = []
  for (const part of path.split('.')) {
    const m = /^([^[\]]+)((?:\[\d{1,4}\])*)$/.exec(part)
    if (!m || FORBIDDEN.has(m[1])) return null
    out.push(m[1], ...[...m[2].matchAll(/\d+/g)].map((x) => Number(x[0])))
  }
  return out
}
/** A copy with the value in it, or without the place when `value` is undefined. A path that leads nowhere changes nothing. */
function put(item: Rec, path: string, value: unknown): Rec {
  const steps = stepsOf(path)
  if (!steps) return item
  const root = structuredClone(item)
  const way: Rec[] = []
  let x = root as Rec | unknown[]
  for (const [i, k] of steps.entries()) {
    if (Array.isArray(x) ? typeof k !== 'number' || k > x.length : typeof k === 'number') return item
    const o = x as Rec
    if (i === steps.length - 1) {
      if (value !== undefined) o[k] = value
      else if (Array.isArray(x)) x.splice(k as number, 1)
      else delete o[k]
      break
    }
    if (o[k] === undefined || o[k] === null) {
      if (value === undefined) return item
      o[k] = typeof steps[i + 1] === 'number' ? [] : {}
    }
    if (typeof o[k] !== 'object') return item
    way.push(o)
    x = o[k] as Rec
  }
  // what is left empty by taking something out goes too
  if (value === undefined) for (let i = way.length - 1; i >= 0; i--) {
    const child = way[i][steps[i]] as object
    if (Array.isArray(child) || Object.keys(child).length) break
    delete way[i][steps[i]]
  }
  return root
}
/** The record with its drafts in it; null: it goes away. */
export function withDrafts(id: string, item: Rec | null, changes: readonly ChangeRow[]): Rec | null {
  let now = item
  for (const c of changes) {
    if (c.op === 'delete') now = null
    else if (c.path === '') now = { ...(c.after as Rec), id }
    else if (now) now = put(now, c.path, c.op === 'unset' ? undefined : c.after)
  }
  return now
}

type Db = Queryable & { dialect: string }
const parsed = (db: Db, v: unknown) => (db.dialect === 'sqlite' && typeof v === 'string' ? (JSON.parse(v) as unknown) : v)
/** The drafts of a line: a path is a whole scope, never steps. */
export function putValues(values: Row[], rows: readonly ChangeRow[]): Row[] {
  let now = values
  for (const { item: key, path: scope, op, after } of rows) {
    now = now.filter((r) => r.key !== key || r.scope.startsWith('*') || (op !== 'delete' && scope !== '' && r.scope !== scope))
    if (op === 'delete' || op === 'unset') continue
    now.push(...(scope === '' ? Object.entries((after ?? {}) as Rec) : [[scope, after] as const]).flatMap(([s, json]) => (s === 'id' ? [] : [{ scope: s, key, json }])))
  }
  return now
}
/** What is set, here and for every museum. Only for lines this museum has: others are not for visitors. */
async function rowsOf(db: Db): Promise<Row[]> {
  const rows = await db.query<Row>("SELECT scope, key, json FROM sd_values WHERE (museum = $1 AND scope NOT LIKE '*%') OR (museum = '*' AND scope LIKE '*%') ORDER BY key, scope", [siteId()])
  return rows.flatMap((r) => (LINES.has(r.key) ? [{ scope: r.scope, key: r.key, json: parsed(db, r.json) }] : []))
}
/** Lines that only the server needs; the walk is not sent them. */
const INWARD = /^(search\.|front\.|home\.(?!tips$)|bazaar\.order$|visitors\.(countingDays|commentsHeld)$)/
const forWalk = (rows: Row[] | undefined) => rows?.filter((r) => !INWARD.test(r.key))
/** What the curators have set, for the walk. undefined: the switch is off, or Sutradhar's tables did not answer, and the museum is as it was made. */
export async function valuesFor(db: Db, env: Record<string, string | undefined> = process.env): Promise<Row[] | undefined> {
  if (env.SUTRADHAR_VALUES !== '1') return undefined
  try { return forWalk(cleanRows(await rowsOf(db))) ?? [] } catch (e) { console.error('[museum] Sutradhar’s values could not be read:', e); return undefined }
}
let kept: { at: number; is: Promise<Row[] | null> } | null = null
/**
 * Every line that is set, for the pages and answers the server makes; null when that cannot be told now. Asked for once a minute at
 * most, after a failure once in five seconds, and never waited for longer than two. Read one with `settingIn(rows, group, field, at)`.
 */
export function known(env: Record<string, string | undefined> = process.env): Promise<Row[] | null> {
  if (env.SUTRADHAR_VALUES !== '1') return Promise.resolve([])
  if (!kept || Date.now() - kept.at > 60_000) {
    const ask = async (): Promise<Row[]> => cleanRows(await rowsOf((await (await import('./services')).services()).db)) ?? []
    const mine = { at: Date.now(), is: Promise.race([ask().catch(() => null), new Promise<null>((done) => setTimeout(done, 2000, null).unref?.())]) }
    kept = mine
    void mine.is.then((r) => { if (!r) mine.at -= 55_000 })
  }
  return kept.is
}
/** The same where a page is better shown as it was made than not at all. */
export const pageValues = async (env: Record<string, string | undefined> = process.env): Promise<readonly Row[]> => (await known(env)) ?? []
/** For tests: what was kept is asked for again. */
export const forget = () => void (kept = null)
/** What the museum's door needs: the lines of the walk. */
export const doorValues = async () => forWalk([...(await pageValues())])

/** What is on show with the drafts in it, as publishing them would make it: a sculpture with a draft is taken from the working copy. */
async function putIn(db: Queryable, ex: ExhibitionRow, on: StoneContent, rows: readonly ChangeRow[]): Promise<StoneContent> {
  const of = (type: string) => rows.filter((r) => r.type === type)
  const works = new Map<string, ChangeRow[]>()
  for (const r of of('sculptures')) works.set(r.item, [...(works.get(r.item) ?? []), r])
  let pieces = on.pieces
  if (works.size) {
    const stored = new Map((await listItems(db, 'objects', ex.id)).filter((i) => i.kind === 'stone-piece').map((i) => [i.id, i as Rec]))
    const seen = (id: string, l: ChangeRow[]): StonePiece[] => {
      const next = withDrafts(id, stored.get(id) ?? null, l)
      if (!next) return []
      try {
        const p = normalizePiece({ kind: 'stone-piece', ...next })
        return isShown(p) ? [p] : []
      } catch {
        return [] // half written: it cannot be shown yet
      }
    }
    pieces = pieces.flatMap((p) => (works.has(p.id) ? seen(p.id, works.get(p.id)!) : [p]))
    for (const [id, l] of works) if (!on.pieces.some((p) => p.id === id)) pieces.push(...seen(id, l))
  }
  const film = withDrafts('film', { stops: on.film }, of('film'))
  const opening = withDrafts('opening', { hour: on.opening }, of('opening'))
  const texts = withDrafts('introduction', { ...on.texts }, of('introduction'))
  return {
    ...on, source: 'draft', pieces,
    film: Array.isArray(film?.stops) ? (film.stops as StoneContent['film']) : on.film,
    opening: (opening?.hour as StoneContent['opening'] | undefined) ?? on.opening,
    texts: on.texts || of('introduction').length ? { title: String(texts?.title ?? ex.title), subtitle: String(texts?.subtitle ?? ex.subtitle), intro: String(texts?.intro ?? '') } : on.texts,
  }
}

export type Seen = StoneContent & { preview: 'drafts' | 'ended' }
/** null: nothing is asked of Sutradhar, and the answer is this museum's as always. */
export async function seenThrough(db: Db, url: URL, ex: ExhibitionRow, on: StoneContent, env: Record<string, string | undefined> = process.env): Promise<Seen | null> {
  const secret = env.SUTRADHAR_PREVIEW_SECRET ?? ''
  const token = secret ? url.searchParams.get('preview') : null
  if (!token?.startsWith('v1.')) return null
  if (!tokenHolds(token, secret, { museum: siteId(), exhibition: ex.id })) return { ...on, preview: 'ended' }
  try {
    const rows = await db.query<ChangeRow>("SELECT type, item, path, after, op FROM sd_changes WHERE museum = $1 AND state = 'draft' AND (exhibition = $2 OR exhibition IS NULL) ORDER BY id", [siteId(), ex.id])
    const read = rows.map((r) => ({ ...r, after: parsed(db, r.after) })), set = read.filter((r) => r.type === 'value'), values = await valuesFor(db, env)
    return { ...(await putIn(db, ex, on, read)), ...(values || set.length ? { values: forWalk(cleanRows(putValues(values ?? [], set))) ?? [] } : {}), preview: 'drafts' }
  } catch (e) {
    console.error('[museum] Sutradhar’s drafts could not be read:', e)
    return { ...on, preview: 'ended' }
  }
}
