import type { ReactNode } from 'react'
import { bcp47 } from '../../src/metal/i18n/core'
import { forBazaar, type Spoken } from '../../src/metal/i18n/page'
import { Offers, OnPage } from '../../src/metal/market/parts'
import { bazaarAsks, offerFor } from '../../src/metal/sutradhar/pages'
import { Foot, Head } from '../Frame'
import '../../src/metal/market/market.css'

export async function Shell({ s, children }: { s: Spoken; children: ReactNode }) {
  return <div className="pg st-tongue" lang={bcp47(s.lang)} dir={s.w.dir}><Head s={s} /><main id="main" className="mk mk--light mk-page"><OnPage {...await forBazaar(s)}><Offers is={offerFor(s.rows)}>{children}</Offers></OnPage></main><Foot s={s} /></div>
}
/** Closed by the curators, or for want of its shelves; only the second is a thing to try again in a minute. */
export const Shut = ({ s: { g, to, rows } }: { s: Spoken }) => <><h1>{g('market.shut')}</h1><p className="mk-lead" style={{ marginTop: 18 }}>{bazaarAsks(rows) && `${g('market.shut.text')} `}<a href={to('/guide')}>{g('market.shut.read')}</a></p></>
export const Back = ({ s: { w, g, to }, children }: { s: Spoken; children?: ReactNode }) => <nav className="mk-row" aria-label={w.room('bazaar').name}><a className="mk-btn" href={to('/bazaar')}>{g('market.all')}</a>{children}</nav>
