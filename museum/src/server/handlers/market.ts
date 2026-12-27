import 'server-only'
import { randomBytes, randomUUID } from 'node:crypto'
import { stable } from '../../metal/content/check'
import type { StonePiece } from '../../metal/content/types'
import type { Next } from '../../metal/market/checkout'
import { clean, FieldError, LISTING_ID, normalizeEnquiry } from '../../metal/market/form'
import { buyRefusal, normalizeListing, pieceRefusal, problems, saysIvory } from '../../metal/market/rules'
import { seedListings } from '../../metal/market/seed'
import { modelOf, wareOf } from '../../metal/market/wares'
import { inEnglish, type MarketKey, type Vars } from '../../metal/market/words'
import { ENQUIRY_STATES, labelOf, LIMITS, minorDigits, PURPOSES, TALL, wishText, type Enquiry, type EnquiryState, type Listing, type PublicListing, type Purpose } from '../../metal/market/types'
import { SITE } from '../../site'
import { type Actor, audit } from '../audit'
import { checkExpected, defaultExhibitionRow, getMeta, listArtisansPublic, setMeta } from '../contentStore'
import { type Db, nowIso, parseJson, type Queryable } from '../db'
import { route } from '../http'
import { metaKey, siteId } from '../site'
import { providersFor } from '../payments'
import { readDraft, readPublished } from '../stone'
import type { StorageDriver } from '../storage'
import { createOrder } from './orders'
import { settingIn } from '../../metal/sutradhar/lines'
import { bazaarAsks, bazaarOpen, offerFor } from '../../metal/sutradhar/pages'
import type { Row as SetRow } from '../../metal/sutradhar/reach'
import { pageValues } from '../sutradhar'
import { createRateLimiter, decodeParam, fail, HttpError, inList, isRecord } from '../util'

interface Row { id: string; draft: unknown; live: unknown; archived: number; sort: number; updated_at: string; updated_by: string | null; published_at: string | null }

const asField = <T>(fn: () => T): T => { try { return fn() } catch (e) { if (e instanceof FieldError) throw new HttpError(400, e.message, { field: e.field, ...(e.key ? { key: e.key, vars: e.vars } : {}) }); throw e } }
/** Refused with a sentence the panel can say in the visitor's language. */
const tell = (status: number, key: MarketKey, { vars, ...o }: { field?: string; gone?: string[]; vars?: Vars } = {}): never => { throw new HttpError(status, inEnglish(key, vars), { ...o, key, ...(vars ? { vars } : {}) }) }
const stampAfter = (prev?: string | null) => new Date(Math.max(Date.now(), prev ? Date.parse(prev) + 1 : 0)).toISOString()

const seeded = new WeakMap<Db, Map<string, Promise<void>>>()
function ready(db: Db): Promise<void> {
  const site = siteId(), mine = seeded.get(db) ?? new Map<string, Promise<void>>()
  seeded.set(db, mine)
  let p = mine.get(site)
  if (!p) {
    p = db.tx(async (q) => {
      const key = metaKey('market_wares_at'), at = nowIso()
      if (await getMeta(q, key)) return
      for (const [i, l] of seedListings().entries()) await q.run('INSERT INTO market_listings (site, id, draft, live, sort, created_at, updated_at, published_at) VALUES ($1, $2, $3, $3, $4, $5, $5, $5) ON CONFLICT (site, id) DO NOTHING', [site, l.id, JSON.stringify(l), i, at])
      await setMeta(q, key, at)
    })
    p.catch(() => mine.delete(site))
    mine.set(site, p)
  }
  return p
}

async function collection(q: Queryable) {
  const ex = await defaultExhibitionRow(q)
  if (!ex) return { now: new Map<string, StonePiece>(), shown: new Map<string, StonePiece>() }
  const [draft, live] = await Promise.all([readDraft(q, ex), readPublished(q, ex)]), by = (l: StonePiece[]) => new Map(l.map((p) => [p.id, p]))
  return { now: by(draft.all), shown: by(live.pieces) }
}
type Pieces = Awaited<ReturnType<typeof collection>>
const refusal = (c: Pieces, piece: string) => pieceRefusal(piece, c.now.get(piece)) ?? (c.shown.has(piece) ? pieceRefusal(piece, c.shown.get(piece)) : null)

