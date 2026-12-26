'use client'
/** The choice of a language: every one by its own name, in its own letters, with the English name beside it. */
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { tongues, useT, type Lang } from '../i18n'
import { setPrefs, usePrefs } from './prefs'
import { stepTo } from './stepTo'

export const IconGlobe = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.6 3.6 5.4 3.6 8.5s-1.2 5.9-3.6 8.5c-2.4-2.6-3.6-5.4-3.6-8.5S9.6 6.1 12 3.5z" /></svg>
/** A line under the names while the chosen language is one no fluent reader has gone through. */
export function DraftNote({ className }: { className: string }) {
  const w = useT(); return w.draft ? <p className={className}>{w.t('lang.draft')}</p> : null
}
export function Tongues({ onPick }: { onPick: () => void }) {
  const { lang } = usePrefs(), { t } = useT(), box = useRef<HTMLDivElement>(null)
  useEffect(() => { const b = box.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]'); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }) }, [])
  const key = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const all = [...e.currentTarget.querySelectorAll('button')], cols = getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length, to = stepTo(e.key, Math.max(0, all.indexOf(document.activeElement as HTMLButtonElement)), cols, tongues().map((l) => l.name))
    if (to === null) return
    e.preventDefault(); e.stopPropagation(); all[to].focus()
  }
  const choose = (l: Lang) => { setPrefs({ lang: l }); onPick() }
  return <>
    <div ref={box} className="ui-tongues" role="menu" aria-label={t('more.language')} onKeyDown={key}>{tongues().map((l) => (
      <button key={l.id} type="button" role="menuitemradio" aria-checked={lang === l.id} tabIndex={lang === l.id ? 0 : -1} className="ui-tongues__one" onClick={() => choose(l.id)}><span className="ui-tongues__own" lang={l.tag} dir={l.dir}>{l.native}</span>{l.id !== 'en' && <small lang="en">{l.name}</small>}</button>))}</div>
    <DraftNote className="ui-tongues__draft" />
  </>
}
