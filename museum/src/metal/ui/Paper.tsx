'use client'
/** A floor on paper, drawn as every plan of our museums: in the card at the bottom left, whole or only what is round the visitor, and over the whole screen. */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { en } from '../i18n/en'
import { setting } from '../sutradhar/lines'
import { shortOf, stationsShown } from '../sutradhar/shown'
import type { ZoneId } from '../world/plan'
import { floorKey, HALF, isOpen, useFloorName, type useFloorRide, useGongAt, useNames, useOthers, useShut, visit, type Hot, type Kind, type Shown, type Spot } from './mapParts'
import { pointOn } from './mapSpot'
import { beneath, fewNamesOn, HIGH, layOf, namesOn, near, on, PAPER, WIDE } from './paper2d'
import { floorAt, OPEN, RIM, type FloorId, type Place } from './plan2d'
import { LEAD, northOf } from './planNames'
import { current, visitStation } from './session'
import { useStamps } from './Todo'

/** The size of the names on each map, and how much of the sheet the round one shows, in units of the sheet. */
const LETTERS: Record<Kind, number> = { whole: 8.6, round: 4.6, full: 5.4 }, SPAN = 88
export const ASPECT = (WIDE / HIGH).toFixed(3)
const cone = (l: number) => `M0 0L${(-Math.sin(HALF) * l).toFixed(2)} ${(-Math.cos(HALF) * l).toFixed(2)}A${l} ${l} 0 0 1 ${(Math.sin(HALF) * l).toFixed(2)} ${(-Math.cos(HALF) * l).toFixed(2)}Z`

