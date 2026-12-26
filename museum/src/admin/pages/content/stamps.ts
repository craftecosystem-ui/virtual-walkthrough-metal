import type { ConflictBody, ContentStamp } from '../../api'

export type Stamps = Record<string, ContentStamp>
export const stampKey = (c: string, id: string) => `${c}/${id}`
export type ExpectedFor = (collection: string, id: string) => Promise<string>

export const DELETED_MESSAGE = 'This item was deleted after you opened it. Saving now would bring it back.'
export const UNCHECKED_MESSAGE = 'Couldn’t check whether someone else changed this item, so nothing was sent. Try again.'

export const DELETED_CONFLICT: ConflictBody = { error: 'conflict', message: DELETED_MESSAGE, current: null, updatedAt: null, updatedBy: null }

export function makeExpectedFor(current: () => Stamps | null, load: () => Promise<Stamps>, conflict: (body: ConflictBody) => Error): ExpectedFor {
  return async (collection, id) => {
    const key = stampKey(collection, id)
    const held = current()?.[key]
    if (held) return held.updatedAt
    let fresh: Stamps
    try {
      fresh = await load()
    } catch {
      throw new Error(UNCHECKED_MESSAGE)
    }
    const s = fresh[key] ?? current()?.[key]
    if (!s) throw conflict(DELETED_CONFLICT)
    return s.updatedAt
  }
}

export function mergeStamps(held: Stamps | null, fetched: Stamps): Stamps {
  if (!held) return fetched
  const out: Stamps = { ...fetched }
  for (const [k, f] of Object.entries(fetched)) {
    const h = held[k]
    if (h && Date.parse(h.updatedAt) > Date.parse(f.updatedAt)) out[k] = h
  }
  return out
}
