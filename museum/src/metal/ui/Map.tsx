'use client'
import './Map.css'
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { get, useStone } from '../engine/state'
import { useT, type Key, type Lang } from '../i18n'
import { live, useLive } from '../live-visitors/live'
import { setting } from '../sutradhar/lines'
import { closed, machinesShown, roomsShown, shortOf, shutAt, stationsShown } from '../sutradhar/shown'
import { NAMES, THE_GONG, type ZoneId } from '../world/plan'
import { placesOf } from '../world/twins'
import { onView } from './content'
import { SheetFrame } from './Frame'
import { IconMap, IconMinus } from './icons'
import { BELLS, FLOOR, floorAt, frameOf, GROUND, LISTED, onDark, OPEN, PLACES, RIM, SECTION, type FloorId, type Frame, type Place } from './plan2d'
import { fitRim } from './planNames'
import { planShown, setPrefs, usePrefs } from './prefs'
import { current, setPage, toast, visitMachine, visitPiece, visitRoom, visitSpot, visitStation } from './session'
import { useStamps } from './Todo'

type Kind = 'whole' | 'round' | 'full'
interface Hot { zone?: ZoneId; work?: string }
interface Shown { id: string; key: string; title: string; lang: Lang; x: number; z: number; zone: ZoneId; floor: FloorId; /** a machine of ours: it has its place on the map, but is not counted among the works */ ours?: boolean }
interface Other { id: string; x: number; y: number; z: number; docent: boolean }

const TURN = 360 / RIM.length, INDEX = Object.fromEntries(RIM.map((f, i) => [f.id, i])) as Record<FloorId, number>
const rad = (a: number) => (a * Math.PI) / 180, at = (r: number, a: number) => `${(r * Math.sin(rad(a))).toFixed(2)} ${(-r * Math.cos(rad(a))).toFixed(2)}`
const sector = (r0: number, r1: number, a: number, half: number) => `M${at(r1, a - half)}A${r1} ${r1} 0 0 1 ${at(r1, a + half)}L${at(r0, a + half)}A${r0} ${r0} 0 0 0 ${at(r0, a - half)}Z`
const LETTER = 6.6, low = (a: number) => a > 95 && a < 265
const baseline = (a: number) => { const r = 91.25 + (low(a) ? 0.34 : -0.34) * LETTER, h = 15.8; return low(a) ? `M${at(r, a + h)}A${r} ${r} 0 0 0 ${at(r, a - h)}` : `M${at(r, a - h)}A${r} ${r} 0 0 1 ${at(r, a + h)}` }
const DROP = 'M0 -10.2C1.9 -6.6 5.2 -4.3 5.2 0A5.2 5.2 0 1 1 -5.2 0C-5.2 -4.3 -1.9 -6.6 0 -10.2Z', FAN = 'M0 0L-14.4 -24.9A28.8 28.8 0 0 1 14.4 -24.9Z'

const floorKey = (id: FloorId) => `map.floor.${id}` as Key
export function useNames() { const { room } = useT(); return (id: ZoneId) => room(id)?.name ?? NAMES[id] }
/** Built, and not closed at present. */
const isOpen = (p: Place) => p.open && !(p.pose ? shutAt(p.pose[0], p.pose[1], p.pose[4]) : closed(p.id))
function useShut() { const { t } = useT(); return (p: Place, name: string) => (isOpen(p) ? t('map.goTo', { room: name }) : p.open ? t('room.closed', { room: name }) : t('map.shutAt', { room: name })) }
const whereNow = (was?: FloorId) => { const p = current()?.visitor.pos; return p ? floorAt(p.x, p.z, p.y, was) : GROUND }

