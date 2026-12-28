import { isOpening, isShown, normalizeFilm, normalizePiece } from './check'
import { bundledContent } from './seed'
import type { StoneContent, StonePiece } from './types'
import { cleanRows } from '../sutradhar/lines'
import { arrived } from './waiting'

export interface LoadOptions {
  exhibition?: string
  preview?: boolean
  timeoutMs?: number
  signal?: AbortSignal
  fetch?: typeof fetch
}

export function readContent(v: unknown): StoneContent | null {
  const c = v as Partial<StoneContent> | null
  if (!c || typeof c !== 'object' || !Array.isArray(c.pieces) || typeof c.release !== 'number') return null
  const pieces = c.pieces.flatMap((p): StonePiece[] => { try { const q = normalizePiece(p); return isShown(q) && arrived(q) && q.model && q.slot && (c.source === 'draft' || (q.license && q.credit)) ? [q] : [] } catch { return [] } })
  if (!pieces.length) return null
  const base = bundledContent()
  let film = base.film
  try { film = normalizeFilm(c.film) } catch { }
  const t = c.texts
  return { release: c.release, source: c.source === 'draft' ? 'draft' : c.release > 0 ? 'published' : 'bundled', publishedAt: typeof c.publishedAt === 'string' ? c.publishedAt : null, pieces, film, opening: isOpening(c.opening) ? c.opening : base.opening, texts: t && typeof t.title === 'string' && typeof t.subtitle === 'string' && typeof t.intro === 'string' ? t : null, ...(Array.isArray(c.values) ? { values: cleanRows(c.values) ?? [] } : {}) }
}

export async function loadStoneContent(o: LoadOptions = {}): Promise<StoneContent> {
  const q = new URLSearchParams()
  if (o.exhibition) q.set('exhibition', o.exhibition)
  if (o.preview) q.set('preview', '1')
  const stop = AbortSignal.timeout(o.timeoutMs ?? 4000)
  try {
    const r = await (o.fetch ?? fetch)(`/api/stone/content${q.size ? `?${q}` : ''}`, { credentials: 'same-origin', signal: o.signal ? AbortSignal.any([o.signal, stop]) : stop })
    return (r.ok ? readContent(await r.json()) : null) ?? bundledContent()
  } catch {
    return bundledContent()
  }
}
