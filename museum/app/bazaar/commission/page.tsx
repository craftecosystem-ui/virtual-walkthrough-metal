import type { Metadata } from 'next'
import { Commission } from '../../../src/metal/market/Commission'
import { BasketLink } from '../../../src/metal/market/parts'
import { pageValues } from '../../../src/server/sutradhar'
import { bazaarAsks } from '../../../src/metal/sutradhar/pages'
import { Shell, Shut } from '../Shell'

export const metadata: Metadata = { title: 'Have something made', description: 'Choose a kind of piece, a metal, a size next to a person, a finish and words to engrave, and ask the workshop.', alternates: { canonical: '/bazaar/commission' } }
export const dynamic = 'force-dynamic'
export default async function CommissionPage() { const rows = await pageValues(); return <Shell>{bazaarAsks(rows) ? <><nav className="mk-row" aria-label="Bazaar"><a className="mk-btn" href="/bazaar">All pieces</a><BasketLink /></nav><Commission /></> : <Shut rows={rows} />}</Shell> }
