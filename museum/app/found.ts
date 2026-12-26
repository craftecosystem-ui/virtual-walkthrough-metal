/** What a search engine lists and a messenger shows of a link: the museum's own words, or the curators' (Sutradhar, "Search engines and links"). */
import type { Metadata } from 'next'
import { pageValues } from '../src/server/sutradhar'
import { SITE } from '../src/site'
import { settingIn } from '../src/metal/sutradhar/lines'

interface Card { title: string; description: string; siteName: string; /** the title of the page itself, when it is another than that of the link */ page?: Metadata['title'] }
/** Unset, the picture is app/opengraph-image.jpg; named here it goes before that file. */
export async function found({ title, description, siteName, page }: Card, lang = 'en', exhibition: string = SITE.defaultExhibitionId): Promise<Metadata> {
  const rows = await pageValues(), at = { exhibition, lang }, own = settingIn(rows, 'search', 'title', at), t = own || title, d = settingIn(rows, 'search', 'description', at) || description, picture = settingIn(rows, 'search', 'picture', at)
  return {
    title: own && !(page && typeof page === 'object' && 'template' in page) ? { absolute: own } : own ? { default: own, template: (page as { template: string }).template } : (page ?? { absolute: title }), description: d,
    ...(settingIn(rows, 'search', 'found', at) ? {} : { robots: { index: false, follow: false } }),
    openGraph: { type: 'website', siteName, title: t, description: d, ...(picture ? { images: [{ url: picture, alt: t }] } : {}) },
    twitter: { card: 'summary_large_image', title: t, description: d, ...(picture ? { images: [picture] } : {}) },
  }
}