function useFloors() {
  const [here, setHere] = useState<FloorId>(whereNow), [other, setOther] = useState<{ from: FloorId; to: FloorId } | null>(null)
  useEffect(() => { const k = setInterval(() => setHere(whereNow), 160); return () => clearInterval(k) }, [])
  return { here, shown: other?.from === here ? other.to : here, choose: (f: FloorId) => setOther(f === here ? null : { from: here, to: f }) }
}
function useGongAt(): FloorId {
  const [at, setAt] = useState<FloorId>(() => floorAt(0, 0, THE_GONG.y))
  useEffect(() => { const k = setInterval(() => setAt((was) => floorAt(0, 0, THE_GONG.y, was)), 200); return () => clearInterval(k) }, [])
  return at
}
const NOBODY: Other[] = []
function useOthers(): Other[] {
  const on = !!useLive(), [list, setList] = useState(NOBODY)
  useEffect(() => {
    if (!on) return
    const k = setInterval(() => { const s = live(), next = s ? [...s.peers.values()].filter((p) => p.placed).map(({ id, x, y, z, docent }) => ({ id, x, y, z, docent })) : NOBODY; setList((was) => (was.length || next.length ? next : was)) }, 700)
    return () => clearInterval(k)
  }, [on])
  return on ? list : NOBODY
}
function useWorks(): Shown[] {
  const pieces = useStone((s) => s.pieces), { work, reads } = useT()
  return useMemo(() => [...onView(pieces).flatMap((p) => placesOf(p, get().pieces).map((s) => ({ key: p.id + s.id, id: p.id, title: work(p).title, lang: reads(p.title), x: s.x, z: s.z, zone: s.zone, floor: floorAt(s.x, s.z, s.y) }))), ...machinesShown().map((m) => ({ key: m.id, id: m.id, title: work(m).title, lang: reads(m.title), x: m.x, z: m.z, zone: m.zone, floor: floorAt(m.x, m.z, m.y), ours: true }))], [pieces, work, reads])
}
const visit = (w: Shown) => (w.ours ? visitMachine(w.id) : visitPiece(w.id, true))
/** “12 works · 8 reconstructions of ours” */
function useCount() { const { t } = useT(); return (l: readonly Shown[]) => { const ours = l.filter((w) => w.ours).length, n = l.length - ours; return [...(n ? [n === 1 ? t('count.work') : t('count.works', { n })] : []), ...(ours ? [ours === 1 ? t('count.ours1') : t('count.ours', { n: ours })] : [])].join(' · ') } }
type Went = 'gone' | 'shut' | 'busy'
function goTo(p: Place): Went {
  if (!isOpen(p)) return 'shut'
  if (p.id === 'gong') { if (!THE_GONG.still || THE_GONG.aloft) return 'busy'; visitSpot(0, 7.4, 0, 0, THE_GONG.y) } else if (p.pose) visitSpot(...p.pose); else visitRoom(p.id)
  return 'gone'
}
function useGo(after?: () => void) {
  const { t } = useT(), nameOf = useNames(), say = useShut()
  return (p: Place) => { const went = goTo(p); if (went === 'gone') after?.(); else toast(went === 'busy' ? t('gong.busy') : say(p, nameOf(p.id))) }
}

let fetched = false
const fetchPlates = () => { if (fetched) return; fetched = true; for (const f of RIM) new Image().src = `/map/${f.id}.svg` }

const arrows: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
const roving = (choose: (f: FloorId) => void) => (e: KeyboardEvent, id: FloorId) => {
  const by = arrows[e.key], next = by ? RIM[(INDEX[id] + by + RIM.length) % RIM.length].id : e.key === 'Home' ? RIM[0].id : e.key === 'End' ? RIM[RIM.length - 1].id : e.key === 'Enter' || e.key === ' ' ? id : null
  if (!next) return
  e.preventDefault(); e.stopPropagation(); choose(next); e.currentTarget.closest('[role="radiogroup"]')?.querySelector<SVGElement | HTMLElement>(`[data-floor="${next}"]`)?.focus()
}
function useFloorName() { const { t } = useT(); return (id: FloorId) => (OPEN[id] ? t(floorKey(id)) : t('map.shutAt', { room: t(floorKey(id)) })) }

