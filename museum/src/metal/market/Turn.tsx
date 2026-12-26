'use client'
import { useEffect, useRef, useState } from 'react'
import { getPrefs } from '../ui/prefs'
import type { Stage } from './stage'
import type { PublicListing } from './types'

export function Turn({ model, title, children }: { model: NonNullable<PublicListing['model']>; title: string; children: React.ReactNode }) {
  const [state, setState] = useState<'still' | 'loading' | 'live' | 'failed'>('still'), [moving, setMoving] = useState(false), box = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), asked = useRef(0)
  useEffect(() => () => { asked.current++; stage.current?.dispose(); stage.current = null }, [])
  async function open() {
    const el = box.current, mine = ++asked.current; if (!el) return
    setState('loading')
    try {
      const s = await (await import('./stage')).openStage(model, { alive: () => mine === asked.current, onLost: () => { stage.current?.dispose(); stage.current = null; setState('failed') } })
      if (!s) return
      if (mine !== asked.current) { s.dispose(); return }
      stage.current = s; el.append(s.canvas); s.run(true); s.size(el.clientWidth, el.clientHeight)
      const spin = !getPrefs().still; s.spin(spin); setMoving(spin); setState('live')
    } catch { if (mine === asked.current) setState('failed') }
  }
  useEffect(() => {
    const el = box.current; if (!el || state !== 'live') return
    const see = new IntersectionObserver(([e]) => stage.current?.run(e.isIntersecting)), fit = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) stage.current?.size(el.clientWidth, el.clientHeight) })
    see.observe(el); fit.observe(el)
    return () => { see.disconnect(); fit.disconnect() }
  }, [state])
  const halt = () => { stage.current?.spin(false); setMoving(false) }, turn = (r: number) => { halt(); stage.current?.turn(r) }, from = useRef<number | null>(null)
  return (
    <div className="mk-turn">
      <div ref={box} className="mk-niche" data-live={state === 'live' || undefined} role={state === 'live' ? 'group' : undefined} aria-label={state === 'live' ? `${title}, turning. Left and right arrow keys turn it.` : undefined} tabIndex={state === 'live' ? 0 : undefined}
        onKeyDown={(e) => { if (state !== 'live' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); e.stopPropagation(); turn(e.key === 'ArrowLeft' ? -0.3 : 0.3) }}
        onPointerDown={(e) => { if (state !== 'live') return; from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); halt() }}
        onPointerMove={(e) => { if (from.current === null) return; stage.current?.turn((e.clientX - from.current) * 0.011); from.current = e.clientX }}
        onPointerUp={() => { from.current = null }} onPointerCancel={() => { from.current = null }}>{children}</div>
      <p className="mk-row" role="status">
        {state === 'still' && <button type="button" className="mk-btn" onClick={() => void open()}>Turn it in 3D</button>}
        {state === 'loading' && <span className="mk-soft">Bringing the piece…</span>}
        {state === 'failed' && <span className="mk-soft">The 3D view could not open here. The picture shows the same piece.</span>}
        {state === 'live' && <><button type="button" className="mk-btn" aria-label="Turn left" onClick={() => turn(-0.6)}>←</button><button type="button" className="mk-btn" onClick={() => { if (moving) halt(); else { stage.current?.spin(true); setMoving(true) } }}>{moving ? 'Hold still' : 'Keep turning'}</button><button type="button" className="mk-btn" aria-label="Turn right" onClick={() => turn(0.6)}>→</button></>}
      </p>
    </div>
  )
}
