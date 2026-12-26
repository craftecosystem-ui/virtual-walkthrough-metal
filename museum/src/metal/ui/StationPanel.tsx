'use client'
import { Component, lazy, Suspense, useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { useT } from '../i18n'
import { MACHINE_BY_ID, type Machine } from '../world/machines'
import { STATION_BY_ID, type Station } from '../world/plan'
import { IconClose } from './icons'
import { aside } from './Inspect'
import { besideMachine, closeStation, current, stationAway, stopTurning, turnTo, visitMachine } from './session'
import { OursText } from './WorkLabel'

export interface PanelProps { station: Station; onClose: () => void }
function Missing() { const { t } = useT(); return <div className="st-station__none" role="status"><h3>{t('station.missing')}</h3><p>{t('station.missing.text')}</p></div> }
const get = (f: () => Promise<{ default: ComponentType<PanelProps> }>) => lazy(() => f().catch((e: unknown) => { console.warn('[stone] panel', e); return { default: Missing as ComponentType<PanelProps> } }))
const PANELS: Record<Station['kind'], ComponentType<PanelProps>> = {
  making: Missing,
  game: get(() => import(/* turbopackOptional: true */ '../games/Panel')),
  market: get(() => import(/* turbopackOptional: true */ '../market/Panel')),
}
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(e: unknown) { console.error('[stone] panel', e); void import('../../museum/utils/errorReporter').then((m) => m.reportError(e, { extra: { stage: 'panel' } })).catch(() => {}) }
  render() { return this.state.broken ? <Missing /> : this.props.children }
}

export function StationPanel({ id }: { id: string }) {
  const s = STATION_BY_ID[id], m = MACHINE_BY_ID[id]; if (m) return <Ours key={id} m={m} />
  return s ? s.kind === 'making' ? <Beside key={id} s={s} /> : s.kind === 'market' ? <Resting key={id}><Inside s={s} /></Resting> : <Over key={id} s={s} /> : null
}
function Inside({ s }: { s: Station }) {
  const { t } = useT(), Panel = PANELS[s.kind]
  return <Guard><Suspense fallback={<p className="st-station__wait" role="status">{t('station.loading')}</p>}><Panel station={s} onClose={closeStation} /></Suspense></Guard>
}
function Head({ s, focus }: { s: Station; focus?: boolean }) {
  const { t, station, room } = useT(), at = useRef<HTMLHeadingElement>(null), w = station(s.id)
  useEffect(() => { if (focus) at.current?.focus({ preventScroll: true }) }, [focus])
  return <header className="ui-info__head st-station__head"><div className="ui-kicker">{room(s.zone).name}</div><h2 id="st-station-h" className="ui-info__title" ref={at} tabIndex={-1}>{w.name}</h2><p>{w.line}</p><button type="button" className="ui-icon-btn ui-info__close" aria-label={t('sheet.close')} onClick={closeStation}><IconClose /></button></header>
}
/** The panel stands beside what is told of, keeps it in the free part of the picture, and closes when the visitor walks away. */
function useBeside(s: Station | Machine) {
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const c = current()?.camera, el = panel.current; if (!c || !el) return
    const fit = () => { aside(c, el) }
    const ro = new ResizeObserver(fit); ro.observe(el); addEventListener('resize', fit); fit(); turnTo(s.x, s.z)
    const t = setInterval(() => { if (stationAway(s) > 5) closeStation() }, 300)
    return () => { clearInterval(t); stopTurning(); ro.disconnect(); removeEventListener('resize', fit); c.clearViewOffset() }
  }, [s])
  return panel
}
function Beside({ s }: { s: Station }) {
  const panel = useBeside(s)
  return <aside ref={panel} data-station className="ui-info is-open st-beside" aria-labelledby="st-station-h"><div className="ui-info__sheet ui-panel"><div className="ui-info__grip" aria-hidden="true" /><Head s={s} focus /><div className="ui-info__body st-station__in"><Inside s={s} /></div></div></aside>
}
/** The card of a machine of ours: as that of a work, but it says first whose it is, and names no holder and no licence. */
function Ours({ m }: { m: Machine }) {
  const panel = useBeside(m), { t, work, reads } = useT(), at = useRef<HTMLHeadingElement>(null), near = besideMachine(m.id)
  useEffect(() => { at.current?.focus({ preventScroll: true }) }, [])
  return (
    <aside ref={panel} data-station className="ui-info is-open st-beside st-piece" aria-labelledby="st-station-h"><div className="ui-info__sheet ui-panel"><div className="ui-info__grip" aria-hidden="true" />
      <header className="ui-info__head"><div className="ui-kicker">{t('ours.head')}</div><h2 id="st-station-h" className="ui-info__title" lang={reads(m.title)} ref={at} tabIndex={-1}>{work(m).title}</h2><button type="button" className="ui-icon-btn ui-info__close" aria-label={t('sheet.close')} onClick={closeStation}><IconClose /></button></header>
      <div className="ui-info__body st-piece__body"><OursText m={m} /></div>
      {near && <nav className="ui-info__foot st-next" aria-label={t('ours.inroom')}>{near.map((q, i) => <button key={i} type="button" className="st-btn" onClick={() => visitMachine(q.id)}><small>{t(i ? 'work.next' : 'work.previous')}</small><span lang={reads(q.title)}>{work(q).title}</span></button>)}</nav>}
    </div></aside>
  )
}
function Resting({ children }: { children: ReactNode }) { useEffect(() => { const e = current(); e?.hold(true); return () => e?.hold(false) }, []); return <>{children}</> }
function Over({ s }: { s: Station }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current, e = current(); if (d && !d.open) d.showModal(); e?.hold(true); return () => { e?.hold(false); d?.close() } }, [])
  return <dialog ref={ref} data-ui data-station className="st-station st-station--over" aria-labelledby="st-station-h" onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); closeStation() } }}><Head s={s} focus /><div className="st-station__in"><Inside s={s} /></div></dialog>
}