/** The shelf's own order, and before or behind it what Sutradhar moves. */
const inTurn = (rows: Row[], set: readonly SetRow[]) => { if (!set.some((r) => r.key === 'bazaar.order')) return rows; const at = new Map(rows.map((r) => [r.id, settingIn(set, 'bazaar', 'order', { work: { type: 'listings', id: String(r.id) } })])); return [...rows].sort((a, b) => at.get(a.id)! - at.get(b.id)!) }

export async function publicListings(db: Db): Promise<PublicListing[]> {
  await ready(db)
  const [rows, pieces, makers, set] = await Promise.all([db.query<Row>('SELECT * FROM market_listings WHERE site = $1 AND live IS NOT NULL AND archived = 0 ORDER BY sort, id', [siteId()]), collection(db), listArtisansPublic(db), pageValues()])
  return inTurn(rows, set).flatMap((r): PublicListing[] => {
    const { confirmed, maker, ...l } = parseJson<Listing>(r.live), m = maker ? makers.find((x) => x.id === maker && !x.placeholder) : undefined
    if (l.piece && refusal(pieces, l.piece)) return []
    const p = l.piece ? pieces.shown.get(l.piece) : undefined, ware = l.piece ? null : wareOf(l.id), payNow = !!l.price && !l.guide && (l.availability === 'available' || l.availability === 'order') && providersFor(l.price.currency).length > 0
    return [{ ...l, material: confirmed ? l.material : '', size: confirmed ? l.size : '', ...(p ? { model: { src: p.model, polish: p.polish, tint: p.tint } } : ware ? { model: modelOf(ware) } : {}), ...(m ? { maker: { id: m.id, name: m.name } } : {}), ...(payNow ? { payNow } : {}) }]
  })
}

export const publicMarket = route(async (c) => {
  const listings = bazaarOpen(await pageValues()) ? await publicListings(c.db) : []
  c.headers.set('cache-control', 'public, max-age=0, s-maxage=15')
  return { listings }
})

const find = (q: Queryable, id: string) => q.one<Row>('SELECT * FROM market_listings WHERE site = $1 AND id = $2', [siteId(), id])
const findLocked = (db: Db, q: Queryable, id: string) => q.one<Row>(`SELECT * FROM market_listings WHERE site = $1 AND id = $2${db.dialect === 'postgres' ? ' FOR UPDATE' : ''}`, [siteId(), id])
const expected = (req: Request) => req.headers.get('x-expected-updated-at')?.trim() || undefined
const stampRow = (r: Row | undefined) => (r ? { json: r.draft, sort: Number(r.sort), updated_at: r.updated_at, updated_by: r.updated_by } : undefined)

const REVISIONS_KEPT = 50
async function remember(q: Queryable, id: string, op: string, json: Listing, actor: Actor, at: string) {
  await q.run('INSERT INTO market_revisions (site, listing_id, op, json, actor_email, created_at) VALUES ($1, $2, $3, $4, $5, $6)', [siteId(), id, op, JSON.stringify(json), actor.email, at])
  await q.run(`DELETE FROM market_revisions WHERE site = $1 AND listing_id = $2 AND id <= (SELECT id FROM market_revisions WHERE site = $1 AND listing_id = $2 ORDER BY id DESC LIMIT 1 OFFSET ${REVISIONS_KEPT})`, [siteId(), id])
}

async function checkRefs(q: Queryable, storage: StorageDriver, l: Listing) {
  if (l.piece) { const why = refusal(await collection(q), l.piece); if (why) return fail(400, why, 'piece') }
  if (l.maker && !(await listArtisansPublic(q)).some((m) => m.id === l.maker)) return fail(400, 'Choose a maker from the Makers page.', 'maker')
  if (!l.photos.length) return
  const media = new Map((await q.query<{ folder: string; stored_name: string; filename: string }>("SELECT folder, stored_name, filename FROM media WHERE site = $1 AND mime LIKE 'image/%'", [siteId()])).map((m) => [storage.urlFor(`${m.folder}/${m.stored_name}`), m.filename]))
  l.photos.forEach((p, i) => {
    const file = media.get(p.src)
    if (file === undefined) fail(400, 'Choose photographs from this museum’s media library.', `photos[${i}]`)
    else if (saysIvory(file)) fail(400, 'Nothing named ivory can be offered here.', `photos[${i}]`)
  })
}

