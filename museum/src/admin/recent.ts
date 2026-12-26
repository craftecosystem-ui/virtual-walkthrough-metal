export interface RecentItem {
  tab: string
  id: string
  title: string
  exhibition: string
  at: string
}

const KEY = 'museum.admin.recent'
const MAX = 12
export const RECENT_CHANGED = 'museum-admin:recent'

function load(): RecentItem[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    const v: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(v)
      ? v.filter(
          (x): x is RecentItem =>
            !!x && typeof x === 'object' && typeof (x as RecentItem).id === 'string' && typeof (x as RecentItem).tab === 'string' && typeof (x as RecentItem).exhibition === 'string' && !!(x as RecentItem).exhibition,
        )
      : []
  } catch {
    return []
  }
}

export function recordRecent(item: { tab: string; id: string; title?: string }, exhibition: string | null) {
  if (typeof window === 'undefined' || !item.id || !exhibition) return
  const entry: RecentItem = { tab: item.tab, id: item.id, title: item.title?.trim() || item.id, exhibition, at: new Date().toISOString() }
  const next = [entry, ...load().filter((r) => !(r.tab === entry.tab && r.id === entry.id && r.exhibition === exhibition))].slice(0, MAX)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
  }
  window.dispatchEvent(new Event(RECENT_CHANGED))
}

export function readRecent(exhibition?: string | null, limit = 5): RecentItem[] {
  if (typeof window === 'undefined') return []
  const all = load()
  if (exhibition === undefined) return all.slice(0, limit)
  return exhibition ? all.filter((r) => r.exhibition === exhibition).slice(0, limit) : []
}

export function forgetRecent(tab: string, id: string, exhibition?: string | null) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(load().filter((r) => !(r.tab === tab && r.id === id && (!exhibition || r.exhibition === exhibition)))))
  } catch {
  }
  window.dispatchEvent(new Event(RECENT_CHANGED))
}