function Rim({ uid, here, shown, choose, quiet }: { uid: string; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; quiet?: boolean }) {
  const { t } = useT(), said = useFloorName(), keys = roving(choose), [turn, setTurn] = useState({ to: here, deg: INDEX[here] * TURN })
  if (turn.to !== here) setTurn({ to: here, deg: turn.deg + ((((INDEX[here] * TURN - turn.deg) % 360) + 540) % 360) - 180 })
  return (
    <svg className="mm-rim" viewBox="-101 -139 202 240" {...(quiet ? { 'aria-hidden': true } : { role: 'radiogroup', 'aria-label': t('map.floors') })}>
      <defs>{RIM.map((f, i) => <path key={f.id} id={`${uid}-${f.id}`} d={baseline(i * TURN)} />)}</defs>
      {RIM.map((f, i) => (
        <g key={f.id} className="mm-field" data-floor={f.id} data-shown={shown === f.id || undefined} data-here={here === f.id || undefined} data-shut={!OPEN[f.id] || undefined}
          {...(quiet ? {} : { role: 'radio', tabIndex: shown === f.id ? 0 : -1, 'aria-checked': shown === f.id, 'aria-label': said(f.id), onKeyDown: (e: KeyboardEvent) => keys(e, f.id) })} onClick={() => choose(f.id)}>
          <path d={sector(86.4, 96.1, i * TURN, 16.6)} /><title>{said(f.id)}</title>
          <text aria-hidden="true" style={{ fontSize: LETTER, '--fit': fitRim(t(floorKey(f.id))) } as CSSProperties}><textPath href={`#${uid}-${f.id}`} startOffset="50%">{t(floorKey(f.id))}</textPath></text>
        </g>
      ))}
      <path className="mm-index" d="M-3.4 -80.4L0 -86.8L3.4 -80.4Q0 -81.9 -3.4 -80.4Z" style={{ transform: `rotate(${turn.deg}deg)` }} aria-hidden="true" />
    </svg>
  )
}

const LETTERS: Record<Kind, number> = { whole: 5.5, round: 2.6, full: 3.5 }, DOTS: Record<Kind, number> = { whole: 0.0145, round: 0.026, full: 0.0125 }
function Astrolabe({ kind, here, shown, choose, works, hot, onHot, go }: { kind: Kind; here: FloorId; shown: FloorId; choose: (f: FloorId) => void; works: Shown[]; hot: Hot | null; onHot: (h: Hot | null) => void; go: (p: Place) => void }) {
  const zone = useStone((s) => s.zone), { t, station, lang } = useT(), nameOf = useNames(), say = useShut(), others = useOthers(), gongAt = useGongAt(), done = useStamps(), uid = useId().replace(/[^a-zA-Z0-9]/g, '')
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
                <path key={p.key} className="mm-place" data-room={p.id} data-here={on || undefined} data-hot={(hot?.zone === p.id && !hot.work) || undefined} data-shut={!open || undefined} d={p.d} style={open ? undefined : { fill: `url(#${uid}-shut)` }}
                  role="button" tabIndex={full ? -1 : 0} aria-disabled={!open || undefined} aria-label={say(p, name)} aria-current={on ? 'location' : undefined}
                  onClick={() => go(p)} onPointerEnter={() => onHot({ zone: p.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id })} onBlur={() => onHot(null)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(p) } }} />) })}
              {works.map((w) => w.floor === shown && <circle key={w.key} className="mm-work" data-light={onDark(w.x, w.z) || undefined} data-hot={hot?.work === w.id || undefined} cx={w.x} cy={w.z} r={dot * (hot?.work === w.id ? 1.7 : 1)} {...(full ? { onClick: () => visit(w), onPointerEnter: () => onHot({ zone: w.zone, work: w.id }), onPointerLeave: () => onHot(null) } : {})} />)}
              {stationsShown().filter((s) => floorAt(s.x, s.z, s.y) === shown).map((s) => { const r = dot * 1.7; return <path key={s.id} className="mm-do" data-done={s.id in done || undefined} d={`M${s.x} ${s.z - r}l${r} ${r}-${r} ${r}-${r}-${r}Z`} {...(full ? { onClick: () => visitStation(s.id) } : {})}><title>{station(s.id).name}</title></path> })}
              {shown === GROUND && BELLS.map((b) => <text key={b.id} className="mm-name" data-metal={b.id} data-here={zone === b.id || undefined} x={b.x} y={b.z} style={{ fontSize: letters }} aria-hidden="true">{(full ? '' : shortOf(b.id, lang)) || t(`map.short.${b.id}` as Key)}</text>)}
              {others.map((o) => floorAt(o.x, o.z, o.y) === shown && <circle key={o.id} className="mm-other" data-docent={o.docent || undefined} cx={o.x} cy={o.z} r={dot * 1.6}><title>{t(o.docent ? 'live.guide' : 'live.visitor')}</title></circle>)}
            </svg>
          </div>
        </div>
        <div ref={me} className="mm-me" data-away={shown !== here || undefined} aria-hidden="true"><svg viewBox="-30 -30 60 60"><defs><radialGradient id={`${uid}-fan`} cx="0" cy="0" r="28.8" gradientUnits="userSpaceOnUse"><stop offset=".12" stopColor="#c3301c" stopOpacity=".62" /><stop offset="1" stopColor="#c3301c" stopOpacity="0" /></radialGradient></defs><path className="mm-fan" d={FAN} fill={`url(#${uid}-fan)`} /><path className="mm-drop" d={DROP} /><circle className="mm-glint" cx="-1.7" cy="-1.3" r="1.25" /></svg></div>
        {!OPEN[shown] && <p className="mm-shut">{t('map.shut')}</p>}
      </div>
      <img className="mm-case" src="/map/case.svg" alt="" draggable={false} />
      <Rim uid={uid} here={here} shown={shown} choose={choose} quiet={full} />
    </div>
  )
}

