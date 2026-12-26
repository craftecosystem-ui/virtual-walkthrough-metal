import 'server-only'
import { randomUUID } from 'node:crypto'
import { audit } from '../audit'
import { nowIso } from '../db'
import { route } from '../http'
import { settingIn } from '../../metal/sutradhar/lines'
import { siteId } from '../site'
import { known, pageValues } from '../sutradhar'
import { createRateLimiter, fail, ID_RE, inList, isItemKind, isRecord, readBulkIds } from '../util'

const commentLimit = createRateLimiter(5, 60_000)

interface Row {
  id: string
  item_kind: string
  item_id: string
  body: string
  hidden: number
  created_at: string
  display_name: string
  email?: string
  user_id?: string
}

const toComment = (r: Row) => ({
  id: r.id,
  itemKind: r.item_kind || null,
  itemId: r.item_id || null,
  body: r.body,
  displayName: r.display_name,
  createdAt: r.created_at,
})

export const listComments = route(async (c) => {
  const kind = c.url.searchParams.get('itemKind') ?? ''
  const id = c.url.searchParams.get('itemId') ?? ''
  if (Boolean(kind) !== Boolean(id)) return fail(400, 'Pass both itemKind and itemId, or neither for the guestbook')
  if (kind && !isItemKind(kind)) return fail(400, 'Invalid itemKind')
  const set = await pageValues(); if (!settingIn(set, 'visitors', 'comments', {})) return []
  const rows = await c.db.query<Row>(
    `SELECT c.*, u.display_name FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.site = $3 AND c.item_kind = $1 AND c.item_id = $2 AND c.hidden = 0
     ORDER BY c.created_at DESC LIMIT 200`,
    [kind, id, siteId()],
  )
  return rows.map(toComment)
})

export const postComment = route(async (c) => {
  const user = await c.requireUser()
  const b = await c.json()
  if (!isRecord(b)) return fail(400, 'Body must be an object')
  const kind = b.itemKind ?? ''
  const id = b.itemId ?? ''
  if (typeof kind !== 'string' || typeof id !== 'string') return fail(400, 'itemKind/itemId must be strings')
  if (Boolean(kind) !== Boolean(id)) return fail(400, 'Pass both itemKind and itemId, or neither for the guestbook')
  if (kind && !isItemKind(kind)) return fail(400, 'Invalid itemKind')
  if (id && !ID_RE.test(id)) return fail(400, 'Invalid itemId')
  const told = await known(), set = told ?? [], longest = settingIn(set, 'visitors', 'commentsLongest', {})
  if (!settingIn(set, 'visitors', 'comments', {})) return fail(403, 'The guest book is closed at present')
  const body = typeof b.body === 'string' ? b.body.trim() : ''
  if (body.length < 1 || body.length > longest) return fail(400, `Comment must be 1–${longest} characters`)
  if (!commentLimit(user.id)) return fail(429, 'You are commenting too fast, please wait a minute')
  // Every visitor's line waits until a curator has read it, however they signed in. Staff write as the museum.
  // The curators can let those with a proved address be seen at once (Sutradhar); while that cannot be told, all wait.
  const waits = async () => !told || settingIn(set, 'visitors', 'commentsHeld', {}) || !Number((await c.db.one<{ email_verified: number }>('SELECT email_verified FROM users WHERE id = $1', [user.id]))?.email_verified)
  const hidden = user.role === 'visitor' && (await waits()) ? 1 : 0
  const row: Row = { id: randomUUID(), item_kind: kind, item_id: id, body, hidden, created_at: nowIso(), display_name: user.displayName }
  await c.db.run(
    `INSERT INTO comments (id, user_id, item_kind, item_id, body, hidden, created_at, site) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO NOTHING`,
    [row.id, user.id, kind, id, body, hidden, row.created_at, siteId()],
  )
  c.status = 201
  return { ...toComment(row), pending: hidden === 1 }
})

export const adminListComments = route(async (c) => {
  await c.requireAdmin()
  const rows = await c.db.query<Row>(
    `SELECT c.*, u.display_name, u.email FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.site = $1 ORDER BY c.created_at DESC LIMIT 2000`,
    [siteId()],
  )
  return rows.map((r) => ({ ...toComment(r), hidden: Number(r.hidden) === 1, userId: r.user_id, userEmail: r.email }))
})

const commentTrace = (body: string) => ({ length: body.length })
const where = (r: Pick<Row, 'item_kind' | 'item_id'>) => (r.item_kind ? `on ${r.item_kind} “${r.item_id}”` : 'in the guestbook')

export const adminPatchComment = route<{ id: string }>(async (c) => {
  const user = await c.requireAdmin()
  const b = await c.json()
  if (!isRecord(b) || typeof b.hidden !== 'boolean') return fail(400, 'Body must be { hidden: boolean }')
  const hidden = b.hidden
  await c.db.tx(async (q) => {
    const row = await q.one<Row>('SELECT * FROM comments WHERE id = $1 AND site = $2', [c.params.id, siteId()])
    if (!row) return fail(404, 'Comment not found')
    await q.run('UPDATE comments SET hidden = $1 WHERE id = $2 AND site = $3', [hidden ? 1 : 0, c.params.id, siteId()])
    await audit(q, user, {
      action: hidden ? 'comments.hide' : 'comments.unhide',
      targetKind: 'comment',
      targetId: c.params.id,
      summary: `${hidden ? 'Hid' : 'Showed'} a comment ${where(row)}`,
      detail: commentTrace(row.body),
    })
  })
  return { ok: true }
})

export const adminDeleteComment = route<{ id: string }>(async (c) => {
  const user = await c.requireAdmin()
  await c.db.tx(async (q) => {
    const row = await q.one<Row>('SELECT * FROM comments WHERE id = $1 AND site = $2', [c.params.id, siteId()])
    if (!row) return fail(404, 'Comment not found')
    await q.run('DELETE FROM comments WHERE id = $1 AND site = $2', [c.params.id, siteId()])
    await audit(q, user, { action: 'comments.delete', targetKind: 'comment', targetId: c.params.id, summary: `Deleted a comment ${where(row)}`, detail: commentTrace(row.body) })
  })
  return { ok: true }
})

const BULK_VERB: Record<string, string> = { hide: 'Hid', unhide: 'Showed', delete: 'Deleted' }

export const adminBulkComments = route(async (c) => {
  const user = await c.requireAdmin()
  const b = await c.json()
  if (!isRecord(b)) return fail(400, "Body must be { ids, action: 'hide' | 'unhide' | 'delete' }")
  const ids = readBulkIds(b.ids)
  const action = b.action
  if (typeof action !== 'string' || !Object.hasOwn(BULK_VERB, action)) return fail(400, '"action" must be hide, unhide or delete')
  const site = siteId()
  const updated = await c.db.tx(async (q) => {
    const n =
      action === 'delete'
        ? await q.run(`DELETE FROM comments WHERE site = $1 AND id IN (${inList(ids, 1)})`, [site, ...ids])
        : await q.run(`UPDATE comments SET hidden = $1 WHERE site = $2 AND id IN (${inList(ids, 2)})`, [action === 'hide' ? 1 : 0, site, ...ids])
    if (n) {
      await audit(q, user, {
        action: 'comments.bulk',
        targetKind: 'comment',
        targetId: ids.length === 1 ? ids[0] : '',
        summary: `${BULK_VERB[action]} ${n} comment${n === 1 ? '' : 's'}`,
        detail: { action, ids },
      })
    }
    return n
  })
  return { updated }
})
