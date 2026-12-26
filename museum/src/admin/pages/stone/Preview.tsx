import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { PreviewMessage, StudioMessage } from '../../../metal/content/preview'
import type { StoneContent } from '../../../metal/content/types'
import { Button, Spinner } from '../../ui'

export interface PreviewHandle { show(id: string): void; film(from: number): void }

export const Preview = forwardRef<PreviewHandle, { content: StoneContent; path: string; onClose: () => void }>(function Preview({ content, path, onClose }, ref) {
  const frame = useRef<HTMLIFrameElement>(null), [state, setState] = useState<'loading' | 'ready' | 'slow'>('loading'), latest = useRef(content), queued = useRef<StudioMessage | null>(null), ready = useRef(false)
  const send = useCallback((m: StudioMessage) => frame.current?.contentWindow?.postMessage(m, window.location.origin), [])
  useEffect(() => { latest.current = content; if (!ready.current) return; const t = setTimeout(() => send({ stone: 'content', content }), 120); return () => clearTimeout(t) }, [content, send])
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return
      const m = e.data as PreviewMessage | null
      if (m?.stone !== 'ready') return
      send({ stone: 'content', content: latest.current })
      ready.current = true; setState('ready'); if (queued.current) { send(queued.current); queued.current = null }
    }
    window.addEventListener('message', on)
    const t = setTimeout(() => { if (!ready.current) setState('slow') }, 45_000)
    return () => { window.removeEventListener('message', on); clearTimeout(t) }
  }, [send])
  const ask = useCallback((m: StudioMessage) => { if (ready.current) send(m); else queued.current = m }, [send])
  useImperativeHandle(ref, () => ({ show: (id) => ask({ stone: 'show', id }), film: (from) => ask({ stone: 'film', from }) }), [ask])
  return (
    <aside className="stone-preview" aria-label="Live preview">
      <div className="stone-bar"><strong>Live preview</strong><span className="muted small" role="status">{state === 'ready' ? 'Shows unsaved edits' : state === 'slow' ? 'Still opening. Your edits are safe either way.' : 'Opening the museum…'}</span><span className="spacer" /><Button size="sm" variant="ghost" icon="close" onClick={onClose}>Close</Button></div>
      <div className="stone-frame">{state === 'ready' ? null : <Spinner label="Opening the museum" />}<iframe ref={frame} src={`${path}?preview&autostart&noarrival&quality=low`} title="The museum with your edits" /></div>
    </aside>
  )
})
