import type { Dims, FilmStop, OpeningHour, Problem, StonePiece, StoneTexts } from '../../../metal/content/types'
import { api, request, type ContentStamp } from '../../api'
import { exQuery } from '../../exhibitionsApi'

export interface Release { release: number; at: string; by: string | null; note: string; pieces: number; restoredFrom?: number }
export interface Studio {
  pieces: StonePiece[]
  broken: { id: string; message: string }[]
  film: FilmStop[]
  opening: OpeningHour
  texts: StoneTexts | null
  digest: string
  stamps: Record<string, ContentStamp | undefined>
  problems: Problem[]
  newInBuild: { id: string; title: string }[]
  live: number
  unpublished: boolean
  livePieces: StonePiece[] | null
  releases: Release[]
}
const base = '/api/admin/stone', at = (p = '') => `${base}${p}${exQuery()}`
export const stoneApi = {
  studio: () => request<Studio>('GET', at()),
  save: (p: StonePiece, expected: string) => request<{ piece: StonePiece; updatedAt: string; updatedBy: string | null }>('PUT', at(`/pieces/${encodeURIComponent(p.id)}`), p, { 'x-expected-updated-at': expected }),
  remove: (id: string, expected: string) => api.remove('objects', id, { expectedUpdatedAt: expected }),
  inspect: (model: string) => request<Dims>('POST', at('/inspect'), { model }),
  film: (stops: FilmStop[] | null) => request<{ film: FilmStop[] }>('PUT', at('/film'), { stops }),
  opening: (hour: OpeningHour) => request<{ opening: OpeningHour }>('PUT', at('/opening'), { hour }),
  sync: () => request<{ added: number }>('POST', at('/sync'), {}),
  publish: (digest: string, note: string) => request<Release>('POST', at('/publish'), { digest, note }),
  restore: (n: number, target: 'live' | 'draft') => request<Release & { changed?: number }>('POST', at(`/releases/${n}/restore`), { target }),
}
export const fieldOf = (e: unknown): string => String(((e as { body?: { field?: unknown } } | null)?.body?.field as string | undefined) ?? '')
