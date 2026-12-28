import type { Metadata } from 'next'
import { spoken, titled, type Search } from '../../../src/metal/i18n/page'
import { BasketView } from '../../../src/metal/market/parts'
import { bazaarAsks } from '../../../src/metal/sutradhar/pages'
import { shelves } from '../data'
import { Back, Shell, Shut } from '../Shell'

type Props = { searchParams: Search }
export const dynamic = 'force-dynamic'
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { w, g } = await spoken(searchParams); return { title: titled(w, g('basket.title')), robots: { index: false } } }
export default async function BasketPage({ searchParams }: Props) {
  const s = await spoken(searchParams), list = bazaarAsks(s.rows) ? await shelves() : null
  return <Shell s={s}>{list ? <><Back s={s} /><BasketView listings={list} /></> : <Shut s={s} />}</Shell>
}
