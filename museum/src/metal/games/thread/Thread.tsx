'use client'
/** The bowl of threads: wax laid round clay by the visitor's hand, and brass that keeps every thread. */
import { useCallback, useEffect, useState } from 'react'
import { fill as put, type Lang, type Vars } from '../../i18n/core'
import { best, score } from '../kit'
import { Table, useScene, useWords, type GameProps } from '../ui'
import { judge, lost, marks, STEPS, TOOLS, type Step, type Tool } from './rules'
import { YardScene, type View } from './scene'
import { THREAD_WORDS, type ThreadKey, type ThreadWords } from './words'
import './thread.css'

const BURT = ['Abigail Burt, Lost-Wax Casting, Churchill Fellowship 2016', 'https://media.churchillfellowship.org/documents/Burt_A_Report_2016_Final.pdf'] as const, KOCHHAR = ['Rajesh Kochhar, Dhokra: the Traditional Art of Metal Casting, 2011', 'http://www.chitrolekha.com/V1/n2/02_Dhokra_Bankura_Rajesh_kochhar.pdf'] as const, PENN = ['Penn Museum, Rice Measure', 'https://collections.penn.museum/collections/object/189647'] as const
/** What each step teaches, and where it was read (sources.md has the words of the pages). */
export const FACTS: Record<Step, readonly [name: string, page: string]> = { wind: BURT, draw: BURT, coat: KOCHHAR, fire: BURT, break: BURT, shine: BURT, fill: PENN }
const SIGNS: Record<Tool, string> = { thread: 'M4 18C14 4 26 24 40 8', rope: 'M4 9c6 0 6 8 12 8s6-8 12-8 6 8 12 8M4 17c6 0 6-8 12-8s6 8 12 8 6-8 12-8', wave: 'M3 18l7-11 7 11 7-11 7 11 7-11 3 5', coil: 'M22 13c1-2 4-1 4 2 0 4-7 4-8 0-1-6 6-9 10-6 6 5 3 13-5 13', bead: 'M7 13h.1M17 13h.1M27 13h.1M37 13h.1' }
/** The game's own words in the visitor's language. They come with the game. */
function useOwn(lang: Lang) {
  const [own, set] = useState<{ lang: Lang; words: ThreadWords } | null>(null)
  useEffect(() => { let on = true; if (lang !== 'en') import('./said').then((m) => { const words = m.THREAD_SAID[lang]; if (on && words) set({ lang, words }) }, () => {}); return () => { on = false } }, [lang])
  const mine = own?.lang === lang ? own.words : null; return Object.assign((k: ThreadKey, vars?: Vars) => (mine ? put(mine[k], vars, lang) : put(THREAD_WORDS[k], vars, 'en')), { lang: mine ? lang : ('en' as Lang) })
}
export default function Thread({ onDone }: GameProps) {
  const { w, g } = useWords(), o = useOwn(w.lang), { host, scene, trouble, again } = useScene((h) => new YardScene(h, o('thread.canvas'))), [v, setV] = useState<View | null>(null), [top, setTop] = useState<number>()
  useEffect(() => { if (!scene) return; const f = () => setV(scene.view()); scene.onChange = f; f() }, [scene])
  useEffect(() => { scene?.stage.canvas.setAttribute('aria-label', o('thread.canvas')) }, [scene, o.lang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const off = () => { scene?.blow(false); scene?.hold(false) }, up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') off() }; window.addEventListener('keyup', up, true); window.addEventListener('blur', off); return () => { window.removeEventListener('keyup', up, true); window.removeEventListener('blur', off) } }, [scene])
  const done = !!v?.done, found = done && scene?.metal ? judge(scene.wax.h, scene.metal, scene.coat, scene.far) : [], sum = done ? marks(found, scene!.full) : 0
  useEffect(() => { if (done) { setTop(best().thread); score('thread', sum); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = useCallback((e: KeyboardEvent) => {
    if (!scene) return false; const k = e.key.toLowerCase(), fire = scene.step === 'fire'
    if (k === ' ' || k === 'spacebar') { if (!e.repeat) { if (fire) scene.blow(true); else scene.hold(true) } } else if (k === 'arrowup') scene.nudge(0, 1.5); else if (k === 'arrowdown') scene.nudge(0, -1.5); else if (k === 'arrowleft') scene.nudge(0.008, 0); else if (k === 'arrowright') scene.nudge(-0.008, 0)
    else if (e.repeat) return true; else if (k === 'enter' && fire) scene.over(); else if (k === 'f' && fire) scene.shake(); else if (k === 't' && scene.step === 'draw') scene.take(TOOLS[(TOOLS.indexOf(scene.tool) + 1) % TOOLS.length]); else if (k === 'r') scene.spin(!scene.turning); else if (k === 'z') scene.undo(); else if (k === 'n') scene.next(); else return false
    return true
  }, [scene])
  const n = v ? STEPS.indexOf(v.step) : 0, s = v?.step ?? 'wind', fact = FACTS[s], hold = (on: boolean) => scene?.blow(on), say = v?.said === 'cold' ? 'solid' : v?.said ?? (v?.gaps && v.enough ? 'gaps' : null), bar = s !== 'draw' && s !== 'fire' && s !== 'fill'
  return (
    <Table host={host} scene={scene} keys={keys} trouble={trouble} again={again} how={<span lang={o.lang}>{o(`thread.how.${s}`)}</span>}
      foot={v && s !== 'fill' && <button type="button" className={`st-btn${v.enough && !(s === 'wind' && v.gaps) ? ' st-btn--lit' : ''}`} disabled={!v.enough || v.busy} onClick={() => scene?.next()}>{g('strike.next')}</button>}
      bench={v && <>
        <div className="gk-step"><p className="gm-soft gm-num">{g('strike.count', { n: n + 1, all: STEPS.length })}</p><h4 lang={o.lang}>{o(`thread.${s}`)}</h4>{bar && <div className="gm-meter" role="progressbar" aria-label={o(`thread.${s}`)} aria-valuenow={Math.round(v.far * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${v.far})` }} /></div>}</div>
        {s === 'draw' && <div className="gt-tools" role="group" aria-label={o('thread.draw')}>{TOOLS.map((t) => <button key={t} type="button" aria-pressed={v.tool === t} onClick={() => scene?.take(t)}><svg viewBox="0 0 44 26" aria-hidden="true"><path d={SIGNS[t]} strokeWidth={t === 'bead' ? 7 : t === 'rope' ? 2.4 : undefined} /></svg>{o(`thread.tool.${t}`)}</button>)}</div>}
        {s === 'draw' && <label className="gk-ease"><input type="checkbox" checked={v.turning} onChange={(e) => scene?.spin(e.target.checked)} /><span>{o('thread.spin')}</span></label>}
        {s === 'fire' && <div className="gm-row gk-do">
          <button type="button" className="st-btn gk-blow" aria-pressed={v.blowing} disabled={v.busy || v.turned} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); hold(true) }} onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true) } }} onKeyUp={() => hold(false)} onClick={(e) => { if (e.detail === 0) { hold(true); setTimeout(() => hold(false), 1600) } }}>{g('strike.blow')}</button>
          <button type="button" className="st-btn" disabled={v.busy || v.turned} onClick={() => scene?.shake()}>{o('thread.shake')}</button><button type="button" className={`st-btn${v.said === 'runs' || v.said === 'smokes' ? ' st-btn--lit' : ''}`} disabled={v.busy || v.turned} onClick={() => scene?.over()}>{o('thread.over')}</button></div>}
        <p role="status" lang={o.lang} className={`gt-say${say === 'gaps' || say === 'smokes' ? ' gt-warn' : ''}`}>{say ? o(`thread.said.${say}`) : ''}</p>
        {(s === 'wind' || s === 'draw') && <div className="gm-row"><button type="button" className="st-btn" disabled={!v.undo} onClick={() => scene?.undo()}>{o('thread.undo')}</button></div>}
        <p className="gm-fact" lang={o.lang}>{o(`thread.fact.${s}`)} <a href={fact[1]} target="_blank" rel="noreferrer">{g('game.source')}: <span lang="en">{fact[0]}</span></a></p>
      </>}>
      {done && scene && <div className="gm-card gk-end" role="status" lang={o.lang}><h3>{o('thread.end')} <span className="gm-num">{g('strike.marks', { n: sum })}</span></h3><p><b>{scene.full > 0.97 ? o('thread.end.holds') : o('thread.end.leaks')}</b> {[lost(scene.wax.h, scene.metal!) < 0.01 && o('thread.find.same'), found.includes('cast.short') && o('thread.find.short'), found.includes('skin.rough') && o('thread.find.rough')].filter(Boolean).join(' ')}</p>{top !== undefined && top > sum && <p className="gm-soft">{g('strike.best', { n: top })}</p>}<p className="gm-soft gk-small">{o('thread.fact.fill')}</p>
        <div className="gm-row"><button type="button" className="st-btn" onClick={() => void scene.save()}>{g('game.save')}</button><button type="button" className="st-btn st-btn--lit" onClick={() => scene.again()}>{g('strike.again')}</button></div></div>}
    </Table>
  )
}
