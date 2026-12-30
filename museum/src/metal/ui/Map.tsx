'use client'
import './Map.css'
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { get, useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { setting } from '../sutradhar/lines'
import { roomsShown, shortOf, stationsShown } from '../sutradhar/shown'
import { THE_GONG, type ZoneId } from '../world/plan'
import { useMapSize } from './column'
import { SheetFrame } from './Frame'
import { IconMap, IconMinus } from './icons'
import { CONE, FAN, floorKey, isOpen, useCount, useFloorName, useFloorRide, useFloors, useGo, useGongAt, useNames, useOthers, useShut, useWorks, visit, type Hot, type Kind, type Shown, type Spot } from './mapParts'
import { pointOn } from './mapSpot'
import { CardSwitch, ViewChoice } from './MapSwitch'
import { ASPECT, Paper } from './Paper'
import { BELLS, FLOOR, floorAt, frameOf, GROUND, LISTED, OPEN, PLACES, RIM, SECTION, type FloorId, type Frame, type Place } from './plan2d'
import { fitRim, LEAD, northOf, onBell } from './planNames'
import { planShown, setPrefs, usePrefs } from './prefs'
import { current, setPage, visitStation } from './session'
import { useStamps } from './Todo'

const TURN = 360 / RIM.length, INDEX = Object.fromEntries(RIM.map((f, i) => [f.id, i])) as Record<FloorId, number>
const rad = (a: number) => (a * Math.PI) / 180, at = (r: number, a: number) => `${(r * Math.sin(rad(a))).toFixed(2)} ${(-r * Math.cos(rad(a))).toFixed(2)}`
const sector = (r0: number, r1: number, a: number, half: number) => `M${at(r1, a - half)}A${r1} ${r1} 0 0 1 ${at(r1, a + half)}L${at(r0, a + half)}A${r0} ${r0} 0 0 0 ${at(r0, a - half)}Z`
const LETTER = 6.6, low = (a: number) => a > 95 && a < 265
const baseline = (a: number) => { const r = 91.25 + (low(a) ? 0.34 : -0.34) * LETTER, h = 15.8; return low(a) ? `M${at(r, a + h)}A${r} ${r} 0 0 0 ${at(r, a - h)}` : `M${at(r, a - h)}A${r} ${r} 0 0 1 ${at(r, a + h)}` }

let fetched = false
const fetchPlates = () => { if (fetched) return; fetched = true; for (const f of RIM) new Image().src = `/map/${f.id}.svg` }

const arrows: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
const roving = (choose: (f: FloorId) => void, ride: (f: FloorId) => void) => (e: KeyboardEvent, id: FloorId) => {
  const by = arrows[e.key], next = by ? RIM[(INDEX[id] + by + RIM.length) % RIM.length].id : e.key === 'Home' ? RIM[0].id : e.key === 'End' ? RIM[RIM.length - 1].id : null
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) ride(id); return }
  if (!next) return
  e.preventDefault(); e.stopPropagation(); choose(next); e.currentTarget.closest('[role="radiogroup"]')?.querySelector<SVGElement | HTMLElement>(`[data-floor="${next}"]`)?.focus()
}

type Floors = ReturnType<typeof useFloorRide>
function Rim({ uid, here, shown, choose, by, quiet }: { uid: string; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; by: Floors; quiet?: boolean }) {
  const { t } = useT(), said = useFloorName(), keys = roving(choose, by.ride), [turn, setTurn] = useState({ to: here, deg: INDEX[here] * TURN })
  if (turn.to !== here) setTurn({ to: here, deg: turn.deg + ((((INDEX[here] * TURN - turn.deg) % 360) + 540) % 360) - 180 })
  return (
    <svg className="mm-rim" viewBox="-101 -139 202 240" {...(quiet ? { 'aria-hidden': true } : { role: 'radiogroup', 'aria-label': t('map.floors') })}>
      <defs>{RIM.map((f, i) => <path key={f.id} id={`${uid}-${f.id}`} d={baseline(i * TURN)} />)}</defs>
      {RIM.map((f, i) => (
        <g key={f.id} className="mm-field" data-floor={f.id} data-shown={shown === f.id || undefined} data-here={here === f.id || undefined} data-shut={!OPEN[f.id] || undefined}
          {...(quiet ? {} : { role: 'radio', tabIndex: shown === f.id ? 0 : -1, 'aria-checked': shown === f.id, 'aria-label': said(f.id), onKeyDown: (e: KeyboardEvent) => keys(e, f.id) })} onClick={() => by.ride(f.id)} onPointerEnter={(e) => by.peek(f.id, e)} onPointerLeave={() => by.peek(null)}>
          <path d={sector(86.4, 96.1, i * TURN, 16.6)} /><title>{here === f.id || !OPEN[f.id] ? said(f.id) : t('map.ride', { floor: said(f.id) })}</title>
          <text aria-hidden="true" style={{ fontSize: LETTER, '--fit': fitRim(t(floorKey(f.id))) } as CSSProperties}><textPath href={`#${uid}-${f.id}`} startOffset="50%">{t(floorKey(f.id))}</textPath></text>
        </g>
      ))}
      <path className="mm-index" d="M-3.4 -80.4L0 -86.8L3.4 -80.4Q0 -81.9 -3.4 -80.4Z" style={{ transform: `rotate(${turn.deg}deg)` }} aria-hidden="true" />
    </svg>
  )
}