function toStudio(r: Row, pieces: Pieces) {
  const listing = parseJson<Listing>(r.draft), why = listing.piece ? refusal(pieces, listing.piece) : null
  return { listing, live: r.live != null, changed: r.live != null && stable(parseJson(r.live)) !== stable(listing), archived: Number(r.archived) === 1, updatedAt: r.updated_at, updatedBy: r.updated_by, refused: why, problems: problems(listing) }
}

export const studioMarket = route(async (c) => {
  await c.requireCurator()
  await ready(c.db)
  const [rows, pieces, makers, fresh] = await Promise.all([
    c.db.query<Row>('SELECT * FROM market_listings WHERE site = $1 ORDER BY sort, id', [siteId()]), collection(c.db), listArtisansPublic(c.db),
    c.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM market_enquiries WHERE site = $1 AND state = 'new'", [siteId()]),
  ])
  return {
    listings: rows.map((r) => toStudio(r, pieces)),
    pieces: [...pieces.now.values()].filter((p) => !refusal(pieces, p.id)).map((p) => ({ id: p.id, title: p.title, text: p.text, shown: pieces.shown.has(p.id) })),
    makers: makers.map((m) => ({ id: m.id, name: m.name, placeholder: m.placeholder })),
    newEnquiries: Number(fresh?.n ?? 0),
  }
})

export const putListing = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator(), id = decodeParam(c.params.id), b = await c.json({ maxBytes: 32 * 1024 })
  if (!isRecord(b)) return fail(400, 'Body must be a JSON object')
  if (b.id !== undefined && b.id !== id) return fail(400, 'Body id does not match URL id', 'id')
  const l = asField(() => normalizeListing({ ...b, id })), want = expected(c.req)
  await ready(c.db)
  await c.db.tx(async (q) => {
    const row = await findLocked(c.db, q, id)
    checkExpected(want, stampRow(row))
    if (row && Number(row.archived) === 1) fail(409, 'This listing is archived. Take it out of the archive first.')
    await checkRefs(q, c.storage, l)
    const at = stampAfter(row?.updated_at)
    if (row) await q.run('UPDATE market_listings SET draft = $3, updated_at = $4, updated_by = $5 WHERE site = $1 AND id = $2', [siteId(), id, JSON.stringify(l), at, user.email])
    else {
      const last = await q.one<{ m: number | null }>('SELECT MAX(sort) AS m FROM market_listings WHERE site = $1', [siteId()])
      const n = await q.run('INSERT INTO market_listings (site, id, draft, sort, created_at, updated_at, updated_by) VALUES ($1, $2, $3, $4, $5, $5, $6) ON CONFLICT (site, id) DO NOTHING', [siteId(), id, JSON.stringify(l), Number(last?.m ?? -1) + 1, at, user.email])
      if (!n) checkExpected('new', stampRow(await find(q, id)))
    }
    await remember(q, id, row ? 'update' : 'create', l, user, at)
    await audit(q, user, { action: row ? 'market.update' : 'market.create', targetKind: 'listing', targetId: id, summary: `${row ? 'Saved' : 'Added'} the bazaar listing “${l.title}”` })
  })
  return toStudio((await find(c.db, id))!, await collection(c.db))
})

