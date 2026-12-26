import type { ReactNode } from 'react'
import { pageValues } from '../../src/server/sutradhar'
import { Offers } from '../../src/metal/market/parts'
import { bazaarAsks, offerFor } from '../../src/metal/sutradhar/pages'
import type { Row } from '../../src/metal/sutradhar/reach'
import { Foot, Head } from '../Frame'
import '../../src/metal/market/market.css'

export async function Shell({ children }: { children: ReactNode }) { const rows = await pageValues(); return <div className="pg"><Head /><main id="main" className="mk mk--light mk-page"><Offers is={offerFor(rows)}>{children}</Offers></main><Foot /></div> }
/** Closed by the curators, or for want of its shelves; only the second is a thing to try again in a minute. */
export const Shut = ({ rows }: { rows: readonly Row[] }) => <><h1>The bazaar is closed for a moment</h1><p className="mk-lead" style={{ marginTop: 18 }}>{bazaarAsks(rows) && 'Its shelves could not be read. Please try again in a minute. '}<a href="/guide">Read about the works meanwhile</a>.</p></>
