import type { Metadata } from 'next'
import { BasketView } from '../../../src/metal/market/parts'
import { pageValues } from '../../../src/server/sutradhar'
import { bazaarAsks } from '../../../src/metal/sutradhar/pages'
import { shelves } from '../data'
import { Shell, Shut } from '../Shell'

export const metadata: Metadata = { title: 'Your basket', robots: { index: false } }
export const dynamic = 'force-dynamic'
export default async function BasketPage() {
  const rows = await pageValues(), list = bazaarAsks(rows) ? await shelves() : null
  return <Shell>{list ? <><nav className="mk-row" aria-label="Bazaar"><a className="mk-btn" href="/bazaar">All pieces</a></nav><BasketView listings={list} /></> : <Shut rows={rows} />}</Shell>
}
