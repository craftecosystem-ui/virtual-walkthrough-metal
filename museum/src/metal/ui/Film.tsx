'use client'
import { useEffect, useState } from 'react'
import { useStone } from '../engine/state'
import { useT } from '../i18n'
import { usePage } from './Hud'
import { IconClose, IconPause, IconPlay } from './icons'
import { usePrefs } from './prefs'
import { clock, current, filmEnd, leaveFilm, playEnd, seekFilm, setPage } from './session'

export function Film() {
  const line = useStone((s) => s.caption), at = useStone((s) => Math.round(s.filmT * playEnd())), { captions } = usePrefs(), { film, paused } = usePage(), { t, say } = useT(), end = Math.round(playEnd()), words = line && say(line), [on, setOn] = useState(false), [waits, setWaits] = useState(false)
  useEffect(() => { const k = window.setInterval(() => setWaits(!!current()?.film.waits), 500); return () => window.clearInterval(k) }, [])
  useEffect(() => { const k = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(k) }, [])
  if (film === 'arrival') return (
    <div className={`ui-arrival${on ? ' is-on' : ''}`}>
      <div className="ui-arrival__bar ui-arrival__bar--top" /><div className="ui-arrival__bar ui-arrival__bar--bottom" />
      <div className={`ui-arrival__card${at >= 1 && at < 7 ? ' is-shown' : ''}`} aria-hidden={!(at >= 1 && at < 7)}><div className="ui-arrival__kicker">{t('entry.kicker')}</div><div className="ui-arrival__title">{t('entry.name')}</div><div className="ui-arrival__rule" /><div className="ui-arrival__sub">{t('entry.footer')}</div></div>
      <p className={captions ? 'ui-arrival__say' : 'st-vh'} aria-live="polite">{words && at >= 7 && <span key={words}>{words}</span>}</p>
      <button type="button" className="ui-arrival__skip" onClick={leaveFilm}>{t('film.skip')} <span className="st-onward">›</span></button>
    </div>
  )
  return (
    <section className="ui-tour ui-panel" aria-label={t('hud.film')}>
      <div className="ui-tour__top"><span className="ui-kicker">{t('bar.film')}<span className="ui-tour__place"> · {t('film.time', { at: clock(at), end: clock(end) })}</span><span role="status">{waits && ` · ${t('shared.loading')}`}</span></span><button type="button" className="ui-icon-btn ui-tour__exit" aria-label={t('hud.filmEnd')} data-tip={`${t('hud.filmEnd')} · Esc`} onClick={leaveFilm}><IconClose /></button></div>
      <div className="ui-tour__content"><p className={captions ? 'ui-tour__text' : 'st-vh'} aria-live="polite" key={words}>{words}</p></div>
      <input className="st-seek" type="range" min={0} max={end} value={at} aria-label={t('film.place')} aria-valuetext={t('film.time', { at: clock(at), end: clock(end) })} onChange={(e) => seekFilm(+e.target.value / filmEnd())} />
      <div className="ui-tour__controls"><div className="ui-tour__transport"><button type="button" className="ui-icon-btn ui-tour__play" aria-label={t(paused ? 'film.play' : 'film.pause')} data-tip={t(paused ? 'film.play' : 'film.pause')} onClick={() => setPage({ paused: !paused })}>{paused ? <IconPlay /> : <IconPause />}</button></div>
        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={leaveFilm}>{t('film.walk')}</button></div>
    </section>
  )
}
