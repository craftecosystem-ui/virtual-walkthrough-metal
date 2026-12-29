import 'server-only'
import { createHash } from 'node:crypto'
import { checkContent, FieldError, isOpening, isShown, normalizeFilm, normalizePiece, stable } from '../metal/content/check'
import { bundledContent, bundledPieces } from '../metal/content/seed'
import type { FilmStop, OpeningHour, Problem, StoneContent, StonePiece, StoneTexts } from '../metal/content/types'
import { type Actor, audit } from './audit'
import { bumpVersion, type ExhibitionRow, type Item, listItems, putItem } from './contentStore'
import { type Db, nowIso, parseJson, type Queryable } from './db'
import { current, layOver, overOf, type Over, same, type Snapshot } from './over'
import { SITE } from '../site'
import { HttpError } from './util'

export const RELEASES_KEPT = 60

export interface ReleaseInfo { release: number; at: string; by: string | null; note: string; pieces: number; restoredFrom?: number }
interface ReleaseRow extends ReleaseInfo { id: string; content: Snapshot; over?: Over }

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

/** What this exhibition says without a word of a curator's. */
const usualTexts = (ex: ExhibitionRow): StoneTexts => ({ title: ex.title, subtitle: ex.subtitle, intro: '' })
/** The build's own museum in the form the working copy has, its held works too. */
function build(): Snapshot & { all: StonePiece[] } {
  const c = bundledContent(), all = bundledPieces().map(normalizePiece)
  return { pieces: all.filter(isShown), film: c.film, opening: c.opening, texts: null, all }
}
/** What visitors get of a release: the running build with the curators' changes, or, of an older release, what it stored. */
const shownOf = (r: ReleaseRow, ex: ExhibitionRow): Snapshot => (r.over ? layOver(build(), r.over, usualTexts(ex)) : r.content)
const liveRow = async (q: Queryable, ex: string) => { const n = await liveNumber(q, ex); return n ? await readRelease(q, ex, n) : undefined }
/** The last thing that happened to each work somebody has saved or deleted. A work without a line is as a build brought it. */
const lastOps = async (q: Queryable, ex: string) => new Map((await q.query<{ item_id: string; op: string }>(
  `SELECT item_id, op FROM content_revisions WHERE id IN (SELECT MAX(id) FROM content_revisions WHERE exhibition_id = $1 AND collection = 'objects' GROUP BY item_id)`, [ex])).map((r) => [r.item_id, r.op]))

/**
 * The working copy: the build's works with the curators' changes, and the curators' own works. A work of the build that has no row
 * here is in it all the same, unless somebody deleted it.
 */
export async function readDraft(q: Queryable, ex: ExhibitionRow): Promise<Draft> {
  const base = build(), rows: StonePiece[] = [], broken: Draft['broken'] = [], brought = new Map(base.all.map((p) => [p.id, p])), ops = await lastOps(q, ex.id), live = await liveRow(q, ex.id), have = new Set<string>()
  for (const i of await listItems(q, 'objects', ex.id)) {
    have.add(i.id)
    if (i.kind !== 'stone-piece') continue
    const own = brought.get(i.id)
    if (own && !ops.has(i.id)) { rows.push(own); continue } // the seed of some build, never touched
    try { const p = normalizePiece(i); rows.push(own ? current(p, own, live) : p) } catch (e) { broken.push({ id: i.id, message: (e as Error).message }) }
  }
  const mine = new Map(rows.map((p) => [p.id, p])), all = [...base.all.flatMap((p) => mine.get(p.id) ?? (have.has(p.id) || ops.get(p.id) === 'delete' ? [] : [p])), ...rows.filter((p) => !brought.has(p.id))]
  // a film or an hour that was saved, and was the build's own when it was published, goes on with the build
  const kept = <K extends 'film' | 'opening'>(k: K, own: Snapshot[K] | undefined): Snapshot[K] => (own === undefined || (live?.over && live.over[k] === undefined && same(own, live.content[k])) ? base[k] : own)
  const stops = (await rowJson<{ stops?: FilmStop[] }>(q, ex.id, 'stone-settings', 'film'))?.stops, film = kept('film', stops && stops)
  const opening = kept('opening', (await rowJson<{ hour?: OpeningHour }>(q, ex.id, 'stone-settings', 'opening'))?.hour)
  const s: Snapshot = { pieces: all.filter(isShown), film, opening, texts: readTexts(ex) }
  return { ...s, all, broken, digest: digestOf(s) }
}

