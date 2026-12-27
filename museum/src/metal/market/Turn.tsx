'use client'
import { useEffect, useRef, useState } from 'react'
import { useWords } from './speak'
import { getPrefs } from '../ui/prefs'
import type { Stage } from './stage'
import type { PublicListing } from './types'

/** The still picture, and on request the piece itself on a turntable. three.js is fetched only then. */
export function Turn({ model, title, children }: { model: NonNullable<PublicListing['model']>; title: string; children: React.ReactNode }) {
  const { w, g } = useWords(), [state, setState] = useState<'still' | 'loading' | 'live' | 'failed'>('still'), [moving, setMoving] = useState(false), box = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), asked = useRef(0)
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
  // drawn only while it can be seen, and at the size it is shown
  useEffect(() => {
    const el = box.current; if (!el || state !== 'live') return
    const see = new IntersectionObserver(([e]) => stage.current?.run(e.isIntersecting)), fit = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) stage.current?.size(el.clientWidth, el.clientHeight) })
    see.observe(el); fit.observe(el)
    return () => { see.disconnect(); fit.disconnect() }
  }, [state])
  const halt = () => { stage.current?.spin(false); setMoving(false) }, turn = (r: number) => { halt(); stage.current?.turn(r) }, from = useRef<number | null>(null)
  return (
    <div className="mk-turn">
      <div ref={box} className="mk-niche" data-live={state === 'live' || undefined} role={state === 'live' ? 'group' : undefined} aria-label={state === 'live' ? g('market.turning', { title }) : undefined} tabIndex={state === 'live' ? 0 : undefined}
        onKeyDown={(e) => { if (state !== 'live' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); e.stopPropagation(); turn(e.key === 'ArrowLeft' ? -0.3 : 0.3) }}
        onPointerDown={(e) => { if (state !== 'live') return; from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); halt() }}
        onPointerMove={(e) => { if (from.current === null) return; stage.current?.turn((e.clientX - from.current) * 0.011); from.current = e.clientX }}
        onPointerUp={() => { from.current = null }} onPointerCancel={() => { from.current = null }}>{children}</div>
      <p className="mk-row" role="status">
        {state === 'still' && <button type="button" className="mk-btn" onClick={() => void open()}>{g('market.turn')}</button>}
        {state === 'loading' && <span className="mk-soft">{g('market.bringing')}</span>}
        {state === 'failed' && <span className="mk-soft">{g('market.flat')}</span>}
        {state === 'live' && <><button type="button" className="mk-btn" aria-label={w.t('lamp.turnLeft')} onClick={() => turn(-0.6)}>←</button><button type="button" className="mk-btn" onClick={() => { if (moving) halt(); else { stage.current?.spin(true); setMoving(true) } }}>{moving ? g('market.hold') : g('market.spin')}</button><button type="button" className="mk-btn" aria-label={w.t('lamp.turnRight')} onClick={() => turn(0.6)}>→</button></>}
      </p>
    </div>
  )
}