const LETTERS: Record<Kind, number> = { whole: 5.5, round: 2.6, full: 4.55 }, DOTS: Record<Kind, number> = { whole: 0.0145, round: 0.026, full: 0.0125 }
function Astrolabe({ kind, here, shown, choose, by, works, hot, onHot, go }: { kind: Kind; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; by: Floors; works: Shown[]; hot: Hot | null; onHot: (h: Hot | null) => void; go: (p: Place, spot?: Spot | null) => void }) {
  const zone = useStone((s) => s.zone), { t, station, lang } = useT(), nameOf = useNames(), say = useShut(), others = useOthers(), gongAt = useGongAt(), done = useStamps(), north = northOf(t('map.north')), uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const slab = useRef<HTMLDivElement>(null), me = useRef<HTMLDivElement>(null), full = kind === 'full', close = kind === 'round' && shown === here, floor = FLOOR[shown], base = close ? floor.near : floor.reach, { sheet } = floor, wide = full ? 1 : setting('map', 'span'), dot = base * DOTS[close ? 'round' : full ? 'full' : 'whole']
  useEffect(() => { const k = setTimeout(fetchPlates, 1200); return () => clearTimeout(k) }, [])
  useEffect(() => {
    let raf = 0, now: Frame | null = null, goal: Frame | null = null, drawn = '', stood = '', last = performance.now()
    const tick = () => {
      raf = requestAnimationFrame(tick); const v = current()?.visitor, p = v?.pos ?? null, s = slab.current, m = me.current, time = performance.now(), k = Math.min(1, (time - last) / 170); last = time; if (!s || !m) return
      goal = frameOf(shown, close, shown === here ? p : null, goal)
      if (!now || close || get().still) now = goal; else if (now !== goal) { const n = now, g = goal, mix = (a: number, b: number) => a + (b - a) * k; now = { x: mix(n.x, g.x), z: mix(n.z, g.z), r: mix(n.r, g.r) }; if (Math.abs(now.r - g.r) + Math.abs(now.x - g.x) + Math.abs(now.z - g.z) < 0.05) now = g }
      const { x, z } = now, r = now.r * wide, move = `translate(${((((sheet.x - x + r) * base) / (r * sheet.w)) * 100).toFixed(3)}%, ${((((sheet.z - z + r) * base) / (r * sheet.h)) * 100).toFixed(3)}%) scale(${(base / r).toFixed(4)})`
      if (move !== drawn) { s.style.transform = drawn = move; s.toggleAttribute('data-far', now.r > floor.reach * 1.25) }
      if (!v || !p) return
      const stand = `translate(${(((p.x - x + r) / (2 * r)) * 100).toFixed(3)}%, ${(((p.z - z + r) / (2 * r)) * 100).toFixed(3)}%) rotate(${((v.yaw * 180) / Math.PI).toFixed(1)}deg)`
      if (stand !== stood) m.style.transform = stood = stand
    }
    tick(); return () => cancelAnimationFrame(raf)
  }, [shown, here, close, base, sheet, floor, wide])
  const letters = LETTERS[close ? 'round' : full ? 'full' : 'whole'] * setting('map', 'letters')
  return (
    <div className="mm" data-kind={kind} data-floor={shown} data-shut={!OPEN[shown] || undefined}>
      <div className="mm-face">
        <div ref={slab} className="mm-slab" style={{ width: `${(sheet.w / (2 * base)) * 100}%`, aspectRatio: `${sheet.w} / ${sheet.h}` }}>
          <div key={shown} className="mm-plate">
            <img src={`/map/${shown}.svg`} alt="" draggable={false} />
            <svg viewBox={`${sheet.x} ${sheet.z} ${sheet.w} ${sheet.h}`} role="group" aria-label={`${t(floorKey(shown))}. ${t('map.group')}`}>
              <defs><pattern id={`${uid}-shut`} width={base * 0.036} height={base * 0.036} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="100%" height="100%" fill="#1d1512" fillOpacity=".5" /><path d={`M0 0V${base}`} stroke="#d9ae58" strokeOpacity=".5" strokeWidth={base * 0.014} /></pattern>
                <radialGradient id={`${uid}-gong`} cx="38%" cy="34%" r="80%"><stop offset="0" stopColor="#fff3c4" /><stop offset=".45" stopColor="#e9bf5e" /><stop offset="1" stopColor="#9a6c22" /></radialGradient></defs>
              {gongAt === shown && shown !== 'crown' && <g className="mm-gong"><circle r="10.1" fill={`url(#${uid}-gong)`} /><circle r="9.3" /><circle r="7.4" /><circle r="4.4" fill={`url(#${uid}-gong)`} /><circle r="1.5" className="mm-post" /></g>}
              {PLACES[shown].map((p) => { const name = nameOf(p.id), open = isOpen(p), on = open && zone === p.id && shown === here; return (
                <path key={p.key} className={`ui-map__zone mm-place${on ? ' is-current' : ''}`} data-room={p.id} data-hot={(hot?.zone === p.id && !hot.work) || undefined} data-shut={!open || undefined} d={p.d} style={open ? undefined : { fill: `url(#${uid}-shut)` }}
                  role="button" tabIndex={full ? -1 : 0} aria-disabled={!open || undefined} aria-label={say(p, name)} aria-current={on ? 'location' : undefined}
                  onClick={(e) => { const at = pointOn(e.currentTarget.ownerSVGElement, e); go(p, at && { x: at.x, z: at.y, floor: shown }) }} onPointerEnter={() => onHot({ zone: p.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id })} onBlur={() => onHot(null)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(p) } }} />) })}
              {works.map((w) => w.floor === shown && <circle key={w.key} className="st-dot" data-g={w.ours ? 'workshop' : undefined} data-hot={hot?.work === w.id || undefined} cx={w.x} cy={w.z} r={dot * (hot?.work === w.id ? 1.7 : 1)} {...(full ? { onClick: () => visit(w), onPointerEnter: () => onHot({ zone: w.zone, work: w.id }), onPointerLeave: () => onHot(null) } : {})} />)}
              {stationsShown().filter((s) => floorAt(s.x, s.z, s.y) === shown).map((s) => { const r = dot * 1.7; return <path key={s.id} className="st-do" data-done={s.id in done || undefined} d={`M${s.x} ${s.z - r}l${r} ${r}-${r} ${r}-${r}-${r}Z`} {...(full ? { onClick: () => visitStation(s.id) } : {})}><title>{station(s.id).name}</title></path> })}
              {shown === GROUND && BELLS.map((b) => { const { lines, size } = onBell((full ? '' : shortOf(b.id, lang)) || t(`map.short.${b.id}` as Key), b.x, letters); return <text key={b.id} className={`ui-map__label st-name mm-name${zone === b.id ? ' is-current' : ''}`} x={b.x} y={b.z} style={{ fontSize: size }} aria-hidden="true">{lines.length === 1 ? lines[0] : lines.map((l, i) => <tspan key={i} x={b.x} dy={`${i ? LEAD : (1 - lines.length) * LEAD / 2}em`}>{l}</tspan>)}</text> })}
              {others.map((o) => floorAt(o.x, o.z, o.y) === shown && <circle key={o.id} className="st-other" data-docent={o.docent || undefined} cx={o.x} cy={o.z} r={dot * 1.6}><title>{t(o.docent ? 'live.guide' : 'live.visitor')}</title></circle>)}
            </svg>
          </div>
        </div>
        <div ref={me} className="st-me mm-me" data-away={shown !== here || undefined} aria-hidden="true"><svg viewBox={`${-CONE} ${-CONE} ${2 * CONE} ${2 * CONE}`}><defs><radialGradient id={`${uid}-fan`} cx="0" cy="0" r={CONE} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#8f3520" stopOpacity=".55" /><stop offset="1" stopColor="#8f3520" stopOpacity="0" /></radialGradient><radialGradient id={`${uid}-under`} cx="0" cy="0" r={CONE} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fdf9f1" stopOpacity=".7" /><stop offset=".6" stopColor="#fdf9f1" stopOpacity=".4" /><stop offset="1" stopColor="#fdf9f1" stopOpacity="0" /></radialGradient></defs><path d={FAN} fill={`url(#${uid}-under)`} /><path d={FAN} fill={`url(#${uid}-fan)`} /><circle className="ui-map__dot" r={3.6} /></svg></div>
        {!OPEN[shown] && <p className="mm-shut">{t('map.shut')}</p>}
      </div>
      <img className="mm-case" src="/map/case.svg" alt="" draggable={false} />
      <Rim uid={uid} here={here} shown={shown} choose={choose} by={by} quiet={full} />
      <svg className="mm-north" viewBox="-13 -10 26 24" aria-hidden="true"><path d="M0 -9L4 3 0 .6 -4 3Z" fill="#6f665c" />{north > 0 && <text className="ui-map__north" y="12" style={{ fontSize: `${north}px` }}>{t('map.north')}</text>}</svg>
    </div>
  )
}

