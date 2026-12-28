'use client'
import Link from 'next/link'
import { bcp47 } from '../src/metal/i18n/core'
import { Foot, Head } from './Frame'
import { useOwn } from './Own'

export function Missing() {
  const s = useOwn(), { w, p, to } = s
  return (
    <div className="pg st-tongue" lang={bcp47(w.lang)} dir={w.dir}>
      <Head s={s} />
      <main id="main" className="pg-notice"><h1>{p('missing.title')}</h1><p className="pg-lead">{p('missing.text')}</p><p className="pg-row"><Link className="pg-go" href={to('/gallery')}>{w.t('door.enter')}</Link><Link className="pg-btn" href={to('/')}>{p('missing.home')}</Link></p></main>
      <Foot s={s} />
    </div>
  )
}