const ACTIONS = { publish: 'Published', unpublish: 'Took down', archive: 'Archived', unarchive: 'Took out of the archive' } as const
export const setListingState = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator(), id = decodeParam(c.params.id), b = await c.json(), action = isRecord(b) ? b.action : undefined
  if (typeof action !== 'string' || !Object.hasOwn(ACTIONS, action)) return fail(400, `"action" must be one of ${Object.keys(ACTIONS).join(', ')}`)
  const act = action as keyof typeof ACTIONS
  await ready(c.db)
  await c.db.tx(async (q) => {
    const row = await findLocked(c.db, q, id)
    if (!row) return fail(404, 'That listing does not exist.')
    checkExpected(expected(c.req), stampRow(row))
    const l = parseJson<Listing>(row.draft), at = stampAfter(row.updated_at)
    if (act === 'publish') {
      if (Number(row.archived) === 1) fail(409, 'This listing is archived. Take it out of the archive first.')
      const list = problems(asField(() => normalizeListing(l)))
      if (list.length) throw new HttpError(422, list.length === 1 ? list[0].message : `${list.length} things need finishing before this can be published.`, { problems: list, field: list[0].field })
      await checkRefs(q, c.storage, l)
      await q.run('UPDATE market_listings SET live = draft, published_at = $3, updated_at = $3, updated_by = $4 WHERE site = $1 AND id = $2', [siteId(), id, at, user.email])
    } else await q.run(`UPDATE market_listings SET ${act === 'unarchive' ? 'archived = 0' : act === 'archive' ? 'archived = 1, live = NULL' : 'live = NULL'}, updated_at = $3, updated_by = $4 WHERE site = $1 AND id = $2`, [siteId(), id, at, user.email])
    await remember(q, id, act, l, user, at)
    await audit(q, user, { action: `market.${act}`, targetKind: 'listing', targetId: id, summary: `${ACTIONS[act]} the bazaar listing “${l.title}”` })
  })
  return toStudio((await find(c.db, id))!, await collection(c.db))
})

export const listingHistory = route<{ id: string }>(async (c) => {
  await c.requireCurator()
  const rows = await c.db.query<{ id: number; op: string; json: unknown; actor_email: string | null; created_at: string }>('SELECT id, op, json, actor_email, created_at FROM market_revisions WHERE site = $1 AND listing_id = $2 ORDER BY id DESC', [siteId(), decodeParam(c.params.id)])
  return { revisions: rows.map((r) => ({ rev: Number(r.id), op: r.op, listing: parseJson<Listing>(r.json), by: r.actor_email, at: r.created_at })) }
})

export const orderListings = route(async (c) => {
  const user = await c.requireCurator(), b = await c.json()
  if (!isRecord(b) || !Array.isArray(b.ids) || b.ids.length > 2000 || !b.ids.every((x): x is string => typeof x === 'string' && LISTING_ID.test(x))) return fail(400, 'Body must be { ids: string[] }')
  const ids = [...new Set(b.ids)]
  await c.db.tx(async (q) => {
    const have = (await q.query<{ id: string }>('SELECT id FROM market_listings WHERE site = $1 ORDER BY sort, id', [siteId()])).map((r) => r.id)
    const order = [...ids.filter((x) => have.includes(x)), ...have.filter((x) => !ids.includes(x))]
    for (const [i, id] of order.entries()) await q.run('UPDATE market_listings SET sort = $3 WHERE site = $1 AND id = $2 AND sort <> $3', [siteId(), id, i])
    await audit(q, user, { action: 'market.order', targetKind: 'listing', targetId: '', summary: 'Changed the order of the bazaar' })
  })
  return { ok: true }
})

interface EnquiryRow { id: string; ref: string; state: EnquiryState; purpose: Purpose; name: string; email: string; phone: string; message: string; items: unknown; wish: unknown; note: string; created_at: string; updated_at: string; updated_by: string | null }
const toEnquiry = (r: EnquiryRow): Enquiry => ({ id: r.id, ref: r.ref, state: r.state, purpose: r.purpose, name: r.name, email: r.email, phone: r.phone, message: r.message, items: parseJson<Enquiry['items']>(r.items), ...(r.wish == null ? {} : { wish: parseJson<Enquiry['wish']>(r.wish) }), note: r.note, createdAt: r.created_at, updatedAt: r.updated_at, updatedBy: r.updated_by })

export const ENQUIRY_MAX_BYTES = 16 * 1024
const perIp = createRateLimiter(5, 10 * 60_000), triesPerIp = createRateLimiter(40, 10 * 60_000)
const MAX_NEW = 2000
const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
const newRef = () => { let s = ''; while (s.length < 6) for (const b of randomBytes(8)) if (b < 240 && s.length < 6) s += LETTERS[b % 30]; return `CM-${s}` }

