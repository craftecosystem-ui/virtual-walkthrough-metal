'use client'
import { useEffect } from 'react'

export default function GalleryError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { void import('../../src/museum/utils/errorReporter').then((m) => m.reportError(error, { extra: { stage: 'route' } })).catch(() => {}) }, [error])
  return (
    <main className="pg pg-notice" role="alert"><h1>The museum stopped</h1><p>An unexpected error closed it. Opening it again usually works. The works can also be read as a page.</p>
      <p className="pg-row"><button type="button" className="pg-go" onClick={reset}>Open it again</button><a className="pg-link" href="/guide">Read the museum as a page</a></p></main>
  )
}
