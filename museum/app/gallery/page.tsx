import type { Metadata } from 'next'
import { doorValues } from '../../src/server/sutradhar'
import { SITE } from '../../src/site'
import { StoneClient } from '../../src/metal/ui/StoneClient'
import { found } from '../found'
import { Letters } from './Letters'

export const generateMetadata = (): Promise<Metadata> => found({ title: SITE.name, description: SITE.description, siteName: SITE.name, page: { absolute: SITE.shortName } })

/** Made anew once a minute at most, for what the curators have set. */
export const revalidate = 60

export default async function GalleryPage() {
  return <><Letters /><StoneClient id={SITE.defaultExhibitionId} values={await doorValues()} /></>
}
