import type { Row } from '../sutradhar/reach'
import type { Piece } from '../world/collection'

export type Hour = 'day' | 'gold' | 'night'
export type OpeningHour = Hour | 'local'
export type License = NonNullable<Piece['license']>
export const LICENSES: readonly License[] = ['CC0', 'CC BY 4.0', 'Public domain', 'Shown by permission of the owner', 'Workshop']

export interface Dims { w: number; h: number; d: number; triangles: number; bytes: number; foot?: number[][]; points?: number[][] }

export interface StonePiece extends Piece {
  kind: 'stone-piece'
  visible: boolean
  dims?: Dims
  releaseNote?: string
}

export interface FilmStop {
  t: number
  p: [number, number, number]
  l: [number, number, number]
  say?: string
  hour?: Hour
}

export interface StoneTexts { title: string; subtitle: string; intro: string }

export interface StoneContent {
  release: number
  source: 'bundled' | 'published' | 'draft'
  publishedAt: string | null
  pieces: StonePiece[]
  film: FilmStop[]
  opening: OpeningHour
  texts: StoneTexts | null
  /** What the curators set in Sutradhar (sutradhar/settings.ts), when it is asked at all. */
  values?: readonly Row[]
}

export interface Problem {
  level: 'block' | 'warn'
  on: string
  field?: string
  message: string
}
