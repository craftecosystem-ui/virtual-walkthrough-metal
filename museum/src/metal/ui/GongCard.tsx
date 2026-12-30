'use client'
import './GongCard.css'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useT, type Key } from '../i18n'
import { FLOORS, THE_GONG } from '../world/plan'
import { Toggle } from './Menus'
import { Compass, Needle, RideLine, StepOn } from './Compass'
import { GongVoice } from './GongVoice'
import { atGate, onGong } from './onGong'
import { RIM, type FloorId } from './plan2d'
import { getPrefs, setPrefs, usePrefs, type Prefs } from './prefs'
import { stepOn, stopFor, strike, useRide } from './ride'
import { covered, current, nearest } from './session'
import { within, type Round } from './aimed'

/** Milliseconds in which nothing is pressed after the card was folded or unfolded. */
const QUIET = 400

interface Now { place: 'aboard' | 'gate' | null; floor: FloorId | null; at: FloorId | null; to: FloorId | null; /** Where it will stand when all orders are carried out. */ last: FloorId | null; state: typeof THE_GONG.state; blocked: boolean; waits: boolean; /** The gong stands open at this floor, but the leaves before its hall are still closed. */ shut: boolean }
const ROWS = RIM.map((f) => f.id), OPEN = new Set(THE_GONG.stops.map((s) => s.id as FloorId)), STOPS = ROWS.filter((id) => OPEN.has(id))
const RUNS = ROWS.slice(1).reduce<{ open: boolean; ids: FloorId[] }[]>((l, id) => { const open = OPEN.has(id), last = l.at(-1); if (last && last.open === open) last.ids.push(id); else l.push({ open, ids: [id] }); return l }, [])
const AWAY: Now = { place: null, floor: null, at: null, to: null, last: null, state: 'open', blocked: false, waits: false, shut: false }
const stopAt = (k: number): FloorId => (THE_GONG.stops[k]?.id as FloorId | undefined) ?? 'crown'
const fades = (p: Prefs) => p.fade ?? p.still

function look(): Now {
  const p = current()?.visitor.pos; if (!p) return AWAY
  const aboard = onGong(p), gate = atGate(p)
  if (!aboard && !gate) return AWAY
  return { place: aboard ? 'aboard' : 'gate', floor: (gate?.id as FloorId | undefined) ?? null, at: stopAt(THE_GONG.at), to: stopAt(THE_GONG.to), last: stopAt(THE_GONG.goal), state: THE_GONG.state, blocked: THE_GONG.state === 'closing' && THE_GONG.between(p), waits: aboard && THE_GONG.waits, shut: !aboard && !!gate && THE_GONG.isOpen(gate.id) && (current()?.house.pit.ready ?? 1) <= 0.8 }
}
function useNow(): Now {
  const [now, setNow] = useState(AWAY)
  useEffect(() => { const k = setInterval(() => { const next = look(); setNow((was) => ((Object.keys(next) as (keyof Now)[]).every((q) => was[q] === next[q]) ? was : next)) }, 110); return () => clearInterval(k) }, [])
  return now
}
const middles = (list: HTMLElement) => [...list.querySelectorAll<HTMLElement>('.gc-stop')].map((e) => (e.parentElement?.offsetTop ?? 0) + e.offsetTop + e.offsetHeight / 2)
function along(mid: number[], y: number) {
  for (let i = 0; i < ROWS.length - 1; i++) { const a = FLOORS[ROWS[i]], b = FLOORS[ROWS[i + 1]]; if (y >= b) return mid[i] + (mid[i + 1] - mid[i]) * Math.max(0, (a - y) / (a - b)) }
  return mid[ROWS.length - 1]
}

