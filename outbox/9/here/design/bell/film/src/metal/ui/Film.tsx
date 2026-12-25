'use client'
import { useEffect, useRef, useState } from 'react'
import { TITLE } from '../content/film'
import { useStone } from '../engine/state'
import { useT } from '../i18n'
import { usePage } from './Hud'
import { IconClose, IconPause, IconPlay } from './icons'
import { usePrefs } from './prefs'
import { enterHeadset, useHeadset } from '../xr/Headset'
import { clock, filmEnd, leaveFilm, seekFilm, setPage } from './session'

export function Film() {
  const line = useStone((s) => s.caption), at = useStone((s) => Math.round(s.filmT * filmEnd())), { captions } = usePrefs(), { film, paused } = usePage(), { t, say } = useT(), end = Math.round(filmEnd()), words = line && say(line), [on, setOn] = useState(false), skip = useRef<HTMLButtonElement>(null), headset = useHeadset()
  useEffect(() => { const k = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(k) }, [])
  useEffect(() => {
    if (film !== 'arrival') return
    skip.current?.focus({ preventScroll: true }); let from: { x: number; y: number } | null = null
    const down = (ev: PointerEvent) => { from = ev.target instanceof HTMLCanvasElement ? { x: ev.clientX, y: ev.clientY } : null }, up = (ev: PointerEvent) => { if (from && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 12) leaveFilm(); from = null }
    window.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); return () => { window.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up) }
  }, [film])
  const title = at >= TITLE.from && at < TITLE.to, vr = headset && <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => void enterHeadset()}>{t('vr.enter')}</button>
  if (film === 'arrival') return (
    <div className={`ui-arrival${on ? ' is-on' : ''}`}>
      <div className="ui-arrival__bar ui-arrival__bar--top" /><div className="ui-arrival__bar ui-arrival__bar--bottom" />
      <div className={`ui-arrival__card${title ? ' is-shown' : ''}`} aria-hidden={!title}><div className="ui-arrival__kicker">{t('entry.kicker')}</div><div className="ui-arrival__title">{t('entry.name')}</div><div className="ui-arrival__rule" /><div className="ui-arrival__sub">{t('entry.footer')}</div></div>
      <p className={captions ? 'ui-arrival__say' : 'st-vh'} aria-live="polite">{words && at >= TITLE.to && <span key={words}>{words}</span>}</p>
      <button ref={skip} type="button" className="ui-arrival__skip" onClick={leaveFilm}>{t('film.skip')} ›</button>
    </div>
  )
  return (
    <section className="ui-tour ui-panel" aria-label={t('hud.film')}>
      <div className="ui-tour__top"><span className="ui-kicker">{t('bar.film')}<span className="ui-tour__place"> · {t('film.time', { at: clock(at), end: clock(end) })}</span></span><button type="button" className="ui-icon-btn ui-tour__exit" aria-label={t('hud.filmEnd')} data-tip={`${t('hud.filmEnd')} · Esc`} onClick={leaveFilm}><IconClose /></button></div>
      <div className="ui-tour__content"><p className={captions ? 'ui-tour__text' : 'st-vh'} aria-live="polite" key={words}>{words}</p></div>
      <input className="st-seek" type="range" min={0} max={end} value={at} aria-label={t('film.place')} aria-valuetext={t('film.time', { at: clock(at), end: clock(end) })} onChange={(e) => seekFilm(+e.target.value / filmEnd())} />
      <div className="ui-tour__controls"><div className="ui-tour__transport"><button type="button" className="ui-icon-btn ui-tour__play" aria-label={t(paused ? 'film.play' : 'film.pause')} data-tip={t(paused ? 'film.play' : 'film.pause')} onClick={() => setPage({ paused: !paused })}>{paused ? <IconPlay /> : <IconPause />}</button></div>
        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={leaveFilm}>{t('film.back')}</button>{vr}</div>
    </section>
  )
}
