'use client'
/** Coin: a blank of copper, trimmed, softened and struck between two dies. */
import { useCallback, useEffect, useState, type KeyboardEvent as Stroke, type MouseEvent as Click, type PointerEvent as Press, type ReactNode } from 'react'
import { best, score } from '../kit'
import { Steady, Table, useScene, useWords, type GameProps } from '../ui'
import { DESIGNS, DIE, judge, marks, STEPS, type Heat, type Step } from './rules'
import { CoinScene, type View } from './scene'
import { sayCoin, type CoinKey, type Said } from './words'

type Source = readonly [name: string, page: string]
const AIN: Source = ['Abu’l-Fazl, Ain-i-Akbari, translated by H. Blochmann: The Workmen of the Mint', 'https://franpritchett.com/00litlinks/abulfazl/ain_1_1_07.html'], OSLO: Source = ['University of Oslo: Viking and Medieval Coin Production', 'https://www.dokpro.uio.no/umk_eng/produksj/vik_mid.html'], HARDEN: Source = ['Wikipedia: Work hardening', 'https://en.wikipedia.org/wiki/Work_hardening'], ANNEAL: Source = ['Wikipedia: Annealing', 'https://en.wikipedia.org/wiki/Annealing_(materials_science)'], LAW: Source = ['Lawrence University, Buerger Collection: Ancient Coin Production', 'http://www2.lawrence.edu/dept/art/BUERGER/ESSAYS/PRODUCTION7.HTML'], LAW6: Source = ['Lawrence University, Buerger Collection: The Dies', 'http://www2.lawrence.edu/dept/art/BUERGER/ESSAYS/PRODUCTION6.HTML']
/** What each step teaches, and the pages it was read on (sources.md has the words of the page). */
export const FACTS: Record<Step, readonly [CoinKey, ...Source[]]> = { trim: ['coin.fact.trim', AIN], heat: ['coin.fact.heat', HARDEN, OSLO], cool: ['coin.fact.cool', ANNEAL], set: ['coin.fact.set', LAW], strike: ['coin.fact.strike', AIN], look: ['coin.fact.look', LAW6] }
const DOT: Record<Heat, string> = { cold: 'black', warm: 'dull', ready: 'red', hot: 'yellow' }
/** The balance as a small drawing: the blank hangs on the right. */
const Balance = ({ tilt, label }: { tilt: number; label: string }) => { const y = Math.sin(tilt) * 52, x = Math.cos(tilt) * 52, arm = (m: number) => <g key={m} style={{ opacity: 1 }} transform={`translate(${m * x} ${m * y})`}><path d="M0 0L-15 34M0 0L15 34" style={{ fill: 'none', strokeWidth: 0.9 }} /><path d="M-18 34H18Q12 42 0 42Q-12 42 -18 34Z" style={{ fill: '#b3832f' }} />{m > 0 ? <rect x="-11" y="30.6" width="22" height="3.2" rx="1" style={{ fill: '#b5623d' }} /> : <rect x="-6" y="24" width="12" height="10" rx="1.4" style={{ fill: '#8f6a2a' }} />}</g>; return <figure className="gk-shape"><svg viewBox="-86 -24 172 80" role="img" aria-label={label}><g data-now><path d="M0 -6V52M-20 52H20" style={{ fill: 'none', strokeWidth: 2.4 }} /><path d={`M${-x} ${-y}L${x} ${y}`} style={{ fill: 'none', strokeWidth: 2.4 }} />{[-1, 1].map(arm)}</g></svg></figure> }
/** The die from above with the blank on it. */
const Above = ({ s, label }: { s: View; label: string }) => <figure className="gk-shape"><svg viewBox="-30 -15.5 60 31" role="img" aria-label={label}><g data-now><circle r="14.6" style={{ fill: '#cfc8bd', stroke: '#8d857a', strokeWidth: 0.3 }} /><circle r={DIE - 0.9} style={{ fill: '#a69d91' }} /><path d={s.outline} style={{ fill: '#b5623d', fillOpacity: 0.72, stroke: '#5f2b16', strokeWidth: 0.4, strokeDasharray: '1.4 .8' }} /></g></svg><figcaption>{label}</figcaption></figure>
/** A level: the dot stands in the ring when the die is upright. */
const Level = ({ s, label, children }: { s: View; label: string; children: ReactNode }) => <figure className="gk-shape" style={{ maxWidth: 'none' }}><div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><svg viewBox="-13.5 -13.5 27 27" role="img" aria-label={label} className="gk-dial"><g data-now><circle r="13" style={{ fill: '#e6ded1', stroke: '#8d857a', strokeWidth: 0.4 }} /><circle r="3.6" style={{ fill: 'none', stroke: '#8a3320', strokeWidth: 0.5 }} /><circle cx={s.lx * 10.5} cy={-s.ly * 10.5} r="2.1" style={{ fill: s.straight ? '#4d7a3a' : '#8a3320' }} /></g></svg>{children}</div><figcaption>{label}</figcaption></figure>

