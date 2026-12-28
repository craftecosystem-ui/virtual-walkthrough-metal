'use client'
/** A small copper plate: the drawing traced, raised from behind on a bed of pitch, sharpened from the front. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { best, score } from '../kit'
import { Table, useScene, useWords, type GameProps } from '../ui'
import { judge, points, STEPS, TOOLS, type Step } from './rules'
import type { Motif } from './motif'
import { BenchScene, type View } from './scene'
import { useSay } from './say'
import type { ChaseKey } from './words'
import './chase.css'

const GANOKSIN = ['Ganoksin, Ornamental Chasing and Repoussé', 'https://www.ganoksin.com/article/ornamental-chasing-and-repousse/'] as const
/** What each step teaches, and where it was read (sources.md has the words of the page). */
export const FACTS: Record<Exclude<Step, 'show'>, readonly [ChaseKey, readonly [name: string, page: string]]> = { line: ['chase.fact.line', GANOKSIN], raise: ['chase.fact.raise', GANOKSIN], chase: ['chase.fact.chase', GANOKSIN] }
/** The front of the sheet, small, drawn anew as the work goes on. */
function Front({ scene, view, label }: { scene: BenchScene; view: View; label: string }) {
  const c = useRef<HTMLCanvasElement>(null); useEffect(() => { const x = c.current?.getContext('2d'); if (x) scene.draw(x) }, [scene, view]); return <figure className="gc-front"><canvas ref={c} width={132} height={132} role="img" aria-label={label} /><figcaption>{label}</figcaption></figure>
}
/** On a phone, upright or on its side, the bench has little room: what changes under the hand stands in the picture, so that nobody has to scroll for it. In the document too it comes there, before the bench. */
const PHONE = '(max-width: 760px), (max-height: 520px)', small = () => matchMedia(PHONE).matches, onSmall = (f: () => void) => { const m = matchMedia(PHONE); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }
export default function Chase({ onDone }: GameProps) {
  const { g } = useWords(), phone = useSyncExternalStore(onSmall, small, () => false), r = useSay(), { host, scene, trouble, again } = useScene((h) => new BenchScene(h, r('chase.canvas'))), [v, setV] = useState<View | null>(null), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { const off = () => { scene?.warm(false); scene?.hold(false) }, on = (e: KeyboardEvent) => (/^(Enter| |Spacebar)$/.test(e.key) && e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('button[data-hold]:enabled') : null), down = (e: KeyboardEvent) => { const h = on(e); if (!h) return; e.preventDefault(); if (e.repeat) return; if (h.dataset.hold === 'warm') scene?.warm(true); else scene?.hold(true) }, up = (e: KeyboardEvent) => { if (on(e)) { e.preventDefault(); off() } if (e.key === ' ' || e.key === 'Spacebar') scene?.hold(false); if (e.code === 'KeyW') scene?.warm(false) }; window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', off); return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off) } }, [scene])
  const done = !!v?.done && !v.busy, found = done && scene ? judge(scene.s) : [], sum = points(found)
  useEffect(() => { if (done) { setTop(best().chase); score('chase', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase()
    if (k === ' ' || k === 'spacebar') { if (!e.repeat) scene.hold(true) } else if (e.code === 'KeyW') { if (!e.repeat) scene.warm(true) } else if (k === 'enter') { if (!e.repeat) scene.soften() } else if (k === 'arrowup') scene.nudge(0, 1); else if (k === 'arrowdown') scene.nudge(0, -1); else if (k === 'arrowleft') scene.nudge(-1, 0); else if (k === 'arrowright') scene.nudge(1, 0); else if (e.code === 'KeyN') scene.next(); else if (k === '1' || k === '2') { const t = TOOLS[scene.step][+k - 1]; if (t) scene.take(t) } else return false
    return true
  }, [scene])
  /** A button that works as long as it is held, by finger, mouse or key. */
  const held = (f: (on: boolean) => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture?.(e.pointerId); f(true) }, onPointerUp: () => f(false), onPointerCancel: () => f(false), onClick: (e: React.MouseEvent) => { if (e.detail === 0) { f(true); setTimeout(() => f(false), 1600) } } })
  const fact = v ? FACTS[v.step === 'show' ? 'line' : v.step] : null
  const now = v && !v.done && <div className="gc-now"><p className="gc-bed" data-bed={v.bed}><i aria-hidden="true" />{r(`chase.bed.${v.bed}`)}</p><p role="status">{v.said ? r(`chase.said.${v.said}`) : v.enough ? g('strike.enough') : ''}</p></div>
  const stiff = v && !v.done && <div className="gc-stiff" data-high={v.stiff > 0.55 || undefined}><span className="gm-soft">{r('chase.stiff')}</span><div className="gm-meter" role="meter" aria-label={r('chase.stiff')} aria-valuenow={Math.round(v.stiff * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.stiff})` }} /></div></div>
  const pick = v && (v.step === 'line' && !v.begun ? <div className="gm-choice">{(['flower', 'leaf'] as Motif[]).map((m) => <button key={m} type="button" aria-pressed={v.motif === m} onClick={() => scene?.choose(m)}>{r(`chase.${m}`)}</button>)}</div> : TOOLS[v.step].length > 1 && <div className="gm-choice">{TOOLS[v.step].map((t) => <button key={t} type="button" aria-pressed={v.tool === t} disabled={v.busy} onClick={() => scene?.take(t)}>{r(`chase.${t}`)}</button>)}</div>)
  return (
    <Table host={host} scene={scene} untimed={r('chase.untimed')} keys={keys} trouble={trouble} again={again} how={!v ? r('chase.how.line') : v.step === 'show' ? r('chase.front') : r(`chase.how.${v.step}`)}
      foot={v && !v.done && <button type="button" className={`st-btn${v.enough ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={v && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: STEPS.indexOf(v.step) + 1, all: STEPS.length })}</p>{!v.done && <h4>{r(`chase.${v.step}`)}</h4>}{!v.done && <div className="gm-meter" role="progressbar" aria-label={r(`chase.${v.step}`)} aria-valuenow={Math.round(v.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.far})` }} /></div>}</div>
        {!v.done && <div className="gm-row gk-do gc-do"><button type="button" className="st-btn st-btn--lit gc-hold" data-hold="tap" disabled={v.busy} {...held((on) => scene?.hold(on))}>{r('chase.tap')}</button><button type="button" className="st-btn gc-hold" data-hold="warm" aria-pressed={v.warming} disabled={v.busy} {...held((on) => scene?.warm(on))}>{r('chase.warm')}</button><button type="button" className="st-btn" disabled={v.busy} onClick={() => scene?.soften()}>{r('chase.soften')}</button></div>}
        {!phone && <>{pick}{now}{stiff}</>}
        {v.step === 'raise' && scene && <Front scene={scene} view={v} label={r('chase.front')} />}
        <p className="gm-soft gm-num">{g('strike.tally', { heats: v.tally.heats, blows: v.tally.taps })}</p>
        {fact && <p className="gm-fact">{r(fact[0])} <a href={fact[1][1]} target="_blank" rel="noreferrer">{g('game.source')}: <span lang="en">{fact[1][0]}</span></a></p>}
      </>}>
      {phone && now && <div className="gc-over">{now}{stiff}</div>}{phone && pick && <div className="gc-pick">{pick}</div>}
      {done && scene && <div className="gm-card gk-end" role="status"><h3>{r('chase.show')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p>{found.length ? found.map((f) => r(`chase.find.${f}`)).join(' ') : r('chase.find.good')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{r('chase.fact.line')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
