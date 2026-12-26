import type { TourStop } from '../config/tour'
import { SITE } from '../../site'

export interface ExhibitionInfo {
  id: string
  slug: string
  title: string
  subtitle: string
  status: 'draft' | 'published'
  isDefault: boolean
  theme: { accent?: string }
}

export const DEFAULT_EXHIBITION_SLUG: string = SITE.defaultExhibitionId

export const CURRENT_EXHIBITION: ExhibitionInfo = {
  id: DEFAULT_EXHIBITION_SLUG,
  slug: DEFAULT_EXHIBITION_SLUG,
  title: SITE.defaultExhibitionTitle,
  subtitle: '',
  status: 'published',
  isDefault: true,
  theme: {},
}

export const TOUR_OVERRIDE: { stops: TourStop[] | null } = { stops: null }

export const isHexColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export const exhibitionPath = (e: Pick<ExhibitionInfo, 'slug' | 'isDefault'>) => (e.isDefault ? '/gallery' : `/gallery/${encodeURIComponent(e.slug)}`)
