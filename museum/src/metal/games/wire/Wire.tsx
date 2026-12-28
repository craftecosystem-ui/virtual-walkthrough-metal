'use client'
/** Draw the wire: a rod of silver or gold through the holes of a drawplate, twisted, beaten flat, and wound into a small leaf. */
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { useT, type Lang } from '../../i18n'
import { best, score } from '../kit'
import { Steady, Table, useScene, useWords, type GameProps } from '../ui'
import { GOOD, HOLES, judge, lieOf, marks, ROD, STEPS, type Finding } from './rules'
import { WireScene, type View } from './scene'
import { sayIn, type Say, type WireKey, type WireWords } from './words'
import './wire.css'

const BREPOHL = ['Erhard Brepohl, The Theory and Practice of Goldsmithing, Drawing', 'https://www.ganoksin.com/article/metal-rolling-and-drawing/'] as const, WOODING = ['Gary Wooding, Making Wire and Tube', 'https://www.ganoksin.com/ftp/Making-wire-and-tube.pdf'] as const, VOLUME = ['Wikipedia, Wire drawing', 'https://en.wikipedia.org/wiki/Wire_drawing'] as const, HORNSTEIN = ['Leon Hornstein, Making a Filigree Wire', 'https://www.ganoksin.com/borisat/nenam/filigree1.htm'] as const, CUTTACK = ['Dastkari Haat Samiti, Tarakasi: The Making of Silver Filigree', 'https://artsandculture.google.com/story/1AVxVAl70Rj6LA'] as const
/** The words of this game in the visitor's language, as soon as they are there. */
function useSay(): Say {
  const { lang } = useT(), [own, set] = useState<{ lang: Lang; words: Partial<WireWords> | null }>()
  useEffect(() => { if (lang === 'en') return; let on = true; import('./said').then((m) => { if (on) set({ lang, words: m.saidIn(lang) }) }, () => {}); return () => { on = false } }, [lang])
  return sayIn(lang, own?.lang === lang ? own.words : null)
}
/** What each step teaches, and the page it was read on (sources.md has the words of the page). */
export const FACTS = { point: ['wire.fact.point', BREPOHL], draw: ['wire.fact.draw', BREPOHL], length: ['wire.fact.length', VOLUME], fire: ['wire.fact.fire', WOODING], twist: ['wire.fact.twist', HORNSTEIN], flatten: ['wire.fact.twist', HORNSTEIN], fill: ['wire.fact.leaf', CUTTACK], solder: ['wire.fact.leaf', CUTTACK] } as const satisfies Record<string, readonly [WireKey, readonly [name: string, page: string]]>
const FAULT: Partial<Record<Finding, WireKey>> = { 'thread.stout': 'wire.find.stout', 'snaps.some': 'wire.find.snaps', 'pull.stops': 'wire.find.stops', 'fire.melted': 'wire.find.melted', 'twist.loose': 'wire.find.twist', 'flat.uneven': 'wire.find.uneven', 'fill.loose': 'wire.find.loose', 'fill.crowded': 'wire.find.crowded' }
/** All that can stand on the line of the state at each place, how the wire feels and what has just happened: the longest keeps its room, so that the tools under it stay where the finger is. */
const CAN: Record<View['place'], WireKey[]> = { pin: ['wire.said.turn'], plate: ['wire.soft', 'wire.firm', 'wire.hard', 'wire.said.blunt', 'wire.said.snap', 'wire.said.frame'], coal: ['wire.red', 'wire.bright', 'wire.said.melted'], light: ['wire.said.melted'], twist: ['wire.soft', 'wire.firm', 'wire.hard', 'wire.said.broke'], block: [], pad: ['wire.said.loose', 'wire.said.crowded'] }
const SAYS = { turn: 'wire.said.turn', blunt: 'wire.said.blunt', snap: 'wire.said.snap', stuck: 'wire.said.snap', frame: 'wire.said.frame', melted: 'wire.said.melted', lost: 'wire.said.melted', broke: 'wire.said.broke', loose: 'wire.said.loose', crowded: 'wire.said.crowded' } as const satisfies Partial<Record<NonNullable<View['said']>, WireKey>>
const metres = (mm: number) => { const m = mm / 1000; return m < 1 ? Math.round(m * 100) / 100 : Math.round(m * 10) / 10 }
/** The thread at one fifth of its true length, laid to and fro, and its thickness beside that of the rod, both sixteen times as large. */
function Size({ v, label }: { v: View; label: string }) {
  let left = v.l / 5, d = 'M44 8', x = 44, y = 8, way = 1; while (left > 0.5 && y < 60) { const n = Math.min(left, way > 0 ? 286 - x : x - 44); x += n * way; d += `H${x.toFixed(1)}`; left -= n; if (left > 0.5) { y += 9; d += `V${y}`; left -= 9; way = -way } }
  return <figure className="gw-size" data-metal={v.metal}><svg viewBox="0 0 290 40" aria-hidden="true"><circle data-first cx="18" cy="20" r={ROD.d * 8} /><circle cx="18" cy="20" r={v.d * 8} /><path d={d} strokeWidth={Math.max(0.9, v.d * 1.9)} /></svg><figcaption className="gm-num" dir="auto">{label}</figcaption></figure>
}
/** A button that works as long as it is held, by finger, mouse or key; one short press of a screen reader holds it for a moment. */
function Hold({ scene, on, off, children, lit = true }: { scene: WireScene | null; on: boolean; off?: boolean; children: ReactNode; lit?: boolean }) {
  const h = (b: boolean) => scene?.hold(b)
  return <button type="button" className={`st-btn gw-hold${lit ? ' st-btn--lit' : ''}`} aria-pressed={on} disabled={off} onPointerDown={(e) => { if (e.button > 0) return; e.currentTarget.setPointerCapture?.(e.pointerId); h(true) }} onPointerUp={() => h(false)} onPointerCancel={() => h(false)} onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) h(true); if (e.key === ' ' || e.key === 'Enter') e.preventDefault() }} onKeyUp={() => h(false)} onBlur={() => h(false)} onClick={(e) => { if (e.detail === 0) { h(true); setTimeout(() => h(false), 1300) } }}>{children}</button>
}
/** A touch beside the holes, or between them, is meant for the nearest one. */
const beside = (e: MouseEvent<HTMLDivElement>) => {
  if (e.target !== e.currentTarget) return; let best = 1e9, near: HTMLButtonElement | null = null
  for (const b of e.currentTarget.querySelectorAll('button')) { const r = b.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (d < best) { best = d; near = b } }
  near?.click()
}
export default function Wire({ onDone }: GameProps) {
  const { g, w } = useWords(), s = useSay(), { host, scene, trouble, again } = useScene((h) => new WireScene(h, s('wire.canvas'))), [v, setV] = useState<View | null>(null), [ease, setEase] = useState(false), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { if (scene) scene.ease = ease }, [scene, ease])
  const label = s('wire.canvas'); useEffect(() => { scene?.stage.canvas.setAttribute('aria-label', label) }, [scene, label])
  useEffect(() => { const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') scene?.hold(false) }, away = () => scene?.hold(false); window.addEventListener('keyup', up, true); window.addEventListener('blur', away); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', away) } }, [scene])
  const done = !!v?.done && !v.busy, found = done && scene ? judge(scene.w, scene.tally, scene.twist, scene.flat, scene.fill) : [], sum = marks(found)
  useEffect(() => { if (done) { setTop(best().wire); score('wire', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase(), p = scene.place
    if (k === ' ' || k === 'spacebar') { if (!e.repeat) { if (p === 'pin' || p === 'block') scene.strike(); else scene.hold(true) } } else if (k === 'arrowleft' || k === 'arrowright') scene.nudge(k === 'arrowleft' ? -1 : 1); else if (e.repeat) return /^(t|w|p|f|enter|backspace|n)$/.test(k)
    else if (k === 't') scene.turn(); else if (k === 'w') scene.rub(); else if (k === 'p') scene.repoint(); else if (k === 'f') scene.toFire(); else if (k === 'enter') scene.water(); else if (k === 'backspace') scene.takeOut(); else if (k === 'n') scene.next(); else return false
    return true
  }, [scene])
  const n = v ? STEPS.indexOf(v.step) : 0, p = v?.place, fire = p === 'coal' && v?.step !== 'solder', wire = p === 'plate' || p === 'twist' || fire, drawn = v?.d === HOLES[HOLES.length - 1], blunt = v?.said === 'blunt' || v?.said === 'snap' || v?.said === 'stuck'
  const how: WireKey = !v ? 'wire.how.point' : fire ? 'wire.how.fire' : `wire.how.${v.step}`, fact = FACTS[!v ? 'point' : v.done ? 'length' : fire ? 'fire' : v.step === 'draw' && v.d < 1.5 && v.hole % 2 ? 'length' : v.step], size = v ? s('wire.size', { mm: Math.round(v.d * 100) / 100, m: metres(v.l) }) : ''
  const far = !v ? 0 : v.step === 'point' ? v.pointed : v.step === 'draw' ? (fire ? v.soft : (HOLES.indexOf(v.d as (typeof HOLES)[number]) + 1) / HOLES.length) : fire ? v.soft : v.step === 'twist' ? Math.min(1, v.twist) : v.step === 'flatten' ? v.flat : v.step === 'fill' ? v.fill.filter((f) => lieOf(f) === 'full').length / v.fill.length : v.joined / v.fill.length
  const heat = v && p === 'coal' ? (v.glow === 'bright' || v.glow === 'melting' ? 'bright' : v.glow === 'red' ? 'red' : v.glow === 'dark' ? 'dark' : null) : null, scale = 1.25
  const dot = !v ? null : p === 'coal' ? (fire || heat === 'bright' ? heat : null) : p === 'plate' || p === 'twist' ? v.feel : null
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={<span lang={s.lang}>{s(v?.done ? 'wire.end' : how)}</span>}
      foot={v && !v.done && <button type="button" className={`st-btn${v.enough ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={v && <>
        {v.done && <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: STEPS.length, all: STEPS.length })}</p></div>}
        {!v.done && <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p><h4 lang={s.lang}>{s(`wire.${v.step}`)}</h4><div className="gm-meter" role="progressbar" aria-label={s(`wire.${v.step}`)} aria-valuenow={Math.round(far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${far})` }} /></div></div>}
        {!v.done && CAN[v.place].length > 0 && <div role="status" className="gk-say" lang={s.lang}><p className="gw-feel" data-feel={dot ?? 'dark'}>{p !== 'pin' && p !== 'pad' && <i aria-hidden="true" style={dot ? undefined : { visibility: 'hidden' }} />}<Steady all={CAN[v.place].map((k) => s(k))}>{v.said && v.said in SAYS ? s(SAYS[v.said as keyof typeof SAYS]) : dot && dot !== 'dark' ? s(`wire.${dot}`) : ''}</Steady></p></div>}
        {p === 'plate' && <figure className="gw-pull" style={{ margin: 0 }}><div className="gw-field" role="meter" aria-label={s('wire.meter')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((v.pull / v.bears) * 100)}><span data-runs style={{ transform: `translateX(${(v.need / scale) * 100}%)` }} /><span data-breaks style={{ transform: `scaleX(${Math.max(0, 1 - v.bears / scale)})` }} /><span data-hand style={{ left: `${Math.min(1, v.pull / scale) * 100}%` }} /></div><figcaption lang={s.lang}>{s('wire.meter')}</figcaption></figure>}
        {!v.done && <div className="gm-row gw-do" lang={s.lang}>
          {p === 'pin' && <><button type="button" className="st-btn st-btn--lit gw-hold" disabled={v.busy || v.enough} onClick={() => scene?.strike()}>{s('wire.file')}</button><button type="button" lang={g.lang} className={`st-btn${v.said === 'turn' ? ' st-btn--lit' : ''}`} disabled={v.busy} onClick={() => scene?.turn()}>{g('strike.turn')}</button></>}
          {p === 'plate' && <><Hold scene={scene} on={v.holding} off={v.busy || blunt || drawn} lit={!drawn}>{s('wire.pull')}</Hold><button type="button" className={`st-btn${v.wax < 0.35 && !blunt ? ' st-btn--lit' : ''}`} disabled={v.busy || v.holding} onClick={() => scene?.rub()}>{s('wire.wax')}</button><button type="button" className={`st-btn${blunt ? ' st-btn--lit' : ''}`} disabled={v.busy || v.holding} onClick={() => scene?.repoint()}>{s('wire.repoint')}</button></>}
          {p === 'twist' && <Hold scene={scene} on={v.holding} off={v.busy}>{s('wire.turn')}</Hold>}
          {(p === 'plate' || p === 'twist') && <button type="button" className={`st-btn${v.feel === 'hard' ? ' st-btn--lit' : ''}`} disabled={v.busy || v.holding} onClick={() => scene?.toFire()}>{s('wire.fire')}</button>}
          {p === 'coal' && <Hold scene={scene} on={v.holding} off={v.busy} lit={v.soft < 1}>{s('wire.flame')}</Hold>}
          {fire && <button type="button" className={`st-btn${v.soft >= 1 ? ' st-btn--lit' : ''}`} disabled={v.busy} onClick={() => scene?.water()}>{s('wire.water')}</button>}
          {v.step === 'solder' && <button type="button" className={`st-btn${v.said === 'melted' ? ' st-btn--lit' : ''}`} disabled={v.busy || v.holding} onClick={() => scene?.mend()}>{s('wire.mend')}</button>}
          {p === 'block' && <button type="button" lang={g.lang} className="st-btn st-btn--lit gw-hold" disabled={v.busy} onClick={() => scene?.strike()}>{g('strike.hit')}</button>}
          {p === 'pad' && <><Hold scene={scene} on={v.holding} off={v.busy || lieOf(v.fill[v.cell]) === 'crowded'}>{s('wire.wind')}</Hold><button type="button" className={`st-btn${v.said === 'crowded' ? ' st-btn--lit' : ''}`} disabled={v.busy || v.fill[v.cell] === 0} onClick={() => scene?.takeOut()}>{s('wire.out')}</button></>}
        </div>}
        {p === 'plate' && <div className="gw-holes" role="group" aria-label={s('wire.draw')} onClick={beside}>{HOLES.map((h, k) => <button key={h} type="button" aria-pressed={k === v.hole} data-past={h >= v.d || undefined} disabled={v.busy || v.holding || h >= v.d} title={`${w.num(h)} mm`} onClick={() => scene?.choose(k)}>{w.num(k + 1)}</button>)}</div>}
        {(v.step === 'fill' || v.step === 'solder') && !v.done && <div className="gw-dots" aria-hidden="true">{v.fill.map((f, i) => <i key={i} data-lie={lieOf(f)} data-now={(p === 'pad' && i === v.cell) || undefined} />)}</div>}
        {p === 'pin' && scene?.untouched && <div className="gm-choice" lang={s.lang}>{(['silver', 'gold'] as const).map((m) => <button key={m} type="button" aria-pressed={v.metal === m} onClick={() => scene.choice(m)}>{s(`wire.${m}`)}</button>)}</div>}
        {(wire || p === 'pin' || v.done) && <Size v={v} label={size} />}
        {p === 'plate' && <label className="gk-ease" lang={s.lang}><input type="checkbox" checked={ease} onChange={(e) => setEase(e.target.checked)} /><span>{s('wire.ease')}</span></label>}
        <p className="gm-fact" lang={s.lang}>{s(fact[0])} <a href={fact[1][1]} target="_blank" rel="noreferrer"><span lang={g.lang}>{g('game.source')}</span>: <span lang="en">{fact[1][0]}</span></a></p>
      </>}>
      {done && scene && v && <div className="gm-card gk-end gw-end" role="status" ref={(e) => { if (e) scene.covered(e) }}><h3><span lang={s.lang} style={{ font: 'inherit', color: 'inherit' }}>{s('wire.end')}</span> <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p lang={s.lang}>{s('wire.end.text', { cm: ROD.l / 10, m: metres(v.l), mm: Math.round(v.d * 100) / 100 })} <b>{found.every((f) => GOOD.test(f)) ? s('wire.find.good') : found.map((f) => FAULT[f]).filter((k) => k !== undefined).map((k) => s(k)).join(' ')}</b></p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small" lang={s.lang}>{s('wire.fact.length')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
