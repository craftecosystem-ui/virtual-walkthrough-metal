'use client'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { get } from '../../engine/state'
import { getPrefs, setPrefs, usePrefs } from '../../ui/prefs'
import type { Picture } from './light'
import { close } from './sound'
import { useWords } from './words'

export interface GameProps { onDone: () => void }
export const calm = () => get().still || getPrefs().still
export function useKeys(on: (code: string, down: boolean, fine: boolean) => boolean) {
  const f = useRef(on); useEffect(() => { f.current = on })
  useEffect(() => {
    const go = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') return
      const t = e.target instanceof HTMLElement ? e.target : document.body; e.stopPropagation()
      const press = e.type === 'keydown', button = /^(Enter|Space)$/.test(e.code) && !!t.closest('button, a, summary')
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || (press && button)) return
      if (e.repeat) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); return }
      if (f.current(e.code, press, e.shiftKey) && !button) e.preventDefault()
    }
    addEventListener('keydown', go, true); addEventListener('keyup', go, true); return () => { removeEventListener('keydown', go, true); removeEventListener('keyup', go, true) }
  }, [])
}
export function show(c: HTMLCanvasElement | null, p: Picture) { if (!c) return; if (c.width !== p.w || c.height !== p.h) { c.width = p.w; c.height = p.h } c.getContext('2d')?.putImageData(new ImageData(p.px, p.w, p.h), 0, 0) }
export function keep(c: HTMLCanvasElement | null, name: string) {
  if (!c) return; const s = document.createElement('canvas'), g = s.getContext('2d')!; s.width = c.width; s.height = c.height; g.fillStyle = '#171310'; g.fillRect(0, 0, s.width, s.height); g.drawImage(c, 0, 0)
  s.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) })
}
export function Frame({ how, tell, bench, foot, know, keys, children, resting }: { how: ReactNode; tell: string; bench: ReactNode; foot: ReactNode; know: string; keys: string; children: ReactNode; resting?: RefObject<boolean> }) {
  const { say, lang } = useWords(), { sound } = usePrefs(), [rest, setRest] = useState(false), go = useRef<HTMLButtonElement>(null)
  useEffect(() => close, [])
  useEffect(() => { if (resting) resting.current = rest; if (rest) go.current?.focus() }, [rest, resting])
  useEffect(() => { const f = () => { if (document.hidden) setRest(true) }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  return (
    <div className="mg" lang={lang}>
      <div className="mg-stage" inert={rest}>{children}</div>
      <section className="mg-bench" inert={rest}>
        <p className="mg-how">{how}</p><p className="mg-tell" role="status">{tell}</p>
        {bench}
        {!sound && <p className="mg-quiet">{say('sound.off')} <button type="button" className="ui-info__link" onClick={() => setPrefs({ sound: true })}>{say('sound.on')}</button></p>}
        <details className="mg-know"><summary>{say('source')}</summary><p>{know}</p></details><details className="mg-know mg-keys"><summary>{say('keys')}</summary><p>{keys}</p></details>
        <div className="mg-foot">{foot}<button type="button" className="st-btn" onClick={() => setRest(true)}>{say('tool.pause')}</button></div>
      </section>
      {rest && <div className="mg-rest" role="group" aria-label={say('rest.title')}><h3>{say('rest.title')}</h3><p>{say('rest.text')}</p><button ref={go} type="button" className="st-go" onClick={() => setRest(false)}>{say('rest.on')}</button></div>}
    </div>
  )
}
export function Choice<T extends string>({ name, label, value, of, set }: { name: string; label: string; value: T; of: readonly { v: T; name: string; note?: string; off?: boolean }[]; set: (v: T) => void }) {
  return <fieldset className="mg-choice"><legend>{label}</legend>{of.map((q) => <label key={q.v} data-on={value === q.v || undefined}><input type="radio" name={name} checked={value === q.v} disabled={q.off} onChange={() => set(q.v)} /><b>{q.name}</b>{q.note && <small>{q.note}</small>}</label>)}</fieldset>
}
