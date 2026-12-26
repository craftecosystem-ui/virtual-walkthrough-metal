import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { exhibitionForPage } from '@/server/pages'
import { doorValues } from '@/server/sutradhar'
import { StoneClient } from '../../../src/metal/ui/StoneClient'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ex = await exhibitionForPage((await params).slug)
  if (!ex || !ex.visible) return { title: 'Exhibition', robots: { index: false } }
  return { title: ex.title, description: ex.subtitle || undefined, ...(ex.status !== 'published' ? { robots: { index: false, follow: false } } : {}) }
}
export default async function ExhibitionPage({ params }: Props) {
  const ex = await exhibitionForPage((await params).slug)
  if (!ex) notFound()
  if (!ex.visible) return (
    <main className="pg pg-notice"><h1>This exhibition is not open</h1><p>Its curators are still working on it. The museum’s main exhibition is open now.</p><p className="pg-row"><a className="pg-go" href="/gallery">Enter the mountain</a></p></main>
  )
  return <StoneClient exhibition={ex.slug} id={ex.id} values={await doorValues()} />
}