export const narrow = () => innerWidth <= 720
export { planShown }
const SHAPE = { dial: (202 / 240).toFixed(3), plan: ASPECT }
function Corner({ small }: { small: boolean }) {
  const { map, hand } = usePrefs(), near = map === 'near', { t, lang } = useT(), { here, shown, choose } = useFloors(), works = useWorks(), nameOf = useNames(), zone = useStone((s) => s.zone), go = useGo(() => { if (small) setPrefs({ plan: false }) }), [hot, setHot] = useState<Hot | null>(null), by = useFloorRide(here, choose, () => { if (small) setPrefs({ plan: false }) })
  const short = (id: ZoneId) => shortOf(id, lang) || nameOf(id), room = hot?.zone ? short(hot.zone) : shown === here ? short(zone) : null, shut = hot?.zone ? !PLACES[shown].some((p) => p.id === hot.zone && isOpen(p)) : shown !== here && !OPEN[shown]
  return (
    <div className="ui-map__card ui-panel ui-interactive" data-style={hand} data-view={map} onPointerLeave={by.leave} style={{ '--map-aspect': SHAPE[hand] } as CSSProperties}>
      <div className="ui-map__head">
        <span className="ui-kicker">{t('map.button')}</span>
        <CardSwitch />
        <button type="button" className="ui-icon-btn" data-map="full" aria-label={t('map.full')} title={t('map.full')} aria-keyshortcuts="Shift+M" onClick={() => setPage({ sheet: 'map' })}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg></button>
        <button type="button" className="ui-icon-btn" aria-label={t('hud.mapHide')} title={t('hud.mapHide')} onClick={() => setPrefs({ plan: false })}><IconMinus /></button>
      </div>
      {hand === 'plan' ? (near ? <div className="st-round"><Paper kind="round" here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} /><b aria-hidden="true">{t('map.north')}</b></div> : <Paper kind="whole" here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} />)
        : <><Astrolabe kind={near ? 'round' : 'whole'} here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} />
        <p className="mm-caption" aria-hidden="true"><b>{t(floorKey(shown))}</b>{room && <span>{room}</span>}{shut && <i>{t('map.shut')}</i>}</p></>}
    </div>
  )
}
export function MapCard({ yields }: { yields: boolean }) {
  const { plan } = usePrefs(), open = planShown(plan), { t } = useT(), [small, setSmall] = useState(narrow), box = useRef<HTMLDivElement>(null); useMapSize(box)
  useEffect(() => { const f = () => setSmall(narrow()); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return (
    <div ref={box} className="ui-map" hidden={small && yields} data-open={open || undefined}>
      {open ? <Corner small={small} /> : <button type="button" className="ui-map__toggle ui-panel" aria-label={t('hud.mapShow')} onClick={() => setPrefs({ plan: true })}><IconMap /><span>{t('map.button')}</span></button>}
    </div>
  )
}

/** The bell cut through the middle: how the floors lie over each other, which one is shown, where the visitor and the gong are. The names stand in the list beside it, which is also the way for the keyboard. */
function Bell({ here, shown, by, over, onOver }: { here: FloorId; shown: FloorId; by: Floors; over: FloorId | null; onOver: (f: FloorId | null) => void }) {
  const said = useFloorName(), gong = useRef<SVGGElement>(null), me = useRef<SVGGElement>(null), uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  useEffect(() => {
    let raf = 0, a = NaN, b = ''
    const tick = () => {
      raf = requestAnimationFrame(tick); if (THE_GONG.y !== a) { a = THE_GONG.y; gong.current?.setAttribute('transform', `translate(0 ${(-a).toFixed(2)})`) }
      const p = current()?.visitor.pos; if (!p) return
      const r = Math.hypot(p.x, p.z), x = r > 61 ? 61 : p.x < 0 ? -r : r, next = `translate(${x.toFixed(1)} ${(-p.y - 1.4).toFixed(1)})`; if (next !== b) { b = next; me.current?.setAttribute('transform', next) }
    }
    tick(); return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <svg className="mm-bell" viewBox="-66 -100 132 119" aria-hidden="true">
      <defs><pattern id={`${uid}-rock`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="3" height="3" fill="#d9cbb6" /><path d="M0 0H3" stroke="#a8917a" strokeWidth=".8" /></pattern></defs>
      <image href="/map/section.svg" x="-66" y="-100" width="132" height="119" /><path className="mm-axis" d="M0 14.4V-64.8" />
      {RIM.map((f) => <path key={f.id} className={OPEN[f.id] ? 'ui-map__floor' : 'mm-closed'} style={OPEN[f.id] ? undefined : { fill: `url(#${uid}-rock)` }} d={SECTION[f.id].d} />)}
      {RIM.map((f) => <path key={f.id} className="ui-map__zone" data-floor={f.id} data-shown={shown === f.id || undefined} data-here={here === f.id || undefined} data-hot={over === f.id || undefined} d={SECTION[f.id].d} onClick={() => by.ride(f.id)} onPointerEnter={(e) => { onOver(f.id); by.peek(f.id, e) }} onPointerLeave={() => { onOver(null); by.peek(null) }}><title>{said(f.id)}</title></path>)}
      <g ref={gong} className="mm-disc"><path d="M-10 .9Q0 -1.2 10 .9L9.2 2.2H-9.2Z" /></g>
      <g ref={me} className="st-me"><circle className="ui-map__dot" r="3" /></g>
    </svg>
  )
}

function Rooms({ here, shown, choose, works, hot, onHot, go, over, onOver, ways }: { ways: Floors; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; works: Shown[]; hot: Hot | null; onHot: (h: Hot | null) => void; go: (p: Place) => void; over: FloorId | null; onOver: (f: FloorId | null) => void }) {
  const zone = useStone((s) => s.zone), { t, room } = useT(), nameOf = useNames(), say = useShut(), count = useCount(), uid = useId(), order = roomsShown().map((z) => z.id), rank = (p: Place) => { const i = order.indexOf(p.id); return i < 0 ? order.length : i }, listed = setting('rooms', 'order').length ? [...LISTED[shown]].sort((a, b) => rank(a) - rank(b)) : LISTED[shown], [unfolded, unfold] = useState<ReadonlySet<ZoneId>>(() => new Set())
  const by = useMemo(() => { const m = new Map<ZoneId, Shown[]>(); for (const w of works) if (w.floor === shown) m.set(w.zone, [...(m.get(w.zone) ?? []), w]); return m }, [works, shown])
  const toggle = (z: ZoneId) => unfold((was) => { const next = new Set(was); if (!next.delete(z)) next.add(z); return next })
  const rooms = <ol className="st-rooms">{listed.map((p) => {
    const free = isOpen(p), list = free ? by.get(p.id) ?? [] : [], name = nameOf(p.id), on = zone === p.id && shown === here, open = unfolded.has(p.id) && list.length > 0, id = `${uid}-${p.id}`
    return (
      <li key={p.key}>
        <div className="mm-row">
          <button type="button" className="st-room" data-hot={hot?.zone === p.id || undefined} aria-disabled={!free || undefined} aria-current={on ? 'location' : undefined} aria-label={say(p, name)} onClick={() => go(p)} onPointerEnter={() => onHot({ zone: p.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id })} onBlur={() => onHot(null)}>
            <span className="st-room__name">{name}</span><span className="st-room__line">{free ? room(p.id)?.line : p.open ? t('room.closed', { room: name }) : t('map.shut')}</span><span className="st-room__n">{on ? t('plan.here') : count(list)}</span>
          </button>
          {list.length > 0 && <button type="button" className="mm-unfold" aria-expanded={open} aria-controls={id} aria-label={`${t('map.worksIn', { room: name })}, ${count(list)}`} title={t('map.worksIn', { room: name })} onClick={() => toggle(p.id)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg></button>}
        </div>
        {open && <ul id={id} className="mm-list">{list.map((w) => <li key={w.key}><button type="button" data-hot={hot?.work === w.id || undefined} onClick={() => visit(w)} onPointerEnter={() => onHot({ zone: p.id, work: w.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id, work: w.id })} onBlur={() => onHot(null)} lang={w.lang}>{w.title}</button></li>)}</ul>}
      </li>
    )
  })}</ol>
  return (
    <ul className="mm-floors" aria-label={t('map.floors')}>
      {RIM.map((f) => {
        const mine = shown === f.id, n = count(works.filter((w) => w.floor === f.id))
        return <li key={f.id}><div className="mm-row"><button type="button" className="mm-floor" data-floor={f.id} data-shown={mine || undefined} data-shut={!OPEN[f.id] || undefined} data-hot={over === f.id || undefined} title={here === f.id || !OPEN[f.id] ? undefined : t('map.ride', { floor: t(floorKey(f.id)) })} aria-current={here === f.id ? 'location' : undefined} onClick={() => ways.ride(f.id)} onPointerEnter={() => onOver(f.id)} onPointerLeave={() => onOver(null)}><span className="ui-kicker">{t(floorKey(f.id))}</span><small>{here === f.id ? t('plan.here') : OPEN[f.id] ? n || t('map.noWorks') : t('map.shut')}</small></button><button type="button" className="mm-unfold mm-look" data-look={f.id} aria-expanded={mine} aria-label={t('map.look', { floor: t(floorKey(f.id)) })} title={t('map.look', { floor: t(floorKey(f.id)) })} onClick={() => choose(f.id)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg></button></div>
          {mine && <>{!OPEN[f.id] && f.id !== 'crown' && <p className="st-hint">{t('map.ways')}</p>}{rooms}</>}</li>
      })}
    </ul>
  )
}

/** The whole plan over the screen, with a list of the floors and their rooms beside it. */
export function MapSheet() {
  const { map, hand, rode } = usePrefs(), { t } = useT(), { here, shown, choose } = useFloors(), by = useFloorRide(here, choose), near = map === 'near' && shown === here, works = useWorks(), others = useOthers(), nameOf = useNames(), go = useGo(), [hot, setHot] = useState<Hot | null>(null), [over, setOver] = useState<FloorId | null>(null)
  const said = hot?.work ? works.find((w) => w.id === hot.work)?.title : hot?.zone ? nameOf(hot.zone) : null
  return (
    <SheetFrame title={t('plan.title')} kicker={t('map.button')} full>
      <div className="st-map" data-style={hand} data-view={map}>
        <ViewChoice />
        {hand === 'plan' ? (near ? <div className="st-round mm-wide"><Paper kind="round" here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} /><b aria-hidden="true">{t('map.north')}</b></div> : <Paper kind="full" here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} />) : <div className="st-planbox--full mm-full" style={{ '--map-aspect': SHAPE.dial } as CSSProperties}><Astrolabe kind={near ? 'round' : 'full'} here={here} shown={shown} choose={by.take} by={by} works={works} hot={hot} onHot={setHot} go={go} /><p className="mm-caption" aria-hidden="true"><b>{t(floorKey(shown))}</b>{said && <span>{said}</span>}</p></div>}
        <div className="st-map__side">
          <ul className="st-legend"><li><i className="st-key-me" />{t('plan.here')}</li><li><i className="st-key-work" />{t('bar.works')}</li><li><i className="st-key-do" />{t('bar.todo')}</li>{others.length > 0 && <li><i className="st-key-other" />{t('live.title')}</li>}</ul>
          <p className="st-hint">{t('plan.key')}{!rode && ` ${t('map.rides')}`}</p>
          <div className="mm-beside" onPointerLeave={by.leave}><Bell here={here} shown={shown} by={by} over={over} onOver={setOver} /><Rooms key={shown} here={here} shown={shown} choose={by.take} ways={by} works={works} hot={hot} onHot={setHot} go={go} over={over} onOver={setOver} /></div>
        </div>
      </div>
    </SheetFrame>
  )
}
