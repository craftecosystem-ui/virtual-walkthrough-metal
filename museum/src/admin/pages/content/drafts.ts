import type { ContentCollection } from '../../../museum/content/types'

const PREFIX = 'museum.admin.draft:'
const MAX_AGE_MS = 30 * 86_400_000

export interface LocalDraft {
  draft: Record<string, unknown>
  isNew: boolean
  baseUpdatedAt: string | null
  savedAt: string
}

export const draftKey = (exhibitionId: string, c: ContentCollection, id: string) => `${PREFIX}${exhibitionId}:${c}:${id}`

function parse(raw: string | null): LocalDraft | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as LocalDraft
    if (!v || typeof v !== 'object' || !v.draft || typeof v.draft !== 'object' || typeof v.savedAt !== 'string') return null
    if (Date.now() - new Date(v.savedAt).getTime() > MAX_AGE_MS) return null
    return v
  } catch {
    return null
  }
}

export function readDraft(exhibitionId: string | null, c: ContentCollection, id: string): LocalDraft | null {
  if (!exhibitionId) return null
  try {
    return parse(window.localStorage.getItem(draftKey(exhibitionId, c, id)))
  } catch {
    return null
  }
}

export function writeDraft(exhibitionId: string | null, c: ContentCollection, id: string, d: Omit<LocalDraft, 'savedAt'>) {
  if (!exhibitionId) return
  try {
    window.localStorage.setItem(draftKey(exhibitionId, c, id), JSON.stringify({ ...d, savedAt: new Date().toISOString() }))
  } catch {
  }
}

export function clearDraft(exhibitionId: string | null, c: ContentCollection, id: string) {
  if (!exhibitionId) return
  try {
    window.localStorage.removeItem(draftKey(exhibitionId, c, id))
  } catch {
  }
}

export function newDrafts(exhibitionId: string | null, c: ContentCollection): { id: string; draft: LocalDraft }[] {
  const out: { id: string; draft: LocalDraft }[] = []
  if (!exhibitionId) return out
  const pre = draftKey(exhibitionId, c, '')
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (!k || !k.startsWith(pre)) continue
      const d = parse(window.localStorage.getItem(k))
      if (d?.isNew) out.push({ id: k.slice(pre.length), draft: d })
    }
  } catch {
  }
  return out
}