export function Paper({ kind, here, shown: looked, choose, by, works, hot, onHot, go }: { kind: Kind; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; by: ReturnType<typeof useFloorRide>; works: Shown[]; hot: Hot | null; onHot: (h: Hot | null) => void; go: (p: Place, spot?: Spot | null) => void }) {
  const full = kind === 'full', round = kind === 'round', shown = round ? here : looked, k = round ? 0.45 : full ? 0.7 : 1, span = SPAN * setting('map', 'span'), size = LETTERS[kind] * setting('map', 'letters')
  const zone = useStone((s) => s.zone), { t, station, lang } = useT(), nameOf = useNames(), say = useShut(), said = useFloorName(), others = useOthers(), gongAt = useGongAt(), done = useStamps(), north = northOf(t('map.north')), uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [row, setRow] = useState<ReturnType<typeof near> | null>(null) // while the pointer is on the floors they do not move away under it
  const base = useRef<SVGSVGElement>(null), me = useRef<SVGSVGElement>(null), lay = layOf(shown), sheet = PAPER[shown]
  useEffect(() => {
    let raf = 0, x = NaN, y = 0, yaw = 0
    const tick = () => {
      raf = requestAnimationFrame(tick); const v = current()?.visitor; if (!v || !me.current) return
      const [px, py] = on(lay, v.pos.x, v.pos.z); if (px === x && py === y && v.yaw === yaw) return
      x = px; y = py; yaw = v.yaw; const turn = `rotate(${((yaw * 180) / Math.PI).toFixed(1)}deg)`
      // the drawing itself never changes while one walks: only layers move, which costs the page nothing
      if (round) { me.current.style.transform = turn; if (base.current) base.current.style.transform = `translate(${((-(x - span / 2) / WIDE) * 100).toFixed(3)}%, ${((-(y - span / 2) / HIGH) * 100).toFixed(3)}%)` }
      else me.current.style.transform = `translate(${((x / WIDE) * 100).toFixed(3)}%, ${((y / HIGH) * 100).toFixed(3)}%) ${turn}`
    }
    tick(); return () => cancelAnimationFrame(raf)
  }, [round, span, lay])
  const names = useMemo(() => {
    const short = (id: ZoneId) => { const key = `map.short.${id}`; return shortOf(id, lang) || (key in en ? t(key as Key) : nameOf(id).replace(/^The /, '')) }
    return (full ? namesOn : fewNamesOn)(size, full ? nameOf : short, shown)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- nameOf changes with t
  }, [size, full, t, lang, shown])
  const rock = `url(#${uid}-rock)`
  return (
    <div className={round ? 'st-disc' : `st-planbox${full ? ' st-planbox--full' : ''}`} data-kind={kind} data-floor={shown} style={{ '--map-aspect': ASPECT } as CSSProperties}>
      <svg ref={base} className={round ? 'st-disc__plan' : full ? 'st-plan' : 'ui-map__svg'} viewBox={`0 0 ${WIDE} ${HIGH}`} style={round ? { width: `${(WIDE / span) * 100}%` } : undefined} role="group" aria-label={`${t(floorKey(shown))}. ${t('map.group')}`}>
        <defs>
          <radialGradient id={`${uid}-cone`} cx="0" cy="0" r={34 * k} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#8f3520" stopOpacity=".55" /><stop offset="1" stopColor="#8f3520" stopOpacity="0" /></radialGradient>
          <pattern id={`${uid}-rock`} width={5 * k} height={5 * k} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width={5 * k} height={5 * k} fill="#d9cbb6" /><path d={`M0 0H${5 * k}`} stroke="#a8917a" strokeWidth={0.7 * k} /></pattern>
        </defs>
        <rect x={-span} y={-span} width={WIDE + span * 2} height={HIGH + span * 2} fill={rock} />
        {beneath(shown).length > 0 && <g opacity={0.35}>{beneath(shown).map((d, i) => <path key={i} d={d} className="ui-map__floor" />)}</g>}
        {sheet.rooms.map(({ place: p, d }) => <path key={p.key} d={d} className={`ui-map__floor st-floor--${p.id === 'round' ? 'court' : p.id}`} data-shut={!p.open || undefined} style={p.open ? undefined : { fill: rock }} />)}
        <path d={sheet.doors} className="ui-map__floor st-sill" />
        {sheet.shaft && <path d={sheet.shaft} className={gongAt === shown ? 'ui-map__floor' : 'st-shaft'} />}
        <path d={sheet.lines + (gongAt === shown ? sheet.gong : '')} className="st-terrace" /><path d={sheet.posts} className="st-pillar" />
        {sheet.zones.map(({ place: p, d }) => { const name = nameOf(p.id), open = isOpen(p), is = open && zone === p.id && shown === here; return (
          <path key={p.key} data-room={p.id} className={`ui-map__zone${is ? ' is-current' : ''}`} data-hot={(hot?.zone === p.id && !hot.work) || undefined} data-shut={!open || undefined} d={d} role="button" tabIndex={full ? -1 : 0} aria-label={say(p, name)} aria-disabled={!open || undefined} aria-current={is ? 'location' : undefined}
            onClick={(e) => { const at = pointOn(base.current, e); go(p, at && { x: at.x / lay.k + lay.x, z: at.y / lay.k + lay.z, floor: shown }) }} onPointerEnter={() => onHot({ zone: p.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id })} onBlur={() => onHot(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(p) } }}><title>{say(p, name)}</title></path>) })}
        {works.map((w) => { if (w.floor !== shown) return null; const [x, y] = on(lay, w.x, w.z); return <circle key={w.key} cx={x} cy={y} r={(full ? 1.7 : 1.9) * (round ? 0.55 : 1) * (hot?.work === w.id ? 1.6 : 1)} className="st-dot" data-g={w.from} data-hot={hot?.work === w.id || undefined} {...(full ? { onClick: () => visit(w), onPointerEnter: () => onHot({ zone: w.zone, work: w.id }), onPointerLeave: () => onHot(null) } : {})}>{full && <title>{w.title}</title>}</circle> })}
        {stationsShown().filter((s) => floorAt(s.x, s.z, s.y) === shown).map((s) => { const r = (full ? 2.6 : 3.2) * (round ? 0.6 : 1), [x, y] = on(lay, s.x, s.z); return <path key={s.id} d={`M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}Z`} className="st-do" data-done={s.id in done || undefined} {...(full ? { onClick: () => visitStation(s.id) } : {})}>{full && <title>{station(s.id).name}</title>}</path> })}
        {names.map((n) => { const cls = `ui-map__label st-name${zone === n.id && shown === here ? ' is-current' : ''}`; return n.curve ? <g key={n.id}><path id={`${uid}-arc-${n.id}`} d={n.curve} fill="none" /><text dominantBaseline="middle" className={cls} style={{ fontSize: `${size}px` }}><textPath href={`#${uid}-arc-${n.id}`} startOffset="50%">{n.lines[0]}</textPath></text></g> : <text key={n.id} x={n.x} y={n.z - ((n.lines.length - 1) * LEAD * size) / 2} dominantBaseline="middle" className={cls} style={{ fontSize: `${size}px` }}>{n.lines.map((l, i) => <tspan key={i} x={n.x} dy={i ? LEAD * size : 0}>{l}</tspan>)}</text> })}
        {others.filter((o) => floorAt(o.x, o.z, o.y) === shown).map((o) => { const [x, y] = on(lay, o.x, o.z); return <circle key={o.id} cx={x} cy={y} r={2.6 * k} className="st-other" data-docent={o.docent || undefined}><title>{t(o.docent ? 'live.guide' : 'live.visitor')}</title></circle> })}
        {!round && <g transform="translate(13 16)" aria-hidden="true"><path d="M0 -9L4 3 0 .6 -4 3Z" fill="#6f665c" />{north > 0 && <text className="ui-map__north" y="12" style={{ fontSize: `${north}px` }}>{t('map.north')}</text>}</g>}
      </svg>
      <svg ref={me} className={round ? 'st-me st-me--round' : 'st-me'} data-away={shown !== here || undefined} viewBox={round ? `${-span / 2} ${-span / 2} ${span} ${span}` : `0 0 ${WIDE} ${HIGH}`} aria-hidden="true"><path d={cone(34 * k)} fill={`url(#${uid}-cone)`} /><circle className="ui-map__dot" r={3.6 * k} /></svg>
      {!round && !OPEN[shown] && <p className="st-notyet">{t('map.shut')}</p>}
      {!round && <span className="st-mapseg st-floors" role="group" aria-label={t('map.floors')} onPointerEnter={() => setRow(near(shown, here))} onPointerLeave={() => setRow(null)}>{(row ?? near(shown, here)).map(({ id, way }) => <button key={id} type="button" data-floor={id} data-here={id === here || undefined} data-way={way} aria-pressed={shown === id} aria-label={said(id)} title={id === here || !OPEN[id] ? undefined : t('map.ride', { floor: said(id) })} onClick={() => by.ride(id)} onPointerEnter={(e) => by.peek(id, e)} onPointerLeave={() => by.peek(null)} onKeyDown={(e) => { const next = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, to = next && RIM[RIM.findIndex((f) => f.id === shown) + next]; if (!to) return; e.preventDefault(); e.stopPropagation(); choose(to.id); const box = e.currentTarget.parentElement; requestAnimationFrame(() => box?.querySelector<HTMLElement>(`[data-floor="${to.id}"]`)?.focus()) }}>{way && <svg viewBox="0 0 8 8" aria-hidden="true"><path d={way === 'up' ? 'M1.2 5.4L4 2.6l2.8 2.8' : 'M1.2 2.6L4 5.4l2.8-2.8'} /></svg>}{t(floorKey(id))}</button>)}</span>}
    </div>
  )
}