const liveNumber = async (q: Queryable, ex: string) => (await rowJson<{ release?: number }>(q, ex, 'stone-state', 'live'))?.release ?? 0
const releaseId = (n: number) => `r${String(n).padStart(6, '0')}`
export const readRelease = (q: Queryable, ex: string, n: number) => rowJson<ReleaseRow>(q, ex, 'stone-releases', releaseId(n))

export async function readPublished(q: Queryable, ex: ExhibitionRow): Promise<StoneContent> {
  const n = await liveNumber(q, ex.id), r = n ? await readRelease(q, ex.id, n) : undefined
  const held = new Set((await listItems(q, 'objects', ex.id)).filter((i) => i.held === true).map((i) => i.id))
  const c: StoneContent = r ? { release: r.release, source: 'published', publishedAt: r.at, ...shownOf(r, ex) } : bundledContent()
  return { ...c, pieces: c.pieces.filter((p) => !held.has(p.id)) }
}

export async function listReleases(q: Queryable, exhibition: ExhibitionRow): Promise<{ live: number; liveDigest: string | null; releases: ReleaseInfo[] }> {
  const ex = exhibition.id, live = await liveNumber(q, ex)
  const rows = await q.query<{ json: unknown }>("SELECT json FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases' ORDER BY id DESC", [ex])
  let liveDigest: string | null = null
  const releases = rows.map((r) => {
    const row = parseJson<ReleaseRow>(r.json), { id: _id, content: _content, over: _over, ...info } = row
    void _id; void _content; void _over
    if (info.release === live) { const s = shownOf(row, exhibition); liveDigest = digestOf({ ...s, texts: s.texts ?? usualTexts(exhibition) }) }
    return info
  })
  return { live, liveDigest, releases }
}

const refuse = (problems: Problem[]): never => { throw new HttpError(422, problems.length === 1 ? problems[0].message : `${problems.length} things need fixing before this can be published.`, { problems }) }

