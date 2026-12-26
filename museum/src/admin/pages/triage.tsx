import { useCallback, useEffect, useRef, useState } from 'react'
import { Kbd } from '../ui'

export const overviewStale = () => window.dispatchEvent(new Event('museum-admin:overview'))

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el || !el.tagName) return false
  return el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.getAttribute('role') === 'combobox'
}

export type TriageMap = Record<string, (e: KeyboardEvent) => void>

export function useTriageKeys(map: TriageMap, enabled = true) {
  const live = useRef(map)
  useEffect(() => {
    live.current = map
  })
  useEffect(() => {
    if (!enabled) return
    let gAt = 0
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if (isTyping(e.target)) return
      if (document.querySelector('dialog[open]') || document.querySelector('.ui-popover')) return
      if (e.key === 'g') {
        gAt = Date.now()
        return
      }
      if (Date.now() - gAt < 1200) {
        gAt = 0
        return
      }
      if (e.key === 'Enter' && (e.target as HTMLElement | null)?.closest?.('a, button, [role="button"], summary')) return
      const fn = live.current[e.key]
      if (!fn) return
      e.preventDefault()
      fn(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}

export function useCursor(ids: string[], scrollSel = '[data-cursor="true"]') {
  const [index, setIndex] = useState(-1)
  const [announce, setAnnounce] = useState('')
  const byKey = useRef(false)
  const clamped = ids.length ? Math.min(Math.max(index, -1), ids.length - 1) : -1
  const currentId = clamped >= 0 ? ids[clamped] : null

  useEffect(() => {
    if (!byKey.current || !currentId) return
    byKey.current = false
    const el = document.querySelector<HTMLElement>(scrollSel)
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('[data-reduced-motion="true"]')
    el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [currentId, scrollSel])

  const move = useCallback(
    (delta: number, label?: (id: string, i: number) => string) => {
      if (!ids.length) return
      const next = clamped < 0 ? (delta > 0 ? 0 : ids.length - 1) : Math.min(ids.length - 1, Math.max(0, clamped + delta))
      byKey.current = true
      setIndex(next)
      setAnnounce(label ? label(ids[next], next) : `${next + 1} of ${ids.length}`)
    },
    [ids, clamped],
  )
  const setCurrent = useCallback(
    (id: string | null) => {
      const i = id ? ids.indexOf(id) : -1
      setIndex(i)
    },
    [ids],
  )
  return { index: clamped, currentId, move, setCurrent, announce }
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
type SortVal = string | number | null | undefined

export function sortRows<R>(rows: R[], value: ((r: R) => SortVal) | undefined, dir: 'asc' | 'desc'): R[] {
  if (!value) return rows
  const d = dir === 'asc' ? 1 : -1
  return rows
    .map((r, i) => ({ r, i, v: value(r) }))
    .sort((a, b) => {
      if (a.v === b.v) return a.i - b.i
      if (a.v === null || a.v === undefined || a.v === '') return 1
      if (b.v === null || b.v === undefined || b.v === '') return -1
      const c = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : collator.compare(String(a.v), String(b.v))
      return c * d || a.i - b.i
    })
    .map((x) => x.r)
}

export async function chunked(ids: string[], run: (chunk: string[]) => Promise<{ updated: number }>, size = 200) {
  let updated = 0
  const failed: string[] = []
  let lastError: unknown = null
  for (let i = 0; i < ids.length; i += size) {
    const chunk = ids.slice(i, i + size)
    try {
      updated += (await run(chunk)).updated
    } catch (e) {
      failed.push(...chunk)
      lastError = e
    }
  }
  return { updated, failed, lastError }
}

export function useRefreshOnFocus(fn: () => void, enabled = true) {
  const live = useRef(fn)
  useEffect(() => {
    live.current = fn
  })
  useEffect(() => {
    if (!enabled) return
    let last = Date.now()
    const run = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5000) return
      last = Date.now()
      live.current()
    }
    window.addEventListener('focus', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      window.removeEventListener('focus', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [enabled])
}

export function readStore<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = window.localStorage.getItem(key)
    return v && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
  } catch {
    return fallback
  }
}
export function writeStore(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
  }
}

export function hashTail(page: string): string {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  if (!h.startsWith(`${page}/`)) return ''
  try {
    return decodeURIComponent(h.slice(page.length + 1))
  } catch {
    return ''
  }
}
export const hashQuery = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '')

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

export function KeyLegend({ keys }: { keys: [string, string][] }) {
  return (
    <p className="ops-keys hide-phone" aria-label="Keyboard shortcuts">
      {keys.map(([k, what]) => (
        <span key={k}>
          <Kbd keys={k} /> {what}
        </span>
      ))}
    </p>
  )
}
