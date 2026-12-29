'use client'
import './Compass.css'
import { useEffect, useRef, useState } from 'react'
import { useT, type Key } from '../i18n'
import { atGate, toGong } from './onGong'
import { endRide, stepOn, useRide } from './ride'
import { current } from './session'

/** A small needle that turns with the view and points to the gong. It is moved without React: it turns in every picture. */
export function Needle() {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => { let raf = 0, was = ''; const tick = () => { raf = requestAnimationFrame(tick); const v = current()?.visitor, g = v && toGong(v.pos, v.yaw); if (!g) return; const now = `rotate(${((g.turn * 180) / Math.PI).toFixed(1)}deg)`; if (now !== was && ref.current) (ref.current.lastElementChild as SVGElement).style.transform = was = now }; tick(); return () => cancelAnimationFrame(raf) }, [])
  return <svg ref={ref} className="cp" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.6" /><path className="cp-ticks" d="M0 -10.6V-8.6M0 10.6V8.6M-10.6 0H-8.6M10.6 0H8.6" /><g><path className="cp-to" d="M0 -8L3.1 1.2H-3.1Z" /><path className="cp-from" d="M0 7L3.1 1.2H-3.1Z" /><circle r="1.2" /></g></svg>
}
export function useMetres(): number | null {
  const [m, set] = useState<number | null>(null)
  useEffect(() => { const see = () => { const v = current()?.visitor; set(v ? toGong(v.pos, v.yaw)?.metres ?? null : null) }, k = setInterval(see, 160); see(); return () => clearInterval(k) }, [])
  return m
}
/** At the gate, in the gong's card: the hint, which one can press as well. */
export function StepOn() {
  const { t } = useT(), m = useMetres()
  return <button type="button" className="cp-step" aria-keyshortcuts="E Enter" onClick={stepOn}><Needle /><span>{t('gong.step')}</span>{m !== null && <small>{t('gong.metres', { n: m })}</small>}<kbd className="ui-kbd" aria-hidden="true">E</kbd></button>
}
/** What the ride by the map is doing, and the way out of it. */
export function RideLine() {
  const ride = useRide(), { t } = useT(); if (!ride || ride.step === 'ride') return null
  const says = ride.step === 'climb' ? t('gong.climb') : ride.step === 'wait' ? null : t('gong.walk')
  return <div className="cp-ride">{ride.to && <b>{t(`map.floor.${ride.to}` as Key)}</b>}{says && <span role="status">{says}</span>}{ride.step !== 'dark' && <button type="button" onClick={() => endRide()}>{t('photo.cancel')}</button>}</div>
}
/** Further off than its card reaches: where the gong is and how far, on every floor where it stops. */
export function Compass() {
  const { t } = useT(), m = useMetres(), ride = useRide(), [gate, near] = useState(false)
  useEffect(() => { const k = setInterval(() => { const p = current()?.visitor.pos; near(!!p && !!atGate(p)) }, 160); return () => clearInterval(k) }, [])
  if (gate || (m === null && !ride)) return null
  return (
    <aside className="cp-far ui-panel ui-interactive" data-ui data-rides={!!ride || undefined}>
      {m !== null && <button type="button" className="cp-step" aria-label={t('gong.far', { n: m })} title={t('gong.far', { n: m })} onClick={stepOn}><Needle /><span>{t('gong.title')}</span><small>{t('gong.metres', { n: m })}</small></button>}
      <div role="status"><RideLine /></div>
    </aside>
  )
}
