import type { MetadataRoute } from 'next'
import { pageValues } from '../src/server/sutradhar'
import { SITE as MUSEUM } from '../src/site'
import { settingIn } from '../src/metal/sutradhar/lines'
import { bazaarOpen } from '../src/metal/sutradhar/pages'

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
/** Made anew once an hour at most, for what the curators have set. */
export const revalidate = 3600
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await pageValues(); if (!settingIn(rows, 'search', 'found', { exhibition: MUSEUM.defaultExhibitionId })) return []
  return [
    { url: `${SITE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE}/gallery`, changeFrequency: 'weekly', priority: 0.9 },
    ...(bazaarOpen(rows) ? [{ url: `${SITE}/bazaar`, changeFrequency: 'weekly', priority: 0.8 } as const] : []),
    { url: `${SITE}/guide`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE}/credits`, changeFrequency: 'monthly', priority: 0.4 },
  ]
}