export default function Coin({ onDone }: GameProps) {
  const { w, g } = useWords(), [own, setOwn] = useState<{ lang: string; words: Partial<Said> | null }>({ lang: 'en', words: null }), t = sayCoin(w.lang, own.lang === w.lang ? own.words : null)
  useEffect(() => { let on = true; if (w.lang !== 'en') void import('./said').then((m) => { if (on) setOwn({ lang: w.lang, words: m.SAID[w.lang] ?? null }) }, () => {}); return () => { on = false } }, [w.lang])
  const { host, scene, trouble, again } = useScene((h) => new CoinScene(h, t('coin.canvas'))), [s, setS] = useState<View | null>(null), [ease, setEase] = useState(false), [top, setTop] = useState<number>(), label = t('coin.canvas')
  useEffect(() => { if (!scene) return; const f = () => setS(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { if (scene) scene.ease = ease }, [scene, ease])
  useEffect(() => { scene?.stage.canvas.setAttribute('aria-label', label) }, [scene, label])
  useEffect(() => { const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') scene?.work(false) }, away = () => scene?.work(false); window.addEventListener('keyup', up, true); window.addEventListener('blur', away); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', away) } }, [scene])
  const done = !!s?.done && !s.busy, sum = done && scene ? marks(scene.coin.q) : 0, found = done && scene ? judge(scene.coin.q) : []
  useEffect(() => { if (done) { setTop(best().coin); score('coin', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase()
    if (k === ' ' || k === 'spacebar') { if (scene.step === 'cool' || scene.step === 'look') { if (!e.repeat) scene.once() } else if (scene.step === 'set') return false; else if (!e.repeat) scene.work(true) } else if (k === 'arrowup') scene.arrow(0, 1); else if (k === 'arrowdown') scene.arrow(0, -1); else if (k === 'arrowleft') scene.arrow(-1, 0); else if (k === 'arrowright') scene.arrow(1, 0); else if (k === 'n') { if (!e.repeat) scene.next() } else return false
    return true
  }, [scene])
  const step = s?.step ?? 'trim', n = STEPS.indexOf(step), hold = (on: boolean) => scene?.work(on), [fact, ...pages] = FACTS[step]
  const press = { onPointerDown: (e: Press<HTMLButtonElement>) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true) }, onPointerUp: () => hold(false), onPointerCancel: () => hold(false), onKeyDown: (e: Stroke) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hold(true) } }, onKeyUp: (e: Stroke) => { if (e.key === ' ' || e.key === 'Enter') hold(false) }, onClick: (e: Click) => { if (e.detail === 0) { hold(true); setTimeout(() => hold(false), 1150) } } }
  const Hold = ({ k }: { k: string }) => <button type="button" className="st-btn st-btn--lit gk-blow" disabled={!s || s.busy || s.full} {...press}>{k}</button>
  const say = (glow: string, k: CoinKey, all: CoinKey[], low = false) => <div role="status" className="gk-say" style={low ? { minHeight: 0 } : undefined} lang={t.lang}><p className="gk-heat" data-glow={glow}><i aria-hidden="true" /><Steady all={all.map((a) => t(a))}>{t(k)}</Steady></p></div>
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={<span lang={t.lang}>{t(step === 'trim' && s && s.weight !== 'heavy' ? `coin.${s.weight}` : `coin.how.${step}`)}</span>} hows={step === 'trim' ? (['coin.how.trim', 'coin.right', 'coin.light'] as const).map((k) => <span key={k} lang={t.lang}>{t(k)}</span>) : undefined}
      foot={s && !s.done && <button type="button" className={`st-btn${s.enough ? ' st-btn--lit' : ''}`} disabled={!s.enough || s.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={s && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p>{step === 'cool' ? <h4>{g('strike.cool')}</h4> : <h4 lang={t.lang}>{t(step === 'look' ? 'coin.end' : `coin.step.${step}`)}</h4>}{(step === 'heat' || step === 'strike') && <div className="gm-meter" role="progressbar" aria-label={t(step === 'heat' ? 'coin.how.heat' : 'coin.lift')} aria-valuenow={Math.round(s.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${s.far})` }} /></div>}</div>
        {step === 'trim' && say(s.weight === 'right' ? 'yellow' : 'red', `coin.${s.weight}`, ['coin.heavy', 'coin.right', 'coin.light'])}{step === 'heat' && say(DOT[s.heat], `coin.${s.heat}`, ['coin.cold', 'coin.warm', 'coin.ready', 'coin.hot'])}{step === 'strike' && <Level s={s} label={t('coin.level')}>{say(s.straight ? 'yellow' : 'red', s.straight ? 'coin.straight' : 'coin.leans', ['coin.straight', 'coin.leans'], true)}</Level>}
        {!s.done && <div className="gm-row gk-do" lang={t.lang}>
          {step === 'trim' && <>{Hold({ k: t('coin.cut') })}<button type="button" className="st-btn" disabled={s.busy} onClick={() => scene?.again()}>{t('coin.other')}</button></>}
          {step === 'heat' && Hold({ k: g('strike.blow') })}{step === 'strike' && Hold({ k: t('coin.lift') })}
          {step === 'cool' && <button type="button" className="st-btn st-btn--lit" disabled={s.busy || s.enough} onClick={() => scene?.dip()}>{t('coin.dip')}</button>}
          {step === 'set' && DESIGNS.map((d) => <button key={d} type="button" className="st-btn" aria-pressed={s.design === d} onClick={() => scene?.choose(d)}>{t(`coin.${d}`)}</button>)}
        </div>}
        {step === 'trim' && <Balance tilt={s.tilt} label={t(`coin.${s.weight}`)} />}{step === 'set' && <Above s={s} label={t('coin.above')} />}
        {step === 'strike' && <label className="gk-ease"><input type="checkbox" checked={ease} onChange={(e) => setEase(e.target.checked)} /><span lang={t.lang}>{t('coin.ease')}</span></label>}
        <p className="gm-fact" lang={t.lang}>{t(fact)}{pages.map(([name, page]) => <span key={page}> <a href={page} target="_blank" rel="noreferrer"><span lang={g.lang}>{g('game.source')}</span>: <span lang="en">{name}</span></a></span>)}</p>
      </>}>
      {done && scene && s && <div className="gm-card gk-end" role="status" lang={t.lang}><h3>{t('coin.end')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p>{found.map((f) => t(`coin.${f}`)).join(' ')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{t('coin.fact.look')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => scene.flip()}>{t('coin.flip')}</button><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
