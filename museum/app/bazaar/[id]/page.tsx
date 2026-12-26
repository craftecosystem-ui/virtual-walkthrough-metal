import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BasketLink, ItemView } from '../../../src/metal/market/parts'
import { pageValues } from '../../../src/server/sutradhar'
import { bazaarOpen } from '../../../src/metal/sutradhar/pages'
import { shelves } from '../data'
import { Shell, Shut } from '../Shell'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params, l = (bazaarOpen(await pageValues()) ? await shelves() : null)?.find((x) => x.id === id); if (!l) return { title: 'The Bazaar' }
  const picture = l.photos[0]?.src, description = l.description.replace(/\s+/g, ' ').slice(0, 200) || undefined
  return { title: `${l.title}, in the Bazaar`, description, alternates: { canonical: `/bazaar/${l.id}` }, openGraph: { title: l.title, description, ...(picture ? { images: [picture] } : {}) } }
}
export default async function ItemPage({ params }: Props) {
  const { id } = await params, rows = await pageValues(), list = bazaarOpen(rows) ? await shelves() : null, l = list?.find((x) => x.id === id)
  if (list && !l) notFound()
  return <Shell>{l ? <><nav className="mk-row" aria-label="Bazaar"><a className="mk-btn" href="/bazaar">All pieces</a><BasketLink /></nav><ItemView l={l} /></> : <Shut rows={rows} />}</Shell>
}
