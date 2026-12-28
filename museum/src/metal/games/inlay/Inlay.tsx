'use client'
/** The black lid: silver let into a dark metal, after the way of Bidar. */
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { fill as put, type Lang, type Vars } from '../../i18n/core'
import { best, score } from '../kit'
import { Steady, Table, useScene, useWords, type GameProps } from '../ui'
import { DEEP, HOLDS, STEPS, type Step } from './rules'
import { BenchScene, PACES, type View } from './scene'
import { INLAY_WORDS, type InlayKey, type InlayWords } from './words'
import './inlay.css'

const VARMA = ['Akshay Kumar Varma, Bidriware, IIT Madras', 'https://acr.iitm.ac.in/wp-content/uploads/2018/08/AkshayKumar-Varma-MM13B006.pdf'] as const, ASIA = ['Asia InCH, Bidri: Inlay on Metal of Karnataka', 'https://www.asiainch.org/craft/bidri-inlay-on-metal-of-karnataka/'] as const
/** What each step teaches, and where it was read (sources.md has the words of the pages). */
export const FACTS: Record<Step, readonly [name: string, page: string]> = { dark: VARMA, cut: ASIA, lay: ASIA, tap: VARMA, file: ASIA, paste: VARMA, oil: VARMA, shut: ASIA }
/** The game's own words in the visitor's language. They come with the game. */
function useOwn(lang: Lang) {
  const [own, set] = useState<{ lang: Lang; words: InlayWords } | null>(null)
  useEffect(() => { let on = true; if (lang !== 'en') import('./said').then((m) => { const words = m.INLAY_SAID[lang]; if (on && words) set({ lang, words }) }, () => {}); return () => { on = false } }, [lang])
  const mine = own?.lang === lang ? own.words : null; return Object.assign((k: InlayKey, vars?: Vars) => (mine ? put(mine[k], vars, lang) : put(INLAY_WORDS[k], vars, 'en')), { lang: mine ? lang : ('en' as Lang) })
}
/** What can be said in a step: it keeps its room, so that the bench does not move while the hand works. */
const CAN: Partial<Record<Step, 'shallow' | 'lifts' | 'torn' | 'white' | 'black'>> = { cut: 'shallow', tap: 'lifts', file: 'torn', paste: 'white', oil: 'black' }
export default function Inlay({ onDone }: GameProps) {
  const { w, g } = useWords(), o = useOwn(w.lang), { host, scene, trouble, again } = useScene((h) => new BenchScene(h, o('inlay.canvas'))), [v, setV] = useState<View | null>(null), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { scene?.stage.canvas.setAttribute('aria-label', o('inlay.canvas')) }, [scene, o.lang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const off = () => scene?.hold(false), up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') off() }; window.addEventListener('keyup', up, true); window.addEventListener('blur', off); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off) } }, [scene])
  const done = !!v?.done, end = done && scene ? scene.result : null, sum = end?.marks ?? 0
  useEffect(() => { if (done) { setTop(best().inlay); score('inlay', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase()
    if (k === ' ' || k === 'spacebar') { if (!e.repeat) scene.hold(true, true) } else if (k === 'arrowup') scene.nudge(0, 1); else if (k === 'arrowdown') scene.nudge(0, -1); else if (k === 'arrowleft') scene.nudge(-1, 0); else if (k === 'arrowright') scene.nudge(1, 0)
    else if (e.repeat) return true; else if (k === '1' || k === '2' || k === '3') scene.take(PACES[+k - 1]); else if (k === 't') scene.takeOut(); else if (k === 'n') scene.next(); else return false
    return true
  }, [scene])
  const n = v ? STEPS.indexOf(v.step) : 0, s = v?.step ?? 'dark', fact = FACTS[s], hold = (on: boolean) => scene?.hold(on, true), warn = v?.said === 'lifts' || v?.said === 'shallow' || v?.said === 'torn', lit = !!v?.enough && !(s === 'tap' && v.sprung > 0) && v.said !== 'shallow'
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={<span lang={o.lang}>{o(`inlay.how.${s}`)}</span>}
      foot={v && s !== 'shut' && <button type="button" className={`st-btn${lit ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{s === 'paste' ? <span lang={o.lang}>{o('inlay.wash')}</span> : g('strike.next')}</button>}
      bench={v && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p><h4 lang={o.lang}>{o(`inlay.${s}`)}</h4>{s !== 'shut' && <div className="gm-meter" role="progressbar" aria-label={o(`inlay.${s}`)} aria-valuenow={Math.round(v.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.far})` }} /></div>}</div>
        {s === 'cut' && <div className="gi-deep" lang={o.lang}><p className="gm-soft">{o('inlay.depth')}</p><div className="gm-meter" role="meter" aria-label={o('inlay.depth')} aria-valuenow={Math.round(v.depth * 100)} aria-valuemin={0} aria-valuemax={100} style={{ '--holds': `${(HOLDS / DEEP) * 100}%` } as CSSProperties}><i style={{ transform: `scaleX(${v.depth})` }} /><b /></div></div>}
        {s !== 'shut' && <div className="gm-row gk-do"><button type="button" className="st-btn gk-blow" lang={o.lang} aria-pressed={v.holding} disabled={v.busy} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true) }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true) } }} onKeyUp={() => hold(false)} onClick={(e) => { if (e.detail === 0) { hold(true); setTimeout(() => hold(false), 1600) } }}>{o('inlay.self')}</button></div>}
        <p role="status" lang={o.lang} className={`gi-say${warn ? ' gi-warn' : ''}`}>{CAN[s] && <Steady all={[o(`inlay.said.${CAN[s]}`)]}>{v.said ? o(`inlay.said.${v.said}`) : ''}</Steady>}</p>
        {s === 'tap' && v.sprung > 0 && <div className="gm-row"><button type="button" className="st-btn st-btn--lit" lang={o.lang} onClick={() => scene?.takeOut()}>{o('inlay.out')}</button></div>}
        {(s === 'cut' || s === 'tap') && <div className="gi-pace" role="group" aria-label={o('inlay.pace')} lang={o.lang}>{PACES.map((p) => <button key={p} type="button" aria-pressed={v.pace === p} onClick={() => scene?.take(p)}>{o(`inlay.${p}`)}</button>)}</div>}
        <p className="gm-fact" lang={o.lang}>{o(`inlay.fact.${s}`)} <a href={fact[1]} target="_blank" rel="noreferrer">{g('game.source')}: <span lang="en">{fact[0]}</span></a></p>
      </>}>
      {end && scene && <div className="gm-card gk-end" role="status" lang={o.lang}><h3>{o('inlay.end')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p><b>{o(end.found.includes('line.whole') ? 'inlay.end.whole' : 'inlay.end.broken')}</b> {[end.found.includes('face.rough') && o('inlay.find.rough'), end.found.includes('black.pale') && o('inlay.find.pale')].filter(Boolean).join(' ')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{o('inlay.fact.shut')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
