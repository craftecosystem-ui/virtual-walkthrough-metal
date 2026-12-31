import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { exhibitionForPage } from '@/server/pages'
import { doorValues } from '@/server/sutradhar'
import { bcp47 } from '../../../src/metal/i18n/core'
import '../../../src/metal/i18n/fonts.css'
import { spoken, titled, type Search } from '../../../src/metal/i18n/page'
import { StoneClient } from '../../../src/metal/ui/StoneClient'
import { Letters } from '../Letters'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ slug: string }>; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { w, p } = await spoken(searchParams)
  const ex = await exhibitionForPage((await params).slug)
  if (!ex || !ex.visible) return { title: titled(w, p('expo.page')), robots: { index: false } }
  return { title: titled(w, ex.title), description: ex.subtitle || undefined, ...(ex.status !== 'published' ? { robots: { index: false, follow: false } } : {}) }
}
export default async function ExhibitionPage({ params, searchParams }: Props) {
  const ex = await exhibitionForPage((await params).slug)
  if (!ex) notFound()
  if (!ex.visible) {
    const { w, p, to } = await spoken(searchParams)
    return <main className="pg pg-notice st-tongue" lang={bcp47(w.lang)} dir={w.dir}><h1>{p('expo.closed')}</h1><p>{p('expo.closed.text')}</p><p className="pg-row"><a className="pg-go" href={to('/gallery')}>{w.t('door.enter')}</a></p></main>
  }
  return <><Letters /><StoneClient exhibition={ex.slug} id={ex.id} values={await doorValues()} /></>
}