function Card({ now }: { now: Now }) {
  const { t } = useT(), prefs = usePrefs(), fade = fades(prefs), { folded } = prefs, turned = useRef(false), card = useRef<HTMLElement>(null), disc = useRef<HTMLSpanElement>(null), list = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), [asked, ask] = useState<FloorId | null>(null), [hits, setHits] = useState(0), [open, unfold] = useState(false)
  const { place, floor, at, to, last, state, blocked, waits, shut } = now, aboard = place === 'aboard', still = state === 'open' && at === to, /** It stands on a floor and has no order. */ free = at === last && state !== 'moving', next = STOPS[STOPS.indexOf(at!) - 1] ?? STOPS.find((id) => id !== at) ?? null
  const ride = useRide(), /** It stands open before them, and they are not on it. */ step1 = !aboard && still && at === floor && !shut
  const /** Taken along from the map: the floor is chosen and the gong is struck for them. Under way another floor may still be asked for. */ taken = ride?.to && !(aboard && ride.step === 'ride' && asked && asked !== last) ? stopFor(ride.to) : null
  const goal = taken ?? (aboard ? (asked && asked !== last ? asked : free ? next : last) : floor), can = !taken && goal !== null && goal !== last
  const go = useCallback(() => { if (can && goal && strike(goal, fades(getPrefs()))) { setHits((n) => n + 1); ask(null); unfold(false) } }, [can, goal])
  const pick = useCallback((by: number) => { if (!aboard || !goal) return; for (let k = STOPS.indexOf(goal) + by; k >= 0 && k < STOPS.length; k += by) if (!free || STOPS[k] !== at) return ask(STOPS[k]) }, [aboard, free, goal, at])
  useEffect(() => {
    const l = list.current, d = disc.current; if (!l || !d) return
    let raf = 0, y = NaN, mid = middles(l); const sized = new ResizeObserver(() => { mid = middles(l); y = NaN }); sized.observe(l)
    const tick = () => { raf = requestAnimationFrame(tick); if (THE_GONG.y !== y) { y = THE_GONG.y; d.style.transform = `translateY(${along(mid, y).toFixed(2)}px)` } }
    tick(); return () => { cancelAnimationFrame(raf); sized.disconnect() }
  }, [folded])
  /* whoever folds it by the keyboard stands on the button that unfolds it again, and the other way round */
  useEffect(() => { if (turned.current) { turned.current = false; card.current?.querySelector<HTMLElement>('.gc-turn')?.focus() } }, [folded])
  /* the second of two quick taps meets nothing: what lies under the finger after the first may be the gong itself, or the floor of the room */
  const [quiet, setQuiet] = useState(false); useEffect(() => { if (!quiet) return; const k = setTimeout(() => setQuiet(false), QUIET); return () => clearTimeout(k) }, [quiet])
  const turn = () => { turned.current = true; unfold(false); setQuiet(true); setPrefs({ folded: !folded }) }, guard = quiet && <div className="gc-guard ui-interactive" data-ui aria-hidden="true" />
  /* the card grows under the mouse and its button moves: a press where the button stood when it was aimed at still means it */
  const stood = useRef<Round | null>(null)
  useEffect(() => { const k = setInterval(() => { const c = card.current; if (!c || c.matches(':hover, :focus-within')) return; const b = c.querySelector('.gc-strike')?.getBoundingClientRect(); stood.current = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 } : null }, 250); return () => clearInterval(k) }, [folded])
  const aimed = (e: MouseEvent<HTMLElement>) => { if (can && !step1 && !(e.target as HTMLElement).closest('button, label, input, a') && within(stood.current, e.clientX, e.clientY)) go() }
  /* in a low window the floors scroll: the one that is meant stands in the middle, also when the card has just opened */
  useEffect(() => { const b = box.current; if (!b) return; const to = () => { const on = list.current?.querySelector<HTMLElement>(`[data-stop="${goal ?? at}"]`); if (on && b.scrollHeight > b.clientHeight) b.scrollTop += on.getBoundingClientRect().top + on.offsetHeight / 2 - b.getBoundingClientRect().top - b.clientHeight / 2 }; to(); const sized = new ResizeObserver(to); sized.observe(b); return () => sized.disconnect() }, [goal, at, folded])
  useEffect(() => { const v = current()?.visitor; if (!v) return; v.onGong = step1 ? stepOn : go; return () => { v.onGong = () => {} } }, [go, step1])
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || covered() || /INPUT|TEXTAREA|SELECT/.test(el.tagName) || (e.key.toLowerCase() !== 'e' /* a button has no use for this letter: whoever has just folded the card strikes with it */ && (el.tagName === 'BUTTON' || el.closest?.('[role="button"], [role="radio"]')))) return
      const by = e.key === 'PageUp' ? -1 : e.key === 'PageDown' ? 1 : 0, hit = e.key.toLowerCase() === 'e' || e.key === 'Enter'
      if (by) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) pick(by) } else if (hit && (can || step1) && !nearest()) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) (step1 ? stepOn : go)() }
    }
    document.addEventListener('keydown', f, true); return () => document.removeEventListener('keydown', f, true)
  }, [can, go, pick, step1])
  const name = (id: FloorId | null) => (id ? t(`map.floor.${id}` as Key) : '')
  const says = blocked ? t('gong.blocked') : waits || shut ? `${name(to)}: ${t('room.coming')}` : state === 'closing' ? t('gong.closing') : state === 'moving' ? (!aboard && to === floor ? t('gong.coming') : aboard ? t(FLOORS[to!] > THE_GONG.y ? 'gong.up' : 'gong.down', { floor: name(to) }) : t('gong.busy')) : state === 'opening' ? t('gong.opening') : aboard ? t('gong.where') : at === floor ? t('gong.step') : t('gong.at', { floor: name(at) })
  const step = (e: KeyboardEvent) => { const by = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); pick(by); requestAnimationFrame(() => list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()) }
  const hit = (small?: boolean) => !taken && (aboard || at !== floor || !still) && <button type="button" className={small ? 'gf-strike' : 'gc-strike'} aria-keyshortcuts="E Enter" disabled={!can} onClick={go}><span key={hits} className="gc-wave" data-hit={hits > 0 || undefined} aria-hidden="true" /><b>{t(aboard || !can ? 'gong.strike' : 'gong.call')}</b>{can && !small && <kbd className="ui-kbd" aria-hidden="true">E</kbd>}</button>
  // small, at the edge: which floor this is, what the gong does, and the gong itself. The voice is not in it, and its microphone goes out with the card
  if (folded) return (<>{guard}
    <section ref={card} className="gf ui-panel ui-interactive" data-ui aria-label={t('gong.title')}>
      <button type="button" className="gc-turn" aria-expanded={false} aria-label={t('gong.title')} title={t('gong.title')} onClick={turn}><i aria-hidden="true" /></button>
      <p><b>{name(aboard ? at : floor)}</b><small role="status">{says}</small></p>
      {hit(true)}
    </section></>
  )
  return (<>{guard}
    <section ref={card} onClick={aimed} className="gc ui-panel ui-interactive" data-ui data-still={still || undefined} data-told={asked || undefined} data-open={open || undefined} data-step={(step1 && !ride) || undefined} data-rides={!!ride || undefined} aria-label={t('gong.title')}>
      <button type="button" className="gc-turn" aria-expanded aria-label={t('gong.title')} title={t('gong.title')} onClick={turn}><i aria-hidden="true" /></button>
      <header><h2>{t('gong.title')}</h2><p role="status">{says}</p>{!aboard && !step1 && <Needle />}{ride && <RideLine />}{aboard && <button type="button" className="gc-open" aria-expanded={open} aria-controls="gc-stops" aria-label={`${t('gong.where')} ${name(goal)}`} onClick={() => unfold(!open)}>{open ? t('gong.where') : name(goal)}</button>}</header>
      {step1 && !ride && <StepOn />}
      <div className="gc-list" ref={box}><div ref={list} id="gc-stops" className="gc-stops" role="radiogroup" aria-label={t('gong.stops')} onKeyDown={step}>
        <span className="gc-post" aria-hidden="true" />
        <div className="gc-run gc-run--crown"><p className="gc-stop"><i aria-hidden="true" /><span>{name('crown')}</span></p><small>{t('gong.crown')}</small></div>
        {RUNS.map((run) => (
          <div key={run.ids[0]} className="gc-run" data-shut={!run.open || undefined}>
            {run.ids.map((id) => { const here = (aboard ? at === id && still : floor === id), chosen = goal === id && (!free || goal !== at); return (
              <button key={id} type="button" className="gc-stop" role="radio" aria-checked={chosen} aria-disabled={!run.open || !aboard || undefined} tabIndex={run.open && aboard && (chosen || (!goal && here)) ? 0 : -1} data-stop={id} data-here={here || undefined} data-goal={chosen || undefined}
                aria-label={!run.open ? t('map.shutAt', { room: name(id) }) : here ? t('map.hereAt', { room: name(id) }) : name(id)} onClick={() => { const q = look(); if (run.open && (!taken || ride?.step === 'ride') && q.place === 'aboard' && (q.at !== q.last || q.state === 'moving' || id !== q.at)) ask(id) /* what the card shows may be a tenth of a second old: the gong itself is asked */ }}><i aria-hidden="true" /><span>{name(id)}</span></button>) })}
            {!run.open && <small aria-hidden="true">{t('map.shut')}</small>}
          </div>
        ))}
        <span ref={disc} className="gc-disc" aria-hidden="true" />
      </div></div>
      {hit()}
      <GongVoice />
      <label className="gc-fade"><input type="checkbox" role="switch" checked={fade} onChange={(e) => setPrefs({ fade: e.target.checked })} /><span aria-hidden="true" /><span>{t('gong.fade')}</span></label>
    </section></>
  )
}
export function GongCard() { const now = useNow(); return now.place ? <Card now={now} /> : <Compass /> }
export function GongSwitch() { const p = usePrefs(), { t } = useT(); return <Toggle id="fade" on={fades(p)} set={(fade: boolean) => setPrefs({ fade })} name={t('gong.fade')} note={t('gong.fade.note')} /> }
