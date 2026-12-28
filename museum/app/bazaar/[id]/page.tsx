import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { alternates, spoken, titled, type Search } from '../../../src/metal/i18n/page'
import { BasketLink, ItemView } from '../../../src/metal/market/parts'
import { listingIn } from '../../../src/metal/market/words'
import { bazaarOpen } from '../../../src/metal/sutradhar/pages'
import { shelves } from '../data'
import { Back, Shell, Shut } from '../Shell'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }>; searchParams: Search }
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { w, g, rows } = await spoken(searchParams), { id } = await params, found = (bazaarOpen(rows) ? await shelves() : null)?.find((x) => x.id === id); if (!found) return { title: titled(w, w.room('bazaar').name) }
  const l = listingIn(g, found), picture = l.photos[0]?.src, description = l.description.replace(/\s+/g, ' ').slice(0, 200) || undefined
  return { title: titled(w, g('market.page', { title: l.title })), description, alternates: alternates(`/bazaar/${l.id}`, rows), openGraph: { title: l.title, description, ...(picture ? { images: [picture] } : {}) } }
}
export default async function ItemPage({ params, searchParams }: Props) {
  const s = await spoken(searchParams), { id } = await params, list = bazaarOpen(s.rows) ? await shelves() : null, l = list?.find((x) => x.id === id)
  if (list && !l) notFound()
  return <Shell s={s}>{l ? <><Back s={s}><BasketLink /></Back><ItemView l={l} /></> : <Shut s={s} />}</Shell>
}
