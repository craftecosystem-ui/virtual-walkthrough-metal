'use client'
/** What one has in hand in the air: the view itself to turn, the places to go to, and the way down. */
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useT, type Key } from '../i18n'
import { usePage } from '../ui/Hud'
import { lift, setDown, turn } from './lift'
import { setting } from '../sutradhar/lines'
import { chosen } from '../sutradhar/shown'
import { ON_OFFER } from './perch'

export function Aloft() {
  const { aloft } = usePage(), { t } = useT(), stage = useRef<HTMLDivElement>(null), down = useRef<HTMLButtonElement>(null), fingers = useRef(new Map<number, { x: number; y: number }>())
  useEffect(() => { down.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const el = stage.current!, wheel = (ev: WheelEvent) => { ev.preventDefault(); turn(0, 0, Math.exp(Math.max(-120, Math.min(120, ev.deltaMode ? ev.deltaY * 30 : ev.deltaY)) * 0.0012)) }
    const keys = (ev: KeyboardEvent) => {
      if (ev.key === 'Tab' || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const k = ev.key.toLowerCase(); ev.stopPropagation(); if ((k === 'enter' || k === ' ') && (ev.target as Element).closest?.('button')) return
      const by = ({ arrowleft: [-8, 0], a: [-8, 0], arrowright: [8, 0], d: [8, 0], arrowup: [0, 5], w: [0, 5], arrowdown: [0, -5], s: [0, -5] } as Record<string, [number, number]>)[k]
      if (k === 'escape' || k === 'u') { if (!ev.repeat) setDown() } else if (by) turn(...by); else if (k === '+' || k === '=') turn(0, 0, 0.88); else if (k === '-') turn(0, 0, 1.14); else return
      ev.preventDefault()
    }
    el.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', keys, true); return () => { el.removeEventListener('wheel', wheel); removeEventListener('keydown', keys, true) }
  }, [])
  const drag = (ev: ReactPointerEvent) => {
    const all = fingers.current, f = all.get(ev.pointerId); if (!f) return
    const other = [...all].find(([k]) => k !== ev.pointerId)?.[1]
    if (other) turn(0, 0, Math.hypot(f.x - other.x, f.y - other.y) / Math.max(1, Math.hypot(ev.clientX - other.x, ev.clientY - other.y))); else turn((f.x - ev.clientX) * 0.16, (ev.clientY - f.y) * 0.12)
    f.x = ev.clientX; f.y = ev.clientY
  }
  const up = (ev: ReactPointerEvent) => { fingers.current.delete(ev.pointerId) }
  return (
    <div className="st-aloft" role="group" aria-label={t('aloft.title')}>
      <div ref={stage} className="st-aloft__stage" onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); fingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }) }} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} />
      <div className="st-aloft__bar ui-panel ui-interactive">{chosen(ON_OFFER, setting('walks', 'views'), (p) => p.id).map((p) => <button key={p.id} type="button" aria-pressed={aloft === p.id} onClick={() => lift(p.id)}>{t(`aloft.${p.id}` as Key)}</button>)}<button ref={down} type="button" className="st-aloft__down" aria-keyshortcuts="Escape U" onClick={setDown}>{t('aloft.down')}</button></div>
    </div>
  )
}
