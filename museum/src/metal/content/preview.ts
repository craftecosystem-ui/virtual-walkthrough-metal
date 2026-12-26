import { readContent } from './load'
import type { FilmStop, StoneContent } from './types'

export type StudioMessage =
  | { stone: 'content'; content: StoneContent }
  | { stone: 'show'; id: string }
  | { stone: 'film'; from: number }
export type PreviewMessage = { stone: 'ready' } | { stone: 'picked'; id: string } | { stone: 'error'; message: string }

export interface PreviewHandlers { onContent(c: StoneContent): void; onShow?(id: string): void; onFilm?(from: number): void }

export function connectStudio(h: PreviewHandlers): { send(m: PreviewMessage): void; close(): void } {
  const on = (e: MessageEvent) => {
    if (e.origin !== window.location.origin || e.source !== window.parent || window.parent === window) return
    const m = e.data as StudioMessage | null
    if (m?.stone === 'content') { const c = readContent(m.content); if (c) h.onContent(c) }
    else if (m?.stone === 'show' && typeof m.id === 'string') h.onShow?.(m.id)
    else if (m?.stone === 'film' && Number.isFinite(m.from)) h.onFilm?.(m.from)
  }
  window.addEventListener('message', on)
  const send = (m: PreviewMessage) => { if (window.parent !== window) window.parent.postMessage(m, window.location.origin) }
  return { send, close: () => window.removeEventListener('message', on) }
}

export function applyFilm(keys: FilmStop[], stops: readonly FilmStop[]) { keys.splice(0, keys.length, ...stops) }