export const sendEnquiry = route(async (c) => {
  if (!triesPerIp(c.ip)) return tell(429, 'form.no.tries')
  const b = await c.json({ maxBytes: ENQUIRY_MAX_BYTES })
  const answer = (ref: string, next: Next) => { c.status = 201; return { ref, next } }
  if (isRecord(b) && b.website) return answer(newRef(), { kind: 'reply' })
  const e = asField(() => normalizeEnquiry(b)), set = await pageValues()
  if (!bazaarAsks(set)) return tell(403, 'market.shut')
  if (e.wish) {
    const o = offerFor(set), has = (l: readonly { id: string }[], id: string) => l.some((x) => x.id === id)
    if (!has(o.kinds, e.wish.kind)) return tell(400, 'form.no.kind', { field: 'wish.kind' })
    if (!has(o.stones, e.wish.stone)) return tell(400, 'form.no.stone', { field: 'wish.stone' })
    if (!has(o.finishes, e.wish.finish)) return tell(400, 'form.no.finish', { field: 'wish.finish' })
    if (e.wish.height > o.tallest) return tell(400, 'form.no.height', { field: 'wish.height', vars: { min: TALL.min, max: o.tallest } })
  }
  const on = new Map((await publicListings(c.db)).map((l) => [l.id, l])), gone = e.items.filter((i) => !on.has(i.id)).map((i) => i.id)
  if (gone.length) return tell(400, 'form.no.gone', { field: 'items', gone })
  const items = e.items.map(({ id, qty }): Enquiry['items'][number] => { const l = on.get(id)!; return { id, title: l.title, qty, ...(l.price ? { price: l.price, ...(l.guide ? { guide: true } : {}) } : {}) } })
  if (e.purpose === 'buy') for (const i of e.items) { const l = on.get(i.id)!, why = buyRefusal(l.availability); if (why) return tell(400, why, { field: 'purpose', vars: { title: l.title } }) }
  if (!perIp(c.ip)) return tell(429, 'form.no.several')
  const open = await c.db.one<{ n: number }>("SELECT COUNT(*) AS n FROM market_enquiries WHERE site = $1 AND state = 'new'", [siteId()])
  if (Number(open?.n ?? 0) >= MAX_NEW) return tell(503, 'form.no.room')
  const id = randomUUID(), at = nowIso(), firm = items.map((i) => ({ i, l: on.get(i.id)! }))
  const pay = e.purpose === 'buy' && !e.wish && firm.length > 0 && firm.every(({ i, l }) => l.payNow && l.price!.currency === firm[0].l.price!.currency && (l.availability === 'order' || i.qty === 1))
  for (let tries = 0; ; tries++) {
    const ref = newRef()
    let n: number
    try {
      n = await c.db.run('INSERT INTO market_enquiries (id, site, ref, purpose, name, email, phone, message, items, wish, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11) ON CONFLICT DO NOTHING', [id, siteId(), ref, e.purpose, e.name, e.email, e.phone, e.message, JSON.stringify(items), e.wish ? JSON.stringify(e.wish) : null, at])
    } catch (err) {
      console.error('[museum] an enquiry could not be stored:', (err as { code?: string }).code ?? 'unknown')
      return tell(500, 'form.no.kept')
    }
    if (n && pay) {
      try { const o = await createOrder(c.db, { ref, enquiry: id, currency: firm[0].l.price!.currency, lines: firm.map(({ i, l }) => ({ id: i.id, title: i.title, qty: i.qty, minor: l.price!.minor })) }); return answer(ref, { kind: 'pay', url: `/bazaar/pay/${o.token}` }) } catch (err) { console.error('[museum] an order could not be made:', (err as { code?: string }).code ?? 'unknown') }
    }
    if (n) return answer(ref, { kind: 'reply' })
    if (tries > 4) return tell(500, 'form.no.kept')
  }
})

export const listEnquiries = route(async (c) => {
  await c.requireCurator()
  const rows = await c.db.query<EnquiryRow>('SELECT * FROM market_enquiries WHERE site = $1 ORDER BY created_at DESC, id LIMIT 2000', [siteId()])
  return { enquiries: rows.map(toEnquiry) }
})

