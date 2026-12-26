import type { ArtworkConfig } from '../config/artworks'
import type { ExhibitConfig } from '../config/exhibits'
import type { InfographicConfig } from '../config/infographics'
import type { SceneObjectConfig } from '../config/objects'
import type { VideoConfig } from '../config/videos'
import type { ContentI18n } from '../i18n/core'

export interface ExhibitionText {
  kicker: string
  title: string
  subtitle: string
  intro: string
  i18n?: ContentI18n<'kicker' | 'title' | 'subtitle' | 'intro'>
}

export interface MuseumContent {
  version: number
  exhibition: ExhibitionText
  welcome: { title: string; body: string; i18n?: ContentI18n<'title' | 'body'> }
  artworks: ArtworkConfig[]
  exhibits: ExhibitConfig[]
  infographics: InfographicConfig[]
  videos: VideoConfig[]
  objects: SceneObjectConfig[]
}

export type ContentCollection = 'artworks' | 'exhibits' | 'infographics' | 'videos' | 'objects'