async function store(q: Queryable, ex: ExhibitionRow, content: Snapshot, actor: Actor, note: string, restoredFrom?: number, over?: Over): Promise<ReleaseInfo> {
  const last = await q.one<{ id: string | null }>("SELECT MAX(id) AS id FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases'", [ex.id])
  const release = Number(last?.id?.slice(1) ?? 0) + 1, at = nowIso()
  const info: ReleaseInfo = { release, at, by: actor.email, note, pieces: content.pieces.length, ...(restoredFrom ? { restoredFrom } : {}) }
  const put = (collection: string, id: string, json: unknown) => q.run(
    `INSERT INTO content_items (exhibition_id, collection, id, json, sort, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (exhibition_id, collection, id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [ex.id, collection, id, JSON.stringify(json), release, at, actor.email])
  await put('stone-releases', releaseId(release), { id: releaseId(release), title: `Release ${release}`, ...info, content, ...(over ? { over } : {}) })
  await put('stone-state', 'live', { id: 'live', release })
  await q.run("DELETE FROM content_items WHERE exhibition_id = $1 AND collection = 'stone-releases' AND id <= $2", [ex.id, releaseId(Math.max(0, release - RELEASES_KEPT))])
  await audit(q, actor, { action: restoredFrom ? 'stone.rollback' : 'stone.publish', targetKind: 'exhibition', targetId: ex.id, exhibitionId: ex.id, summary: restoredFrom ? `Put release ${restoredFrom} of “${ex.title}” back on show (as release ${release})` : `Published “${ex.title}”: release ${release}, ${content.pieces.length} pieces${note ? ` (${note})` : ''}`, detail: { release, restoredFrom } })
  await bumpVersion(q)
  return info
}

const RELEASE_LOCK = 72_2603
async function lock(db: Db, q: Queryable, ex: string) { if (db.dialect === 'postgres') await q.query('SELECT pg_advisory_xact_lock($1, hashtext($2))', [RELEASE_LOCK, ex]) }

/** What visitors see now and would lose, though nobody deleted, hid or held it. */
async function lost(q: Queryable, ex: ExhibitionRow, d: Draft): Promise<Problem[]> {
  const stays = new Set(d.all.map((p) => p.id)), ops = await lastOps(q, ex.id)
  return (await readPublished(q, ex)).pieces.filter((p) => !stays.has(p.id) && ops.get(p.id) !== 'delete')
    .map((p): Problem => ({ level: 'block', on: p.id, message: `“${p.title}” is on show and would be gone, though nobody took it away.` }))
}
export function publish(db: Db, ex: ExhibitionRow, actor: Actor, note: string, digest: string): Promise<ReleaseInfo> {
  return db.tx(async (q) => {
    await lock(db, q, ex.id)
    const d = await readDraft(q, ex)
    if (d.digest !== digest) throw new HttpError(409, 'Someone changed the draft while you were looking at it. Review it again before publishing.')
    const problems = [...d.broken.map((b): Problem => ({ level: 'block', on: b.id, message: b.message })), ...checkContent(d).filter((p) => p.level === 'block')]
    problems.push(...(await lost(q, ex, d)))
    if (problems.length) refuse(problems)
    const content = { pieces: d.pieces, film: d.film, opening: d.opening, texts: d.texts }
    return store(q, ex, content, actor, note, undefined, overOf(content, build(), { title: SITE.defaultExhibitionTitle, subtitle: SITE.defaultExhibitionSubtitle, intro: '' }))
  })
}

export function rollback(db: Db, ex: ExhibitionRow, actor: Actor, n: number): Promise<ReleaseInfo> {
  return db.tx(async (q) => {
    await lock(db, q, ex.id)
    const r = await readRelease(q, ex.id, n)
    if (!r) throw new HttpError(404, 'That release is no longer kept.')
    const held = new Set((await listItems(q, 'objects', ex.id)).filter((i) => i.held === true).map((i) => i.id))
    const was = shownOf(r, ex), content = { ...was, texts: was.texts ?? usualTexts(ex), pieces: was.pieces.filter((p) => !held.has(p.id)) }
    const problems = checkContent(content).filter((p) => p.level === 'block')
    if (problems.length) refuse(problems)
    return store(q, ex, content, actor, '', n, r.over && { ...r.over, gone: [...new Set([...r.over.gone, ...was.pieces.filter((p) => held.has(p.id)).map((p) => p.id)])], added: r.over.added.filter((p) => !held.has(p.id)) })
  })
}

export async function restoreDraft(db: Db, ex: ExhibitionRow, actor: Actor, n: number): Promise<number> {
  const r = await readRelease(db, ex.id, n)
  if (!r) throw new HttpError(404, 'That release is no longer kept.')
  const now = new Map((await readDraft(db, ex)).all.map((p) => [p.id, p])), was = shownOf(r, ex)
  let changed = 0
  const put = async (p: StonePiece) => { changed++; await putItem(db, 'objects', { ...p }, ex.id, { actor, op: 'restore' }) }
  for (const p of was.pieces) if (!same(now.get(p.id), p)) await put(p)
  const had = new Set(was.pieces.map((p) => p.id))
  for (const p of now.values()) if (!had.has(p.id) && isShown(p)) await put({ ...p, visible: false })
  await saveFilm(db, ex, actor, was.film)
  await saveOpening(db, ex, actor, was.opening)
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

/** The build's works that have no row here yet and that nobody deleted. They are in the draft all the same. */
export async function newInBuild(q: Queryable, ex: string): Promise<StonePiece[]> {
  const have = new Set((await q.query<{ id: string }>("SELECT id FROM content_items WHERE exhibition_id = $1 AND collection = 'objects'", [ex])).map((r) => r.id)), ops = await lastOps(q, ex)
  return bundledPieces().filter((p) => !have.has(p.id) && ops.get(p.id) !== 'delete')
}
