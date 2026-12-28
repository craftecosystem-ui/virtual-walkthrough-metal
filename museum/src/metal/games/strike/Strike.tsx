'use client'
/** Strike: a plain iron hook, from the fire to the wall. */
import { useCallback, useEffect, useState } from 'react'
import { best, score } from '../kit'
import { Steady, Table, useScene, useWords, type GameProps } from '../ui'
import type { GameKey } from '../words'
import { Bar, type Outline } from './bar'
import { holds, judge, marks, model, STEPS, type Step } from './rules'
import { SmithScene, type View } from './scene'

const ABANA = ['Artist-Blacksmith’s Association of North America, Controlled Hand Forging', 'https://abana.org/education/controlled-hand-forging/'] as const, KANSAS = ['Kansas Historical Society, Blacksmithing', 'https://www.kansashistory.gov/kansapedia/blacksmithing/17872'] as const, HOOVER = ['National Park Service, the smithy at Herbert Hoover National Historic Site', 'https://www.nps.gov/articles/blacksmithing-herbert-hoover.htm'] as const, WIKI = ['Wikipedia, Blacksmith', 'https://en.wikipedia.org/wiki/Blacksmith'] as const
/** What each step teaches, and the page it was read on (sources.md has the words of the page). */
export const FACTS: Record<Step | 'fire', readonly [GameKey, readonly [name: string, page: string]]> = { fire: ['fact.fire', HOOVER], draw: ['fact.draw', ABANA], bend: ['fact.bend', ABANA], flatten: ['fact.flatten', KANSAS], punch: ['fact.punch', ABANA], cool: ['fact.cool', KANSAS], hang: ['fact.hang', WIKI] }
const AIM = (() => { const q = model(), b = new Bar(); b.shape(q); const o = b.outline(q); b.dispose(); return o })()
/** The iron as it is now, small, over a faint drawing of the hook it can become. */
const Shape = ({ now, label }: { now: Outline; label: string }) => <figure className="gk-shape"><svg viewBox="-4 -16 254 108" role="img" aria-label={label}>{[AIM, now].map((o, i) => <g key={i} data-now={i || undefined}><path d={o.above} />{o.hole && <circle cx={o.hole[0]} r="4.4" data-through={o.hole[1] >= 1 || undefined} />}<path d={o.beside} transform="translate(0 34)" /></g>)}</svg><figcaption>{label}</figcaption></figure>
export default function Strike({ onDone }: GameProps) {
  const { g } = useWords(), { host, scene, trouble, again } = useScene((h) => new SmithScene(h, g('strike.canvas'))), [v, setV] = useState<View | null>(null), [ease, setEase] = useState(false), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { if (scene) scene.ease = ease }, [scene, ease])
  useEffect(() => { const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') scene?.blow(false) }, away = () => scene?.blow(false); window.addEventListener('keyup', up, true); window.addEventListener('blur', away); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', away) } }, [scene])
  const done = !!v?.done && !v.busy, found = done && scene ? judge(scene.iron.q, v.tally) : [], sum = marks(found)
  useEffect(() => { if (done) { setTop(best().strike); score('strike', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase(), far = scene.step === 'flatten' ? -1 : 1
    if (k === ' ' || k === 'spacebar') { if (scene.place === 'fire') scene.blow(true); else if (!e.repeat) scene.strike() } else if (k === 'enter') { if (!e.repeat) scene.carry() } else if (k === 'arrowleft') scene.nudge(3 * far * (scene.step === 'punch' ? -1 : 1)); else if (k === 'arrowright') scene.nudge(-3 * far * (scene.step === 'punch' ? -1 : 1)); else if (k === 't') scene.turn(); else if (k === 'n') scene.next(); else return false
    return true
  }, [scene])
  const n = v ? STEPS.indexOf(v.step) : 0, fire = v?.place === 'fire', anvil = v?.place === 'anvil', forging = !!v && n < 4, fact = FACTS[v ? (fire ? 'fire' : v.step) : 'fire'], hold = (on: boolean) => scene?.blow(on)
  // what asks the visitor to do something else stands over the tools, in the place of the heat, whose colour stays beside it; that place is always as high as the longest
  const can = fire ? ['burning'] as const : v?.step === 'punch' ? ['cold', 'over', 'done'] as const : ['cold', 'thin'] as const, told = can.find((k) => k === v?.said)
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={!v || fire ? g('strike.how.fire') : g(`strike.how.${v.step}`)}
      foot={v && !v.done && <button type="button" className={`st-btn${v.enough ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={v && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p><h4>{g(`strike.${v.step}`)}</h4>{forging && <div className="gm-meter" role="progressbar" aria-label={g(`strike.${v.step}`)} aria-valuenow={Math.round(v.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.far})` }} /></div>}</div>
        {forging && <div role="status" className="gk-say gk-told"><p className="gk-heat" data-glow={v.glow}><i aria-hidden="true" /><Steady all={[...(['black', 'dull', 'red', 'orange', 'yellow', 'white'] as const).map((k) => g(`strike.${k}`)), ...can.map((k) => g(`strike.said.${k}`))]}>{told ? g(`strike.said.${told}`) : g(`strike.${v.glow}`)}</Steady></p></div>}
        {forging && <div className="gm-row gk-do">
          {fire ? <><button type="button" className="st-btn gk-blow" aria-pressed={v.blowing} disabled={v.busy} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true) }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true) } }} onKeyUp={() => hold(false)} onClick={(e) => { if (e.detail === 0) { hold(true); setTimeout(() => hold(false), 1600) } }}>{g('strike.blow')}</button><button type="button" className={`st-btn${v.ready ? ' st-btn--lit' : ''}`} disabled={v.busy} onClick={() => scene?.carry()}>{g('strike.out')}</button></>
            : anvil && <><button type="button" className="st-btn st-btn--lit" disabled={v.busy} onClick={() => scene?.strike()}>{g('strike.hit')}</button>{v.step === 'draw' && <button type="button" className="st-btn" disabled={v.busy} aria-pressed={v.turned} onClick={() => scene?.turn()}>{g('strike.turn')}</button>}{v.step === 'punch' && <button type="button" className={`st-btn${v.over ? ' st-btn--lit' : ''}`} disabled={v.busy || !v.over} onClick={() => scene?.turn()}>{g('strike.over')}</button>}<button type="button" className="st-btn" disabled={v.busy} onClick={() => scene?.carry()}>{g('strike.back')}</button></>}
        </div>}
        {forging && <p role="status" className="gm-soft"><Steady all={[g('strike.said.good'), g('strike.said.stiff'), g('strike.enough')]}>{v.said && !told ? g(`strike.said.${v.said}`) : v.enough ? g('strike.enough') : ''}</Steady></p>}
        <Shape now={v.shape} label={g('strike.shape')} />
        {forging && <label className="gk-ease"><input type="checkbox" checked={ease} onChange={(e) => setEase(e.target.checked)} /><span>{g('strike.ease')}</span></label>}
        <p className="gm-fact">{g(fact[0])} <a href={fact[1][1]} target="_blank" rel="noreferrer">{g('game.source')}: <span lang="en">{fact[1][0]}</span></a></p>
        <p className="gm-soft gm-num">{g('strike.tally', { heats: v.tally.heats, blows: v.tally.blows })}</p>
      </>}>
      {done && scene && <div className="gm-card gk-end" role="status"><h3>{g('strike.end')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p><b>{holds(scene.iron.q) ? g('strike.end.holds') : g('strike.end.slips')}</b> {found.map((f) => g(`find.${f}`)).join(' ')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{g('fact.hang')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
