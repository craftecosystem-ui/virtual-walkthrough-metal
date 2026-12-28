'use client'
/** Pour: a small cow bell, from a thread of wax to its first ring. */
import { useCallback, useEffect, useState, type KeyboardEvent as Stroke, type MouseEvent as Click, type PointerEvent as Press } from 'react'
import { best, score } from '../kit'
import { Steady, Table, useScene, useWords, type GameProps } from '../ui'
import { fresh, judge, marks, STEPS, type Heat, type Step } from './rules'
import { PourScene, type View } from './scene'
import { section, type Section } from './shapes'
import { sayPour, type PourKey, type Said } from './words'

type Source = readonly [name: string, page: string]
const ACM: Source = ['Asian Civilisations Museum, Singapore: Cow bells', 'https://www.roots.gov.sg/Collection-Landing/listing/1073713'], CSJMU: Source = ['CSJM University, Kanpur: Traditional Dhokra Artifacts Casting Technique', 'https://gyansanchay.csjmu.ac.in/wp-content/uploads/2023/11/Traditional-Dhokra-Artifacts-Casting-Technique.pdf'], HOLTZ: Source = ['Charles Holtzapffel, Turning and Mechanical Manipulation: Filling the Moulds', 'https://chestofbooks.com/home-improvement/workshop/Turning-Mechanical/Section-VI-Filling-The-Moulds.html'], TFG: Source = ['The Federal Group USA: Casting Defects', 'https://www.tfgusa.com/casting-defects/'], MODAL: Source = ['The Modal Shop: Effect of Crack Size', 'https://www.modalshop.com/docs/themodalshoplibraries/white-papers/effect-of-crack-size-ndt-white-paper-(md-0280).pdf']
/** What each step teaches, and the page it was read on (sources.md has the words of the page). */
export const FACTS: Record<Step, readonly [PourKey, Source]> = { wax: ['pour.fact.wax', ACM], vents: ['pour.fact.wax', ACM], clay: ['pour.fact.clay', CSJMU], fire: ['pour.fact.fire', CSJMU], melt: ['pour.fact.melt', HOLTZ], pour: ['pour.fact.pour', TFG], break: ['pour.fact.break', CSJMU], cut: ['pour.fact.break', CSJMU], ring: ['pour.fact.ring', MODAL] }
/** The colour of the dot beside the words, one of those that Strike has. */
const DOT: Record<Heat, string> = { solid: 'dull', thick: 'orange', ready: 'yellow', flare: 'white' }
const GOOD = section(fresh(), false).good
/** The bell cut through as it is now, over the faint line of a good wall. It stands on its head when the bell does. */
const Cut = ({ s, up, metal, label }: { s: Section; up: boolean; metal: boolean; label: string }) => (
  <figure className="gk-shape"><svg viewBox="-86 -88 172 92" role="img" aria-label={label}><g style={{ opacity: 1 }} transform={up ? 'translate(0 -84) scale(1 -1)' : undefined}><g><path d={GOOD} /></g><g data-now><path d={s.core} style={{ fill: '#c9ad8b', stroke: 'none' }} /><path d={s.wall} style={metal ? { fill: '#b3832f', stroke: '#6d4b17' } : { fill: '#8a4f18', stroke: '#5b310c' }} />{s.seams && <path d={s.seams} style={{ stroke: '#2a1a0c', strokeWidth: 1.6 }} />}{s.dots.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" style={{ fill: '#f6efe2' }} />)}</g></g></svg><figcaption>{label}</figcaption></figure>
)
export default function Pour({ onDone }: GameProps) {
  const { w, g } = useWords(), [own, setOwn] = useState<{ lang: string; words: Partial<Said> | null }>({ lang: 'en', words: null }), t = sayPour(w.lang, own.lang === w.lang ? own.words : null)
  useEffect(() => { let on = true; if (w.lang !== 'en') void import('./said').then((m) => { if (on) setOwn({ lang: w.lang, words: m.SAID[w.lang] ?? null }) }, () => {}); return () => { on = false } }, [w.lang])
  const { host, scene, trouble, again } = useScene((h) => new PourScene(h, t('pour.canvas'))), [s, setS] = useState<View | null>(null), [ease, setEase] = useState(false), [top, setTop] = useState<number>(), label = t('pour.canvas')
  useEffect(() => { if (!scene) return; const f = () => setS(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { if (scene) scene.ease = ease }, [scene, ease])
  useEffect(() => { scene?.stage.canvas.setAttribute('aria-label', label) }, [scene, label])
  useEffect(() => { const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') scene?.work(false) }, away = () => scene?.work(false); window.addEventListener('keyup', up, true); window.addEventListener('blur', away); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', away) } }, [scene])
  const done = !!s?.done && !s.busy, sum = done && scene ? marks(scene.bell.q) : 0, found = done && scene ? judge(scene.bell.q) : []
  useEffect(() => { if (done) { setTop(best().pour); score('pour', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase(), pour = scene.step === 'pour'
    if (k === ' ' || k === 'spacebar') { if (['vents', 'break', 'ring'].includes(scene.step)) { if (!e.repeat) scene.once() } else if (pour) scene.tip(scene.tilt + 0.03); else scene.work(true) } else if (k === 'arrowup') { if (pour) scene.tip(scene.tilt - 0.03); else scene.nudge(-0.035) } else if (k === 'arrowdown') { if (pour) scene.tip(scene.tilt + 0.03); else scene.nudge(0.035) } else if (k === 'arrowleft') { if (pour) scene.tip(scene.tilt - 0.03); else scene.turn(-10) } else if (k === 'arrowright') { if (pour) scene.tip(scene.tilt + 0.03); else scene.turn(10) } else if (k === 'x' && scene.step === 'wax') { if (!e.repeat) scene.scrape() } else if (k === 'n') { if (!e.repeat) scene.next() } else return false
    return true
  }, [scene])
  const step = s?.step ?? 'wax', n = STEPS.indexOf(step), hold = (on: boolean) => scene?.work(on), fact = FACTS[step]
  const press = { onPointerDown: (e: Press<HTMLButtonElement>) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true) }, onPointerUp: () => hold(false), onPointerCancel: () => hold(false), onKeyDown: (e: Stroke) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true) } }, onKeyUp: (e: Stroke) => { if (e.key === ' ' || e.key === 'Enter') hold(false) }, onClick: (e: Click) => { if (e.detail === 0) { hold(true); setTimeout(() => hold(false), 1400) } } }
  const Hold = ({ k }: { k: string }) => <button type="button" className="st-btn st-btn--lit gk-blow" disabled={!s || s.busy} {...press}>{k}</button>
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={<span lang={t.lang}>{t(`pour.how.${step}`)}</span>}
      foot={s && !s.done && <button type="button" className={`st-btn${s.enough ? ' st-btn--lit' : ''}`} disabled={!s.enough || s.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={s && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p><h4 lang={t.lang}>{t(step === 'ring' ? 'pour.end' : `pour.step.${step}`)}</h4>{!s.done && step !== 'vents' && <div className="gm-meter" role="progressbar" aria-label={t(`pour.how.${step}`)} aria-valuenow={Math.round(s.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${s.far})` }} /></div>}</div>
        {(step === 'melt' || step === 'pour') && <div role="status" className="gk-say" lang={t.lang}>{step === 'melt' ? <p className="gk-heat" data-glow={DOT[s.heat]}><i aria-hidden="true" /><Steady all={(Object.keys(DOT) as (keyof typeof DOT)[]).map((k) => t(`pour.${k}`))}>{t(`pour.${s.heat}`)}</Steady></p> : !s.over && <p className="gk-heat" data-glow={s.stream === 'steady' ? 'yellow' : s.stream === 'none' ? 'black' : 'red'}><i aria-hidden="true" /><Steady all={(['none', 'slow', 'steady', 'fast'] as const).map((k) => t(`pour.${k}`))}>{t(`pour.${s.stream}`)}</Steady></p>}</div>}
        {!s.done && <div className="gm-row gk-do" lang={t.lang}>
          {step === 'wax' && <>{Hold({ k: t('pour.wind') })}<button type="button" className="st-btn" aria-pressed={s.off} onClick={() => scene?.scrape()}>{t('pour.off')}</button></>}
          {step === 'vents' && <button type="button" className="st-btn st-btn--lit" disabled={s.busy} onClick={() => scene?.setVent()}>{t('pour.vent')}</button>}
          {step === 'clay' && Hold({ k: t('pour.smear') })}{(step === 'fire' || step === 'melt') && Hold({ k: g('strike.blow') })}{step === 'cut' && Hold({ k: t('pour.saw') })}
          {step === 'break' && <button type="button" className="st-btn st-btn--lit" disabled={s.busy || s.enough} onClick={() => scene?.tap()}>{g('strike.hit')}</button>}
          {step === 'pour' && <label className="gm-range" style={{ flex: '1 1 100%' }}><span>{t('pour.tip')}</span><input type="range" min={0} max={100} step={1} value={Math.round(s.tilt * 100)} disabled={s.over} onChange={(e) => scene?.tip(+e.target.value / 100)} /></label>}
        </div>}
        <Cut s={s.shape} up={s.mouthUp} metal={s.metal} label={t('pour.shape')} />
        {(step === 'melt' || step === 'pour') && <label className="gk-ease"><input type="checkbox" checked={ease} onChange={(e) => setEase(e.target.checked)} /><span lang={t.lang}>{t('pour.ease')}</span></label>}
        <p className="gm-fact" lang={t.lang}>{t(fact[0])} <a href={fact[1][1]} target="_blank" rel="noreferrer"><span lang={g.lang}>{g('game.source')}</span>: <span lang="en">{fact[1][0]}</span></a></p>
      </>}>
      {done && scene && s && <div className="gm-card gk-end" role="status" lang={t.lang}><h3>{t('pour.end')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p><b>{t(s.whole ? 'pour.end.sings' : 'pour.end.clanks')}</b> {found.map((f) => t(`pour.${f}`)).join(' ')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{t('pour.fact.ring')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => scene.chime()}>{t('pour.ring')}</button>{!s.whole && <button type="button" className="st-btn" onClick={() => scene.remelt()}>{t('pour.remelt')}</button>}<button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
