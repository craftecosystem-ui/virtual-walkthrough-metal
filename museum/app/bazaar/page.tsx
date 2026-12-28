import type { Metadata } from 'next'
import { alternates, spoken, titled, type Search } from '../../src/metal/i18n/page'
import { BasketLink, Browse } from '../../src/metal/market/parts'
import { PROMISE } from '../../src/metal/market/types'
import { bazaarAsks, bazaarOpen, offerFor } from '../../src/metal/sutradhar/pages'
import { shelves } from './data'
import { Shell, Shut } from './Shell'

type Props = { searchParams: Search }
export const dynamic = 'force-dynamic'
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { w, g, rows } = await spoken(searchParams); return { title: titled(w, w.room('bazaar').name), description: g('market.about'), alternates: alternates('/bazaar', rows) } }
export default async function BazaarPage({ searchParams }: Props) {
  const s = await spoken(searchParams), { w, g, rows } = s, list = bazaarOpen(rows) ? await shelves() : null, { promise } = offerFor(rows)
  return <Shell s={s}>{list ? <><header><div><h1>{w.room('bazaar').name}</h1><p className="mk-lead">{g('market.lead')}{bazaarAsks(rows) && ` ${promise === PROMISE ? g('market.promise') : promise}`}</p></div><BasketLink /></header><Browse listings={list} /></> : <Shut s={s} />}</Shell>
}
