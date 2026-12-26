'use client'
/** The frame a game is drawn in: the picture, the bench of tools beside it, a line on how to play, and a pause. After the games of the stone museum. */
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { still, type Stage } from './kit'
import { useT, type Lang } from '../i18n'
import { OTHERS, sayIn, type GameWords } from './words'

export interface GameProps { onDone: () => void }
export type Keys = (e: KeyboardEvent) => boolean | void

/** The words of the games in the visitor's language, and the museum's own. */
export function useWords() {
  const w = useT(), [own, set] = useState<{ lang: Lang; words: Partial<GameWords> } | null>(null)
  useEffect(() => { let on = true; const get = OTHERS[w.lang]; if (get) get().then((m) => { if (on) set({ lang: w.lang, words: m.words }) }, () => {}); return () => { on = false } }, [w.lang])
  return { w, g: sayIn(w.lang, own?.lang === w.lang ? own.words : null) }
}

/** Makes a game's scene once its box is on the page, and frees it again. React's strict mode runs this twice, so it must hold no state outside. */
export function useScene<T extends { stage: Stage; dispose: () => void }>(make: (host: HTMLElement) => T): { host: RefObject<HTMLDivElement | null>; scene: T | null; trouble: boolean; again: () => void } {
  const host = useRef<HTMLDivElement>(null), [scene, set] = useState<T | null>(null), [trouble, setTrouble] = useState(false), [round, setRound] = useState(0), maker = useRef(make)
  useEffect(() => {
    let s: T | null = null
    try { s = maker.current(host.current!); s.stage.lost = () => setTrouble(true); set(s) } catch (e) { console.error('[metal] game', e); setTrouble(true) }
    return () => { s?.dispose(); set(null) }
  }, [round])
  return { host, scene, trouble, again: useCallback(() => { setTrouble(false); setRound((n) => n + 1) }, []) }
}

/** Keys pressed in a game stay in the game. Caught at the window, before the museum hears them, because focus falls back to the page when a pressed button goes away. Escape is left to the dialog. */
export function useKeys(keys: Keys | undefined, off = false) {
  const on = useRef(keys); useEffect(() => { on.current = keys })
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return
      e.stopPropagation(); const t = e.target instanceof HTMLElement ? e.target : document.body
      if (e.metaKey || e.altKey || e.ctrlKey || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || (/^(Enter| |Spacebar)$/.test(e.key) && t.closest('button, a, summary'))) return
      if (!off && on.current?.(e)) e.preventDefault()
    }
    window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true)
  }, [off])
}

export function Table({ host, scene, how, keys, bench, children, trouble, again, foot }: { host: RefObject<HTMLDivElement | null>; scene: { stage: Stage } | null; how: ReactNode; keys?: Keys; bench: ReactNode; children?: ReactNode; trouble?: boolean; again?: () => void; /** always visible at the foot of the bench */ foot?: ReactNode }) {
  const { w, g } = useWords(), side = useRef<HTMLElement>(null), [rest, setRest] = useState(false), go = useRef<HTMLButtonElement>(null)
  useKeys(keys, rest)
  useEffect(() => { scene?.stage.pause(rest); if (rest) go.current?.focus() }, [scene, rest])
  useEffect(() => { // the bench covers part of the picture
    const el = side.current; if (!el || !scene) return
    const f = () => { const s = scene.stage, wide = el.offsetWidth < s.w - 8; s.inset = wide ? { x: el.offsetWidth, y: 0 } : { x: 0, y: el.offsetHeight }; s.fit() }
    const ro = new ResizeObserver(f); ro.observe(el); f(); return () => ro.disconnect()
  }, [scene])
  return (
    <div className="gm" lang={g.lang} data-still={still() || undefined}>
      <div className="gm-stage" ref={host} />
      {children}
      <aside className="gm-bench" ref={side} aria-label={g('game.tools')}>
        <div className="gm-bench__in"><p className="gm-how">{how}</p>{bench}</div>
        <div className="gm-foot">{foot}<button type="button" className="st-btn" lang={w.lang} onClick={() => setRest(true)}>{w.t('shared.pause')}</button></div>
      </aside>
      {rest && <div className="gm-rest" role="group" aria-label={g('game.paused')}><div><h3>{g('game.resting')}</h3><p>{how}</p><p>{g('game.untimed')}</p><button ref={go} type="button" className="st-go" onClick={() => { setRest(false); scene?.stage.canvas.focus({ preventScroll: true }) }}>{g('game.on')}</button></div></div>}
      {trouble && <div className="gm-rest" role="alert"><div><h3>{g('game.stopped')}</h3><p>{g('game.stopped.text')}</p><button type="button" className="st-go" onClick={again}>{g('game.retry')}</button></div></div>}
    </div>
  )
}
