import 'server-only'
import { checkContent, isBundledModel } from '../../metal/content/check'
import { hasPlace } from '../../metal/content/fit'
import { glbHeader, GlbError, inspectGlb } from '../../metal/content/glb'
import type { Dims, StoneContent } from '../../metal/content/types'
import { audit } from '../audit'
import { hasRole } from '../auth'
import { findExhibition, type Item, listStamps, putItem } from '../contentStore'
import type { Db } from '../db'
import { route } from '../http'
import { siteId } from '../site'
import { listReleases, newInBuild, publish, readDraft, readPublished, restoreDraft, rollback, saveFilm, saveOpening } from '../stone'
import type { StorageDriver } from '../storage'
import { seenThrough, valuesFor } from '../sutradhar'
import { fail, ID_RE, isRecord } from '../util'
import { adminExhibition } from './content'

export const publicStone = route(async (c) => {
  const slug = c.url.searchParams.get('exhibition'), wantsDraft = c.url.searchParams.get('preview') === '1'
  const ex = await findExhibition(c.db, slug)
  if (!ex) return fail(404, 'Exhibition not found')
  const u = wantsDraft || ex.status !== 'published' ? await c.user() : null, curator = !!u && hasRole(u.role, 'curator')
  if (ex.status !== 'published' && !curator) return fail(404, 'Exhibition not found')
  if (wantsDraft && curator) {
    const { pieces, film, opening, texts } = await readDraft(c.db, ex)
    return { release: 0, source: 'draft', publishedAt: null, pieces, film, opening, texts } satisfies StoneContent
  }
  const content = await readPublished(c.db, ex), drafts = await seenThrough(c.db, c.url, ex, content)
  if (drafts) return drafts // a signed link of Sutradhar's; never kept by anybody on the way
  if (ex.status === 'published') c.headers.set('cache-control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=60')
  const values = await valuesFor(c.db); return values ? { ...content, values } : content
})

export const studio = route(async (c) => {
  await c.requireCurator()
  const ex = await adminExhibition(c)
  const [d, stamps, rel, fresh] = await Promise.all([readDraft(c.db, ex), listStamps(c.db, ex.id), listReleases(c.db, ex), newInBuild(c.db, ex.id)])
  const live = rel.live ? await readPublished(c.db, ex) : null
  return {
    pieces: d.all, broken: d.broken, film: d.film, opening: d.opening, texts: d.texts, digest: d.digest,
    stamps: Object.fromEntries(d.all.map((p) => [p.id, stamps[`objects/${p.id}`]])),
    problems: checkContent(d),
    newInBuild: fresh.map((p) => ({ id: p.id, title: p.title })),
    live: rel.live, unpublished: rel.liveDigest !== d.digest, livePieces: live ? live.pieces : null, releases: rel.releases,
  }
})

async function measure(db: Db, storage: StorageDriver, model: string): Promise<Dims> {
  const rows = await db.query<{ folder: string; stored_name: string }>("SELECT folder, stored_name FROM media WHERE site = $1 AND mime = 'model/gltf-binary'", [siteId()])
  const key = rows.map((r) => `${r.folder}/${r.stored_name}`).find((k) => storage.urlFor(k) === model)
  if (!key) return fail(400, 'Choose a model from this museum’s media library.', 'model')
  const size = (await storage.stat(key))?.size
  try {
    const head = size ? await storage.readRange(key, 0, 19) : null
    if (!head || !size) return fail(400, 'That model is no longer in storage. Upload it again.', 'model')
    const { json } = glbHeader(head), { w, h, d, triangles, bytes } = inspectGlb((await storage.readRange(key, 0, 19 + json))!, size)
    return { w, h, d, triangles, bytes }
  } catch (e) {
    if (e instanceof GlbError) return fail(400, e.message, 'model')
    throw e
  }
}

export const inspectModel = route(async (c) => {
  await c.requireCurator()
  const b = await c.json()
  if (!isRecord(b) || typeof b.model !== 'string') return fail(400, 'Body must be { model: string }')
  return measure(c.db, c.storage, b.model)
})

