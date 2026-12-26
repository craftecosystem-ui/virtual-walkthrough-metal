import 'server-only'
import { createHash } from 'node:crypto'
import { checkContent, FieldError, isOpening, isShown, normalizeFilm, normalizePiece, stable } from '../metal/content/check'
import { bundledContent, bundledPieces } from '../metal/content/seed'
import type { FilmStop, OpeningHour, Problem, StoneContent, StonePiece, StoneTexts } from '../metal/content/types'
import { type Actor, audit } from './audit'
import { bumpVersion, type ExhibitionRow, type Item, listItems, putItem } from './contentStore'
import { type Db, nowIso, parseJson, type Queryable } from './db'
import { HttpError } from './util'

export const RELEASES_KEPT = 60

export interface ReleaseInfo { release: number; at: string; by: string | null; note: string; pieces: number; restoredFrom?: number }
type Snapshot = Pick<StoneContent, 'pieces' | 'film' | 'opening' | 'texts'>
interface ReleaseRow extends ReleaseInfo { id: string; content: Snapshot }

export interface Draft extends Snapshot {
  all: StonePiece[]
  broken: { id: string; message: string }[]
  digest: string
}

const digestOf = (s: Snapshot) => createHash('sha256').update(stable([s.pieces, s.film, s.opening, s.texts])).digest('hex').slice(0, 24)
const rowJson = async <T>(q: Queryable, ex: string, collection: string, id: string) => {
  const r = await q.one<{ json: unknown }>('SELECT json FROM content_items WHERE exhibition_id = $1 AND collection = $2 AND id = $3', [ex, collection, id])
  return r ? parseJson<T>(r.json) : undefined
}
function readTexts(ex: ExhibitionRow): StoneTexts {
  const t = parseJson<Partial<StoneTexts>>(ex.exhibition_text ?? '{}') ?? {}
  return { title: t.title || ex.title, subtitle: t.subtitle || ex.subtitle, intro: t.intro ?? '' }
}

export async function readDraft(q: Queryable, ex: ExhibitionRow): Promise<Draft> {
  const base = bundledContent(), all: StonePiece[] = [], broken: Draft['broken'] = []
  for (const i of await listItems(q, 'objects', ex.id)) {
    if (i.kind !== 'stone-piece') continue
    try { all.push(normalizePiece(i)) } catch (e) { broken.push({ id: i.id, message: (e as Error).message }) }
  }
  const film = (await rowJson<{ stops?: FilmStop[] }>(q, ex.id, 'stone-settings', 'film'))?.stops ?? base.film
  const opening = (await rowJson<{ hour?: OpeningHour }>(q, ex.id, 'stone-settings', 'opening'))?.hour ?? base.opening
  const s: Snapshot = { pieces: all.filter(isShown), film, opening, texts: readTexts(ex) }
  return { ...s, all, broken, digest: digestOf(s) }
}

const liveNumber = async (q: Queryable, ex: string) => (await rowJson<{ release?: number }>(q, ex, 'stone-state', 'live'))?.release ?? 0
const releaseId = (n: number) => `r${String(n).padStart(6, '0')}`
export const readRelease = (q: Queryable, ex: string, n: number) => rowJson<ReleaseRow>(q, ex, 'stone-releases', releaseId(n))

export async function readPublished(q: Queryable, ex: ExhibitionRow): Promise<StoneContent> {
  const n = await liveNumber(q, ex.id), r = n ? await readRelease(q, ex.id, n) : undefined
  const held = new Set((await listItems(q, 'objects', ex.id)).filter((i) => i.held === true).map((i) => i.id))
  const c: StoneContent = r ? { release: r.release, source: 'published', publishedAt: r.at, ...r.content } : bundledContent()
  return { ...c, pieces: c.pieces.filter((p) => !held.has(p.id)) }
}

export async function listReleases(q: Queryable, ex: string): Promise<{ live: number; liveDigest: string | null; releases: ReleaseInfo[] }> {
  const live = await liveNumber(q, ex)
  const rows = await q.query<{ json: unknown }>("SELECT json FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases' ORDER BY id DESC", [ex])
  let liveDigest: string | null = null
  const releases = rows.map((r) => {
    const { id: _id, content, ...info } = parseJson<ReleaseRow>(r.json)
    void _id
    if (info.release === live) liveDigest = digestOf(content)
    return info
  })
  return { live, liveDigest, releases }
}

const refuse = (problems: Problem[]): never => { throw new HttpError(422, problems.length === 1 ? problems[0].message : `${problems.length} things need fixing before this can be published.`, { problems }) }

