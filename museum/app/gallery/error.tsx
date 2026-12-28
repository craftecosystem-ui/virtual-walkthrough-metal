'use client'
import { useEffect } from 'react'
import { bcp47 } from '../../src/metal/i18n/core'
import { useOwn } from '../Own'

export default function GalleryError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { w, p, to } = useOwn()
  useEffect(() => { void import('../../src/museum/utils/errorReporter').then((m) => m.reportError(error, { extra: { stage: 'route' } })).catch(() => {}) }, [error])
  return (
    <main className="pg pg-notice st-tongue" lang={bcp47(w.lang)} dir={w.dir} role="alert"><h1>{p('stopped.title')}</h1><p>{p('stopped.text')}</p>
      <p className="pg-row"><button type="button" className="pg-go" onClick={reset}>{w.t('trouble.again')}</button><a className="pg-link" href={to('/guide')}>{w.t('trouble.read')}</a></p></main>
  )
}