export const putPiece = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator()
  const ex = await adminExhibition(c), id = decodeURIComponent(c.params.id)
  if (!ID_RE.test(id)) return fail(400, 'The id may use letters, digits, “-” and “_”.', 'id')
  const b = await c.json({ maxBytes: 64 * 1024 })
  if (!isRecord(b)) return fail(400, 'Body must be a JSON object')
  if (b.id !== undefined && b.id !== id) return fail(400, 'Body id does not match URL id', 'id')
  const item: Item = { ...b, id, kind: 'stone-piece' }
  delete item.dims
  if (typeof item.model === 'string' && item.model && !isBundledModel(item.model)) item.dims = await measure(c.db, c.storage, item.model)
  const r = await putItem(c.db, 'objects', item, ex.id, {
    actor: user,
    expectedUpdatedAt: c.req.headers.get('x-expected-updated-at')?.trim() || undefined,
    onWrite: async (q, w) => {
      const lifted = w.previous?.held === true && w.item?.held !== true
      await audit(q, user, { action: lifted ? 'stone.releaseHold' : w.op === 'create' ? 'content.create' : 'content.update', targetKind: 'objects', targetId: id, exhibitionId: ex.id, summary: lifted ? `Lifted the hold on “${String(w.item?.title)}”: ${String(w.item?.releaseNote)}` : w.previous && !w.previous.held && w.item?.held ? `Put “${String(w.item?.title)}” on hold` : `${w.op === 'create' ? 'Added' : 'Saved'} piece “${String(w.item?.title)}”` })
    },
  })
  return { piece: r.item, updatedAt: r.updatedAt, updatedBy: r.updatedBy }
})

export const putFilm = route(async (c) => {
  const user = await c.requireCurator(), ex = await adminExhibition(c), b = await c.json({ maxBytes: 128 * 1024 })
  if (!isRecord(b) || !('stops' in b)) return fail(400, 'Body must be { stops: FilmStop[] | null }')
  return { film: await saveFilm(c.db, ex, user, b.stops) }
})
export const putOpening = route(async (c) => {
  const user = await c.requireCurator(), ex = await adminExhibition(c), b = await c.json()
  return { opening: await saveOpening(c.db, ex, user, isRecord(b) ? b.hour : undefined) }
})
export const syncBuild = route(async (c) => {
  const user = await c.requireCurator(), ex = await adminExhibition(c), added = await newInBuild(c.db, ex.id), fresh = new Set(added.map((p) => p.id)), shown = (await readDraft(c.db, ex)).all.filter((p) => p.visible && !p.held && !fresh.has(p.id)).map((p) => ({ slot: p.slot }))
  for (const p of added) { const visible = hasPlace(p.slot, shown); if (visible) shown.push({ slot: p.slot }); await putItem(c.db, 'objects', { ...p, visible }, ex.id, { actor: user, expectedUpdatedAt: 'new' }) }
  if (added.length) await audit(c.db, user, { action: 'stone.sync', targetKind: 'exhibition', targetId: ex.id, exhibitionId: ex.id, summary: `Added ${added.length} new pieces from this build to “${ex.title}”`, detail: { ids: added.map((p) => p.id) } })
  return { added: added.length }
})
export const publishStone = route(async (c) => {
  const user = await c.requireCurator(), ex = await adminExhibition(c), b = await c.json()
  if (!isRecord(b) || typeof b.digest !== 'string') return fail(400, 'Body must be { digest: string, note?: string }')
  return publish(c.db, ex, user, typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '', b.digest)
})
export const restoreRelease = route<{ n: string }>(async (c) => {
  const user = await c.requireCurator(), ex = await adminExhibition(c), b = await c.json(), n = Number(c.params.n)
  if (!Number.isInteger(n) || n < 1) return fail(400, 'Unknown release')
  if (!isRecord(b) || (b.target !== 'live' && b.target !== 'draft')) return fail(400, 'Body must be { target: "live" | "draft" }')
  return b.target === 'live' ? rollback(c.db, ex, user, n) : { changed: await restoreDraft(c.db, ex, user, n) }
})
