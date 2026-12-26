import 'server-only'
import { bundledContent } from '../src/metal/content/seed'
import type { StoneContent } from '../src/metal/content/types'
import { findExhibition } from '../src/server/contentStore'
import { services } from '../src/server/services'
import { readPublished } from '../src/server/stone'
import { pageValues } from '../src/server/sutradhar'
import { SITE } from '../src/site'
import { worksFor } from '../src/metal/sutradhar/pages'

export async function publishedContent(): Promise<StoneContent> { const [is, rows] = await Promise.all([published(), pageValues()]); return rows.length ? { ...is, pieces: worksFor(is.pieces, rows) } : is }
async function published(): Promise<StoneContent> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      (async () => { const { db } = await services(); const ex = await findExhibition(db, SITE.defaultExhibitionId); return ex ? await readPublished(db, ex) : bundledContent() })(),
      new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('content store timeout')), 4000) }),
    ])
  } catch (e) {
    console.warn('[pages] using the bundled collection:', (e as Error).message)
    return bundledContent()
  } finally { clearTimeout(timer) }
}