async function store(q: Queryable, ex: ExhibitionRow, content: Snapshot, actor: Actor, note: string, restoredFrom?: number): Promise<ReleaseInfo> {
  const last = await q.one<{ id: string | null }>("SELECT MAX(id) AS id FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases'", [ex.id])
  const release = Number(last?.id?.slice(1) ?? 0) + 1, at = nowIso()
  const info: ReleaseInfo = { release, at, by: actor.email, note, pieces: content.pieces.length, ...(restoredFrom ? { restoredFrom } : {}) }
  const put = (collection: string, id: string, json: unknown) => q.run(
    `INSERT INTO content_items (exhibition_id, collection, id, json, sort, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (exhibition_id, collection, id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [ex.id, collection, id, JSON.stringify(json), release, at, actor.email])
  await put('stone-releases', releaseId(release), { id: releaseId(release), title: `Release ${release}`, ...info, content })
  await put('stone-state', 'live', { id: 'live', release })
  await q.run("DELETE FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases' AND id <= $2", [ex.id, releaseId(Math.max(0, release - RELEASES_KEPT))])
  await audit(q, actor, { action: restoredFrom ? 'stone.rollback' : 'stone.publish', targetKind: 'exhibition', targetId: ex.id, exhibitionId: ex.id, summary: restoredFrom ? `Put release ${restoredFrom} of “${ex.title}” back on show (as release ${release})` : `Published “${ex.title}”: release ${release}, ${content.pieces.length} pieces${note ? ` (${note})` : ''}`, detail: { release, restoredFrom } })
  await bumpVersion(q)
  return info
}

const RELEASE_LOCK = 72_2603
async function lock(db: Db, q: Queryable, ex: string) { if (db.dialect === 'postgres') await q.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [RELEASE_LOCK, ex]) }

export function publish(db: Db, ex: ExhibitionRow, actor: Actor, note: string, digest: string): Promise<ReleaseInfo> {
  return db.tx(async (q) => {
    await lock(db, q, ex.id)
    const d = await readDraft(q, ex)
    if (d.digest !== digest) throw new HttpError(409, 'Someone changed the draft while you were looking at it. Review it again before publishing.')
    const problems = [...d.broken.map((b): Problem => ({ level: 'block', on: b.id, message: b.message })), ...checkContent(d).filter((p) => p.level === 'block')]
    if (problems.length) refuse(problems)
    return store(q, ex, { pieces: d.pieces, film: d.film, opening: d.opening, texts: d.texts }, actor, note)
  })
}

export function rollback(db: Db, ex: ExhibitionRow, actor: Actor, n: number): Promise<ReleaseInfo> {
  return db.tx(async (q) => {
    await lock(db, q, ex.id)
    const r = await readRelease(q, ex.id, n)
    if (!r) throw new HttpError(404, 'That release is no longer kept.')
    const held = new Set((await listItems(q, 'objects', ex.id)).filter((i) => i.held === true).map((i) => i.id))
    const content = { ...r.content, pieces: r.content.pieces.filter((p) => !held.has(p.id)) }
    const problems = checkContent(content).filter((p) => p.level === 'block')
    if (problems.length) refuse(problems)
    return store(q, ex, content, actor, '', n)
  })
}

export async function restoreDraft(db: Db, ex: ExhibitionRow, actor: Actor, n: number): Promise<number> {
  const r = await readRelease(db, ex.id, n)
  if (!r) throw new HttpError(404, 'That release is no longer kept.')
  const now = new Map((await readDraft(db, ex)).all.map((p) => [p.id, p])), same = (a: unknown, b: unknown) => stable(a) === stable(b)
  let changed = 0
  const put = async (p: StonePiece) => { changed++; await putItem(db, 'objects', { ...p }, ex.id, { actor, op: 'restore' }) }
  for (const p of r.content.pieces) if (!same(now.get(p.id), p)) await put(p)
  const had = new Set(r.content.pieces.map((p) => p.id))
  for (const p of now.values()) if (!had.has(p.id) && isShown(p)) await put({ ...p, visible: false })
  await saveFilm(db, ex, actor, r.content.film)
  await saveOpening(db, ex, actor, r.content.opening)
  await audit(db, actor, { action: 'stone.restoreDraft', targetKind: 'exhibition', targetId: ex.id, exhibitionId: ex.id, summary: `Loaded release ${n} of “${ex.title}” into the draft (${changed} pieces changed)` })
  return changed
}

const asField = <T>(fn: () => T): T => {
  try { return fn() } catch (e) { if (e instanceof FieldError) throw new HttpError(400, e.message, { field: e.field }); throw e }
}
const saveSetting = (db: Db, ex: ExhibitionRow, actor: Actor, item: Item, summary: string) =>
  putItem(db, 'stone-settings', item, ex.id, { actor, onWrite: (q) => audit(q, actor, { action: 'stone.settings', targetKind: 'exhibition', targetId: ex.id, exhibitionId: ex.id, summary }) })

export async function saveFilm(db: Db, ex: ExhibitionRow, actor: Actor, stops: unknown): Promise<FilmStop[]> {
  const film = asField(() => normalizeFilm(stops ?? bundledContent().film))
  await saveSetting(db, ex, actor, { id: 'film', title: 'Film', stops: film }, `Saved the film of “${ex.title}” (${film.length} stops)`)
  return film
}
export async function saveOpening(db: Db, ex: ExhibitionRow, actor: Actor, hour: unknown): Promise<OpeningHour> {
  if (!isOpening(hour)) throw new HttpError(400, 'The opening hour is day, gold, night or local.', { field: 'opening' })
  await saveSetting(db, ex, actor, { id: 'opening', title: 'Opening hour', hour }, `Set the opening hour of “${ex.title}” to ${hour}`)
  return hour
}

export async function newInBuild(q: Queryable, ex: string): Promise<StonePiece[]> {
  const known = new Set((await q.query<{ id: string }>(
    `SELECT id FROM content_items WHERE exhibition_id = $1 AND collection = 'objects'
     UNION SELECT item_id AS id FROM content_revisions WHERE exhibition_id = $1 AND collection = 'objects'`, [ex])).map((r) => r.id))
  return bundledPieces().filter((p) => !known.has(p.id))
}