export const patchEnquiry = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator(), b = await c.json()
  if (!isRecord(b) || (b.state === undefined && b.note === undefined)) return fail(400, 'Body must be { state?, note? }')
  if (b.state !== undefined && !ENQUIRY_STATES.includes(b.state as EnquiryState)) return fail(400, `"state" must be one of ${ENQUIRY_STATES.join(', ')}`, 'state')
  const note = b.note === undefined ? undefined : clean(b.note, true)
  if (note !== undefined && note.length > LIMITS.note) return fail(400, `At most ${LIMITS.note} characters.`, 'note')
  return c.db.tx(async (q) => {
    const row = await q.one<EnquiryRow>(`SELECT * FROM market_enquiries WHERE site = $1 AND id = $2${c.db.dialect === 'postgres' ? ' FOR UPDATE' : ''}`, [siteId(), c.params.id])
    if (!row) return fail(404, 'That enquiry does not exist. It may have been deleted.')
    const want = expected(c.req)
    if (want && Date.parse(want) !== Date.parse(row.updated_at)) return fail(409, `This enquiry was changed${row.updated_by ? ` by ${row.updated_by}` : ''} while you had it open. It has been loaded again.`)
    const state = (b.state as EnquiryState | undefined) ?? row.state, at = stampAfter(row.updated_at)
    await q.run('UPDATE market_enquiries SET state = $3, note = $4, updated_at = $5, updated_by = $6 WHERE site = $1 AND id = $2', [siteId(), row.id, state, note ?? row.note, at, user.email])
    await audit(q, user, { action: 'market.enquiry', targetKind: 'enquiry', targetId: row.id, summary: state !== row.state ? `Marked enquiry ${row.ref} as ${state}` : `Changed the note on enquiry ${row.ref}` })
    return toEnquiry({ ...row, state, note: note ?? row.note, updated_at: at, updated_by: user.email })
  })
})

export const deleteEnquiry = route<{ id: string }>(async (c) => {
  const user = await c.requireCurator()
  await c.db.tx(async (q) => {
    const row = await q.one<{ ref: string }>('SELECT ref FROM market_enquiries WHERE site = $1 AND id = $2', [siteId(), c.params.id])
    if (!row) return fail(404, 'That enquiry does not exist. It may have been deleted already.')
    await q.run('DELETE FROM market_enquiries WHERE site = $1 AND id = $2', [siteId(), c.params.id])
    await audit(q, user, { action: 'market.enquiryDelete', targetKind: 'enquiry', targetId: c.params.id, summary: `Deleted enquiry ${row.ref} and the visitor’s details` })
  })
  return { ok: true }
})

export const csvCell = (v: string | number) => { const s = String(v); return `"${(/^[\s]*[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` }

export const exportEnquiries = route(async (c) => {
  const user = await c.requireCurator(), state = c.url.searchParams.get('state')
  const states = ENQUIRY_STATES.filter((s) => !state || s === state)
  if (!states.length) return fail(400, 'Unknown state')
  const rows = (await c.db.query<EnquiryRow>(`SELECT * FROM market_enquiries WHERE site = $1 AND state IN (${inList([...states], 1)}) ORDER BY created_at DESC, id`, [siteId(), ...states])).map(toEnquiry)
  const price = (i: Enquiry['items'][number]) => (i.price ? ` at ${(i.price.minor / 10 ** minorDigits(i.price.currency)).toFixed(minorDigits(i.price.currency))} ${i.price.currency}` : '')
  const head = ['Reference', 'Received', 'State', 'Purpose', 'Name', 'Email', 'Phone', 'Things', 'Commission', 'Message', 'Note']
  const lines = [head, ...rows.map((r) => [r.ref, r.createdAt, r.state, labelOf(PURPOSES, r.purpose), r.name, r.email, r.phone, r.items.map((i) => `${i.qty} × ${i.title}${price(i)}`).join('; '), r.wish ? wishText(r.wish) : '', r.message, r.note])]
  await audit(c.db, user, { action: 'market.export', targetKind: 'enquiry', targetId: '', summary: `Exported ${rows.length} ${rows.length === 1 ? 'enquiry' : 'enquiries'}` })
  return new Response(`\ufeff${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}\r\n`, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${SITE.fileStem}-enquiries-${nowIso().slice(0, 10)}.csv"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
})
