'use client'
/** A bowl from one flat sheet: softened, raised over a stake, smoothed, cut level, cleaned, and filled with water. */
import { useCallback, useEffect, useState } from 'react'
import { best, score } from '../kit'
import { Table, useScene, useWords, type GameProps } from '../ui'
import { cool, course, fresh, holds, judge, marks, planish, raise, SPRINGY, STEPS, type Metal, type Step } from './rules'
import { YardScene, type View } from './scene'
import { Sheet } from './sheet'
import { useSay } from './say'
import type { RaiseKey } from './words'
import './raise.css'

const SLEFFEL = ['C. C. Sleffel, Working in Metals, 1911', 'https://www.gutenberg.org/ebooks/45004'] as const, ROSE = ['A. F. Rose, Copper Work, 1906', 'https://www.gutenberg.org/ebooks/41851'] as const, UNESCO = ['UNESCO, the craft of the Thatheras of Jandiala Guru', 'https://ich.unesco.org/en/RL/00845'] as const
/** What each step teaches, and where it was read (sources.md has the words of the page). */
export const FACTS: Record<Exclude<Step, 'show'>, readonly [RaiseKey, readonly [name: string, page: string]]> = { soften: ['raise.fact.soften', SLEFFEL], raise: ['raise.fact.raise', ROSE], planish: ['raise.fact.planish', ROSE], trim: ['raise.fact.trim', ROSE], clean: ['raise.fact.clean', UNESCO] }
/** A good bowl, made here by the same rules. */
const AIM = (() => { const b = fresh(), s = new Sheet(); for (let k = 0; k < 2; k++) { cool(b); course(b, raise) } cool(b); course(b, planish, 5); s.shape(b); const o = s.outline(b, 0); s.dispose(); return o })()
export default function Raise({ onDone }: GameProps) {
  const { g } = useWords(), r = useSay(), { host, scene, trouble, again } = useScene((h) => new YardScene(h, r('raise.canvas'))), [v, setV] = useState<View | null>(null), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { const off = () => { scene?.blow(false); scene?.hold(false) }, on = (e: KeyboardEvent) => (/^(Enter| |Spacebar)$/.test(e.key) && e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('button[data-hold]:enabled') : null), down = (e: KeyboardEvent) => { const h = on(e); if (!h) return; e.preventDefault(); if (e.repeat) return; if (h.dataset.hold === 'blow') scene?.blow(true); else scene?.hold(true) }, up = (e: KeyboardEvent) => { if (on(e)) { e.preventDefault(); off() } if (e.key === ' ' || e.key === 'Spacebar') off() }; window.addEventListener('keydown', down, true); window.addEventListener('keyup', up, true); window.addEventListener('blur', off); return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off) } }, [scene])
  const done = !!v?.done && !v.busy, found = done && scene ? judge(scene.b, scene.sheet.form) : [], tight = !!scene && holds(scene.b), sum = marks(found, tight)
  useEffect(() => { if (done) { setTop(best().raise); score('raise', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase()
    if (k === ' ' || k === 'spacebar') { if (e.repeat) return true; if (scene.place === 'fire') scene.blow(true); else if (scene.step === 'trim') scene.cut(); else scene.hold(true) } else if (k === 'enter') { if (!e.repeat) scene.carry() } else if (k === 'arrowup') scene.nudge(1); else if (k === 'arrowdown') scene.nudge(-1); else if (k === 'arrowleft') scene.turn(-1); else if (k === 'arrowright') scene.turn(1); else if (k === 'n') scene.next(); else return false
    return true
  }, [scene])
  const fire = !v || v.place === 'fire' || v.place === 'tub', stake = v?.place === 'stake', fact = v ? FACTS[v.step === 'show' ? 'clean' : fire ? 'soften' : v.step] : null
  /** A button that works as long as it is held, by finger, mouse or key. */
  const held = (f: (on: boolean) => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture?.(e.pointerId); f(true) }, onPointerUp: () => f(false), onPointerCancel: () => f(false), onClick: (e: React.MouseEvent) => { if (e.detail === 0) { f(true); setTimeout(() => f(false), 1600) } } })
  return (
    <Table host={host} scene={scene} untimed={r('raise.untimed')} keys={keys} trouble={trouble} again={again} how={fire ? r('raise.how.soften') : v.step === 'show' ? r('raise.show') : r(`raise.how.${v.step}`)}
      foot={v && !v.done && v.step !== 'soften' && <button type="button" className={`st-btn${v.enough ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={v && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: STEPS.indexOf(v.step) + 1, all: STEPS.length })}</p><h4>{r(`raise.${v.step}`)}</h4>{!v.done && <div className="gm-meter" role="progressbar" aria-label={r(`raise.${v.step}`)} aria-valuenow={Math.round(v.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.far})` }} /></div>}</div>
        {!v.done && <div className="gm-row gk-do">
          {v.place === 'fire' ? <><button type="button" className="st-btn gr-hold" data-hold="blow" aria-pressed={v.blowing} disabled={v.busy} {...held((on) => scene?.blow(on))}>{g('strike.blow')}</button><button type="button" className={`st-btn${v.glow !== 'cold' ? ' st-btn--lit' : ''}`} disabled={v.busy} onClick={() => scene?.carry()}>{r('raise.quench')}</button></>
            : stake ? <><button type="button" className="st-btn st-btn--lit gr-hold" data-hold="work" disabled={v.busy} {...held((on) => scene?.hold(on))}>{r('raise.hammer')}</button><button type="button" className="st-btn" disabled={v.busy} onClick={() => scene?.carry()}>{g('strike.back')}</button></>
              : v.step === 'trim' ? <button type="button" className={`st-btn${v.enough ? '' : ' st-btn--lit'}`} disabled={v.busy || v.cutting} onClick={() => scene?.cut()}>{r('raise.cut')}</button>
                : v.step === 'clean' && <button type="button" className="st-btn st-btn--lit gr-hold" data-hold="work" disabled={v.busy} {...held((on) => scene?.hold(on))}>{r('raise.rub')}</button>}
        </div>}
        {v.step === 'soften' && <div className="gm-choice">{(['copper', 'brass'] as Metal[]).map((m) => <button key={m} type="button" aria-pressed={v.metal === m} disabled={v.place !== 'fire' || (scene?.b.heat[0] ?? 0) > 90} onClick={() => scene?.choose(m)}>{r(`raise.${m}`)}</button>)}</div>}
        {fire && <p role="status" className="gr-glow" data-glow={v.glow}><i aria-hidden="true" />{r(`raise.glow.${v.glow}`)}</p>}
        {stake && <div className="gr-now"><svg viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="15" /><circle cx="19" cy="19" r="15" pathLength="100" strokeDasharray={`${v.around * 100} 100`} transform="rotate(-90 19 19)" /></svg><p role="status">{v.said ? r(`raise.said.${v.said}`) : v.enough ? g('strike.enough') : ''}</p></div>}
        {stake && <div className="gr-spring" data-high={v.spring > SPRINGY - 0.06 || undefined}><span className="gm-soft">{r('raise.spring')}</span><div className="gm-meter" role="meter" aria-label={r('raise.spring')} aria-valuenow={Math.round(v.spring * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.spring})` }} /></div></div>}
        <figure className="gr-shape"><svg viewBox="-90 -66 180 70" role="img" aria-label={r('raise.shape')}><path d={AIM} /><path d={v.outline} />{v.step === 'trim' && <line x1="-88" x2="88" y1={-v.line} y2={-v.line} />}</svg><figcaption>{r('raise.shape')}</figcaption></figure>
        <p className="gm-soft gm-num">{g('strike.tally', { heats: v.tally.heats, blows: v.tally.blows })}</p>
        {fact && <p className="gm-fact">{r(fact[0])} <a href={fact[1][1]} target="_blank" rel="noreferrer">{g('game.source')}: <span lang="en">{fact[1][0]}</span></a></p>}
      </>}>
      {done && scene && <div className="gm-card gk-end" role="status"><h3>{r('raise.show')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p><b>{r(tight ? 'raise.holds' : 'raise.leaks')}</b> {found.length ? found.map((f) => r(`raise.find.${f}`)).join(' ') : r('raise.find.good')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{r('raise.fact.clean')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
