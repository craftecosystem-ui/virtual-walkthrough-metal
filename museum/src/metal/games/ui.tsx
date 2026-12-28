'use client'
/** The frame a game is drawn in: the picture, the bench of tools beside it, a line on how to play, and a pause. After the games of the stone museum. */
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { still, type Stage } from './kit'
import { keyIn, PRESS, type Keys } from './keys'
import { useT, type Lang } from '../i18n'
import { OTHERS, sayIn, type GameWords } from './words'

export interface GameProps { onDone: () => void }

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
    let s: T | null = null, on = true
    try { s = maker.current(host.current!); s.stage.lost = () => setTrouble(true); const it = s, go = () => { if (on) set(it) }; it.stage.prepare().then(go, (e) => { console.error('[metal] game', e); go() }) } catch (e) { console.error('[metal] game', e); setTrouble(true) }
    return () => { on = false; s?.dispose(); set(null) }
  }, [round])
  return { host, scene, trouble, again: useCallback(() => { setTrouble(false); setRound((n) => n + 1) }, []) }
}

/** Keys pressed in a game stay in the game. Caught at the window, because focus falls back to the page when a pressed button goes away. Escape is left to the dialog. */
export function useKeys(keys: Keys | undefined, off = false) {
  const on = useRef(keys); useEffect(() => { on.current = keys })
  useEffect(() => {
    const f = (e: KeyboardEvent) => keyIn(e, on.current, off), end = (e: KeyboardEvent) => { if (PRESS.test(e.key)) e.stopPropagation() } // the button has heard it; the visitor's own keys, at the window, do not
    window.addEventListener('keydown', f, true); document.addEventListener('keydown', end); return () => { window.removeEventListener('keydown', f, true); document.removeEventListener('keydown', end) }
  }, [off])
}

/** A click counts only for the button the finger went down on. When a button is let go and the words above it change, the bench moves, and the browser gives the click to whatever button has slid under the finger. Keys and reading aids, which press without a finger, are not touched. */
function useFinger() {
  const last = useRef<{ on: Element | null; up: number } | null>(null), over = (e: { target: EventTarget }) => (e.target as Element).closest('button')
  return {
    onPointerDownCapture: (e: PointerEvent) => { last.current = { on: over(e), up: -Infinity } },
    onPointerUpCapture: (e: PointerEvent) => { if (last.current) last.current.up = e.timeStamp },
    onClickCapture: (e: MouseEvent) => { const l = last.current, b = over(e); last.current = null; if (l && b && e.detail > 0 && b !== l.on && e.timeStamp - l.up < 600) { e.preventDefault(); e.stopPropagation() } },
  }
}

/** Words that change while a finger works keep the room of the longest that can stand there, so that the buttons under them stay where they are. */
export const Steady = ({ children, all }: { children: ReactNode; all: ReactNode[] }) => <span className="gm-steady"><span>{children}</span>{all.map((x, i) => <span key={i} aria-hidden="true">{x}</span>)}</span>

export function Table({ host, scene, how, hows, keys, bench, children, trouble, again, foot, untimed }: { host: RefObject<HTMLDivElement | null>; scene: { stage: Stage } | null; how: ReactNode; /** all that can stand there in this step, when it changes under the finger */ hows?: ReactNode[]; keys?: Keys; bench: ReactNode; children?: ReactNode; trouble?: boolean; again?: () => void; /** always visible at the foot of the bench */ foot?: ReactNode; /** what waits while the game rests, in the game's own words */ untimed?: ReactNode }) {
  const { w, g } = useWords(), side = useRef<HTMLElement>(null), [rest, setRest] = useState(false), go = useRef<HTMLButtonElement>(null)
  const finger = useFinger(); useKeys(keys, rest)
  useEffect(() => { scene?.stage.pause(rest); if (rest) go.current?.focus() }, [scene, rest])
  useEffect(() => { // the bench covers part of the picture
    const el = side.current; if (!el || !scene) return
    const f = () => { const s = scene.stage, wide = el.offsetWidth < s.w - 8; s.inset = wide ? { x: el.offsetWidth, y: 0 } : { x: 0, y: el.offsetHeight }; s.fit() }
    const ro = new ResizeObserver(f); ro.observe(el); f(); return () => ro.disconnect()
  }, [scene])
  return (
    <div className="gm" lang={g.lang} data-still={still() || undefined} {...finger}>
      <div className="gm-stage" ref={host} />
      {children}
      {!scene && !trouble && <div className="gm-ready" lang={w.lang} role="progressbar" aria-label={w.t('station.loading')}><p>{w.t('station.loading')}</p><i /></div>}
      <aside className="gm-bench" ref={side} aria-label={g('game.tools')}>
        <div className="gm-bench__in"><p className="gm-how">{hows ? <Steady all={hows}>{how}</Steady> : how}</p>{bench}</div>
        <div className="gm-foot">{foot}<button type="button" className="st-btn" lang={w.lang} onClick={() => setRest(true)}>{w.t('shared.pause')}</button></div>
      </aside>
      {rest && <div className="gm-rest" role="group" aria-label={g('game.paused')}><div><h3>{g('game.resting')}</h3><p>{how}</p><p>{untimed ?? g('game.untimed')}</p><button ref={go} type="button" className="st-go" onClick={() => { setRest(false); scene?.stage.canvas.focus({ preventScroll: true }) }}>{g('game.on')}</button></div></div>}
      {trouble && <div className="gm-rest" role="alert"><div><h3>{g('game.stopped')}</h3><p>{g('game.stopped.text')}</p><button type="button" className="st-go" onClick={again}>{g('game.retry')}</button></div></div>}
    </div>
  )
}
