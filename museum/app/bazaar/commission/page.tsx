import type { Metadata } from 'next'
import { alternates, spoken, titled, type Search } from '../../../src/metal/i18n/page'
import { Commission } from '../../../src/metal/market/Commission'
import { BasketLink } from '../../../src/metal/market/parts'
import { bazaarAsks } from '../../../src/metal/sutradhar/pages'
import { Back, Shell, Shut } from '../Shell'

type Props = { searchParams: Search }
export const dynamic = 'force-dynamic'
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { w, g, rows } = await spoken(searchParams); return { title: titled(w, g('market.make')), description: g('wish.about'), alternates: alternates('/bazaar/commission', rows) } }
export default async function CommissionPage({ searchParams }: Props) { const s = await spoken(searchParams); return <Shell s={s}>{bazaarAsks(s.rows) ? <><Back s={s}><BasketLink /></Back><Commission /></> : <Shut s={s} />}</Shell> }