export const narrow = () => innerWidth <= 720
export { planShown }
function Corner({ small }: { small: boolean }) {
  const { map } = usePrefs(), { t, lang } = useT(), { here, shown, choose } = useFloors(), works = useWorks(), nameOf = useNames(), zone = useStone((s) => s.zone), go = useGo(() => { if (small) setPrefs({ plan: false }) }), [hot, setHot] = useState<Hot | null>(null)
  const short = (id: ZoneId) => shortOf(id, lang) || nameOf(id), room = hot?.zone ? short(hot.zone) : shown === here ? short(zone) : null, shut = hot?.zone ? !PLACES[shown].some((p) => p.id === hot.zone && isOpen(p)) : shown !== here && !OPEN[shown]
  return (
    <div className="ui-map__card mm-card ui-interactive">
      <Astrolabe kind={map} here={here} shown={shown} choose={choose} works={works} hot={hot} onHot={setHot} go={go} />
      <span className="mm-tools mm-tools--kind ui-panel" role="group" aria-label={t('map.kind')}>{(['whole', 'round'] as const).map((k) => <button key={k} type="button" data-map={k} aria-pressed={map === k} onClick={() => setPrefs({ map: k })}>{t(`map.${k}`)}</button>)}</span>
      <span className="mm-tools ui-panel">
        <button type="button" className="ui-icon-btn" data-map="full" aria-label={t('map.full')} title={t('map.full')} aria-keyshortcuts="Shift+M" onClick={() => setPage({ sheet: 'map' })}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg></button>
        <button type="button" className="ui-icon-btn" aria-label={t('hud.mapHide')} title={t('hud.mapHide')} onClick={() => setPrefs({ plan: false })}><IconMinus /></button>
      </span>
      <p className="mm-caption ui-panel" aria-hidden="true"><b>{t(floorKey(shown))}</b>{room && <span>{room}</span>}{shut && <i>{t('map.shut')}</i>}</p>
    </div>
  )
}
export function MapCard({ yields }: { yields: boolean }) {
  const { plan } = usePrefs(), open = planShown(plan), { t } = useT(), [small, setSmall] = useState(narrow)
  useEffect(() => { const f = () => setSmall(narrow()); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  return (
    <div className="ui-map mm-corner" hidden={small && yields} data-open={open || undefined}>
      {open ? <Corner small={small} /> : <button type="button" className="ui-map__toggle ui-panel" aria-label={t('hud.mapShow')} onClick={() => setPrefs({ plan: true })}><IconMap /><span>{t('map.button')}</span></button>}
    </div>
  )
}

const BELL = { w: 400, h: 430, k: 1.8, x: 122, y: 288, rows: 249 }, ROW = BELL.h / RIM.length, inBell = (x: number, y: number) => `${(BELL.x + x * BELL.k).toFixed(1)} ${(BELL.y - y * BELL.k).toFixed(1)}`
const SHUT_RUNS = RIM.reduce<{ from: number; to: number }[]>((l, f, i) => { if (OPEN[f.id]) return l; const last = l.at(-1); if (last && last.to === i - 1) last.to = i; else l.push({ from: i, to: i }); return l }, [])
function Bell({ here, shown, choose }: { here: FloorId; shown: FloorId; choose: (f: FloorId) => void }) {
  const { t } = useT(), keys = roving(choose), said = useFloorName(), gong = useRef<SVGGElement>(null), me = useRef<SVGGElement>(null), [over, setOver] = useState<FloorId | null>(null)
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
    <div className="mm-bell">
      <svg viewBox={`0 0 ${BELL.w} ${BELL.h}`} aria-hidden="true">
        {RIM.map((f, i) => <path key={f.id} className="mm-lead" data-shown={shown === f.id || undefined} d={`M${inBell(SECTION[f.id].edge + 1, SECTION[f.id].y)}L${inBell(Math.max(SECTION[f.id].edge + 4, f.id === 'crown' ? 22 : 40), SECTION[f.id].y)}L${BELL.rows - 7} ${(ROW * (i + 0.5)).toFixed(1)}h7`} />)}
        <g transform={`translate(${BELL.x} ${BELL.y}) scale(${BELL.k})`}>
          <image href="/map/bell.svg" x="-66" y="-100" width="132" height="119" />
          <path className="mm-axis" d="M0 14.4V-64.8" />
          {RIM.map((f) => <path key={f.id} className="mm-block" data-shown={shown === f.id || undefined} data-shut={!OPEN[f.id] || undefined} data-over={over === f.id || undefined} d={SECTION[f.id].d} onClick={() => choose(f.id)} onPointerEnter={() => setOver(f.id)} onPointerLeave={() => setOver(null)} />)}
          <g ref={gong} className="mm-disc"><path d="M-10 .9Q0 -1.2 10 .9L9.2 2.2H-9.2Z" /></g>
          <g ref={me} className="mm-you"><path d="M0 4.4C1.2 2.2 3.1 .9 3.1 -1.4A3.1 3.1 0 1 0 -3.1 -1.4C-3.1 .9 -1.2 2.2 0 4.4Z" /></g>
        </g>
      </svg>
      <div className="mm-rows" style={{ left: `${(BELL.rows / BELL.w) * 100}%` }} role="radiogroup" aria-label={t('map.floors')}>
        {RIM.map((f) => <button key={f.id} type="button" role="radio" aria-checked={shown === f.id} tabIndex={shown === f.id ? 0 : -1} data-floor={f.id} data-shut={!OPEN[f.id] || undefined} data-over={over === f.id || undefined} aria-label={here === f.id ? `${said(f.id)}. ${t('plan.here')}` : said(f.id)}
          onClick={() => choose(f.id)} onKeyDown={(e) => keys(e, f.id)} onPointerEnter={() => setOver(f.id)} onPointerLeave={() => setOver(null)}><span>{t(floorKey(f.id))}</span>{here === f.id && <i className="mm-key-me" />}</button>)}
        {SHUT_RUNS.map((r) => <small key={r.from} aria-hidden="true" style={{ top: `${r.from * 10 + 1.6}%`, height: `${(r.to - r.from + 1) * 10 - 3.2}%` }}><span>{t('map.shut')}</span></small>)}
      </div>
    </div>
  )
}

function Rooms({ here, shown, works, hot, onHot, go }: { here: FloorId; shown: FloorId; works: Shown[]; hot: Hot | null; onHot: (h: Hot | null) => void; go: (p: Place) => void }) {
  const zone = useStone((s) => s.zone), { t, room } = useT(), nameOf = useNames(), say = useShut(), count = useCount(), uid = useId(), order = roomsShown().map((z) => z.id), rank = (p: Place) => { const i = order.indexOf(p.id); return i < 0 ? order.length : i }, listed = setting('rooms', 'order').length ? [...LISTED[shown]].sort((a, b) => rank(a) - rank(b)) : LISTED[shown], [unfolded, unfold] = useState<ReadonlySet<ZoneId>>(() => new Set([zone]))
  const by = useMemo(() => { const m = new Map<ZoneId, Shown[]>(); for (const w of works) if (w.floor === shown) m.set(w.zone, [...(m.get(w.zone) ?? []), w]); return m }, [works, shown])
  const toggle = (z: ZoneId) => unfold((was) => { const next = new Set(was); if (!next.delete(z)) next.add(z); return next })
  return (
    <ol className="mm-rooms">
      {listed.map((p) => {
        const free = isOpen(p), list = free ? by.get(p.id) ?? [] : [], name = nameOf(p.id), on = zone === p.id && shown === here, open = unfolded.has(p.id) && list.length > 0, id = `${uid}-${p.id}`
        return (
          <li key={p.key} data-hot={hot?.zone === p.id || undefined} data-shut={!free || undefined}>
            <div className="mm-room">
              <button type="button" className="mm-room__go" aria-disabled={!free || undefined} aria-current={on ? 'location' : undefined} aria-label={say(p, name)} onClick={() => go(p)} onPointerEnter={() => onHot({ zone: p.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id })} onBlur={() => onHot(null)}>
                <span className="mm-room__name">{name}</span><span className="mm-room__line">{on ? t('plan.here') : free ? room(p.id)?.line : p.open ? t('room.closed', { room: name }) : t('map.shut')}</span>
              </button>
              {list.length > 0 && <button type="button" className="mm-room__n" aria-expanded={open} aria-controls={id} aria-label={`${t('map.worksIn', { room: name })}, ${count(list)}`} onClick={() => toggle(p.id)}><span>{count(list)}</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg></button>}
            </div>
            {open && <ul id={id} className="mm-list">{list.map((w) => <li key={w.key}><button type="button" data-hot={hot?.work === w.id || undefined} onClick={() => visit(w)} onPointerEnter={() => onHot({ zone: p.id, work: w.id })} onPointerLeave={() => onHot(null)} onFocus={() => onHot({ zone: p.id, work: w.id })} onBlur={() => onHot(null)} lang={w.lang}>{w.title}</button></li>)}</ul>}
          </li>
        )
      })}
    </ol>
  )
}

export function MapSheet() {
  const { t } = useT(), { here, shown, choose } = useFloors(), works = useWorks(), others = useOthers(), nameOf = useNames(), go = useGo(), [hot, setHot] = useState<Hot | null>(null), counted = useCount()(works.filter((w) => w.floor === shown))
  const said = hot?.work ? works.find((w) => w.id === hot.work)?.title : hot?.zone ? nameOf(hot.zone) : null
  return (
    <SheetFrame title={t('plan.title')} kicker={t('map.button')} full>
      <div className="mm-sheet">
        <div className="mm-big"><Astrolabe kind="full" here={here} shown={shown} choose={choose} works={works} hot={hot} onHot={setHot} go={go} /><p className="mm-said" data-on={said ? '' : undefined} aria-hidden="true">{said ?? ' '}</p></div>
        <Bell here={here} shown={shown} choose={choose} />
        <section className="mm-side" aria-label={t(floorKey(shown))}>
          <header><h3>{t(floorKey(shown))}</h3><p>{!OPEN[shown] ? t('map.shut') : counted || t('map.noWorks')}</p></header>
          <p className="mm-note">{OPEN[shown] ? t('plan.key') : t('map.ways')}{others.length > 0 && <span className="mm-live"><i />{t('live.title')}</span>}</p>
          <Rooms key={shown} here={here} shown={shown} works={works} hot={hot} onHot={setHot} go={go} />
        </section>
      </div>
    </SheetFrame>
  )
}
