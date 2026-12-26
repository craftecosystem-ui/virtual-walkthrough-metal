import type { SurfaceId } from './layout'
import type { ContentI18n } from '../i18n/core'

export type MotifId = 'rosette' | 'teardrop' | 'star-lattice' | 'leaf-trail' | 'diamond'

export interface ExhibitConfig {
  id: string
  title: string
  tradition: string
  artworkId: string
  placement: {
    surface: SurfaceId
    at: number
  }
  model?: string
  modelScale?: number
  placeholderMotif: MotifId
  placeholderSize?: [number, number]
  inkColor: string
  material?: string
  technique?: string
  artisan?: string
  artisanId?: string
  region?: string
  description?: string
  placeholder?: boolean
  alt?: string
  i18n?: ContentI18n<'title' | 'tradition' | 'artisan' | 'region' | 'material' | 'technique' | 'description' | 'alt'>
}

export const EXHIBITS: ExhibitConfig[] = []

export const DISPLAY_TABLE = { length: 0.9, depth: 0.55, height: 0.86, wallGap: 0.12 }

export function getExhibit(id: string) {
  return EXHIBITS.find((e) => e.id === id)
}
