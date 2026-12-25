'use client'
import { useEffect, useRef } from 'react'
import { useT } from '../i18n'
import { usePage } from '../ui/Hud'
import { IconClose, IconInfo, IconNarration, IconNext, IconPause, IconPlay, IconPrev } from '../ui/icons'
import { planShown } from '../ui/Map'
import { setPrefs, usePrefs } from '../ui/prefs'
import { current } from '../ui/session'
import { Speaker } from '../ui/voice'
import type { Key } from '../i18n/core'
import { goOn, heed, holdGuide, lastStop, nextStop, startGuide, stopGuide, takeGuide, waitForMe, type Guide } from './guide'
import { doneText, wordsAt, type Length } from './stops'

const NAME: Record<Length, Key> = { short: 'walk.short', middle: 'walk.middle', long: 'walk.long' }
function Wait({ on }: { on: boolean }) { const { t } = useT(); return <label className="st-switch ui-tour__wait"><input type="checkbox" role="switch" checked={on} onChange={(ev) => waitForMe(ev.target.checked)} /> <span>{t('walk.wait')}</span></label> }
function Choose({ g, map }: { g: Guide; map: string }) {
  const { t } = useT(), first = useRef<HTMLButtonElement>(null)
  useEffect(() => { first.current?.focus({ preventScroll: true }) }, [])
  return (
    <section className={`ui-tour ui-panel st-guide${map}`} aria-label={t('walk.title')} data-stage="choose">
      <div className="ui-tour__top"><span className="ui-kicker">{t('walk.title')}</span>
        <button type="button" className="ui-icon-btn ui-tour__exit" aria-label={t('walk.end')} data-tip={`${t('walk.end')} · Esc`} onClick={stopGuide}><IconClose /></button></div>
      <div className="ui-tour__content"><h2 className="ui-tour__title">{t(g.choices.length ? 'walk.choose' : 'walk.none')}</h2>
        {g.choices.map((c, k) => <p key={c.length} className="st-row"><button ref={k ? undefined : first} type="button" className="st-btn" onClick={() => takeGuide(c.length)}>{t(NAME[c.length])}<small> · {t('walk.about', { n: c.minutes, stops: c.stops })}</small></button></p>)}</div>
      {g.choices.length > 0 && <Wait on={g.waits} />}
    </section>
  )
}
export function GuideCard() {
  const { guide: g, sheet } = usePage(), prefs = usePrefs(), w = useT(), { t } = w, aloud = prefs.voice && prefs.sound, was = useRef(aloud)
  useEffect(() => { if (was.current !== aloud) { was.current = aloud; heed() } }, [aloud])
  if (!g) return null
  const map = `${planShown(prefs.plan) ? ' has-map' : ''}${sheet ? ' has-panel' : ''}`; if (g.stage === 'choose' || !g.place) return <Choose g={g} map={map} />
  const { title, text } = wordsAt(g.place, w), place = w.room(g.place.zone).name, walking = g.stage === 'walk' && !g.held, done = g.stage === 'done', { piece } = g.place
  return (
    <section className={`ui-tour ui-panel st-guide${map}`} aria-label={t('walk.title')} data-stage={g.stage} data-held={g.held ?? undefined}>
      <div className="ui-tour__top"><span className="ui-kicker">{t('walk.stop', { i: g.i + 1, n: g.n })}<span className="ui-tour__place"> · {place}</span></span>
        <button type="button" className="ui-icon-btn ui-tour__exit" aria-label={t('walk.end')} data-tip={`${t('walk.end')} · Esc`} onClick={stopGuide}><IconClose /></button></div>
      <div className="ui-tour__content" aria-live="polite" key={done ? 'done' : g.i}>
        <h2 className="ui-tour__title">{done ? t('walk.done') : title}</h2>
        {done ? <p className="ui-tour__text">{doneText(w, g.place.open)}</p> : walking ? <p className="ui-tour__text ui-tour__text--muted"><span className="ui-tour__walking" aria-hidden="true" />{t('walk.going', { place })}</p> : g.stage === 'look' && !g.hush && text && <p className="ui-tour__text">{text}</p>}
        {g.ready && !g.held && !done && <p className="ui-tour__paused">{t('walk.ready')} <button type="button" className="ui-info__link" onClick={nextStop}>{t('walk.next')}</button></p>}
        {g.held && <p className="ui-tour__paused">{t(g.held === 'asked' ? 'walk.held' : 'walk.strayed')} <button type="button" className="ui-info__link" onClick={goOn}>{t('walk.on')}</button></p>}
      </div>
      <div className="ui-tour__bar" aria-hidden="true"><div className="ui-tour__bar-fill" style={{ transform: `scaleX(${done ? 1 : (g.i + (g.stage === 'look' ? 1 : 0)) / g.n})` }} /></div>
      <div className="ui-tour__controls">
        {done ? <><button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={() => startGuide()}>{t('walk.again')}</button><button type="button" className="ui-btn ui-btn--sm" onClick={stopGuide}>{t('walk.free')}</button></> : <>
          <div className="ui-tour__transport">
            <button type="button" className="ui-icon-btn" aria-label={t('walk.back')} data-tip={`${t('walk.back')} · [`} aria-keyshortcuts="[" disabled={g.i === 0} onClick={lastStop}><IconPrev /></button>
            <button type="button" className="ui-icon-btn ui-tour__play" aria-label={t(g.held ? 'walk.on' : 'film.pause')} data-tip={`${t(g.held ? 'walk.on' : 'film.pause')} · Space`} onClick={holdGuide}>{g.held ? <IconPlay /> : <IconPause />}</button>
            <button type="button" className="ui-icon-btn" aria-label={t(walking ? 'walk.skip' : 'walk.next')} data-tip={`${t(walking ? 'walk.skip' : 'walk.next')} · ]`} aria-keyshortcuts="]" onClick={nextStop}><IconNext /></button>
            {Speaker.available && <button type="button" className="ui-icon-btn" aria-pressed={aloud} aria-label={t('walk.voice')} data-tip={t('walk.voice')} onClick={() => setPrefs(aloud ? { voice: false } : { voice: true, sound: true })}><IconNarration />{!aloud && <span className="ui-tour__slash" aria-hidden="true" />}</button>}
          </div>
          {piece && g.stage === 'look' && <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm ui-tour__more" aria-label={t('walk.more')} onClick={() => current()?.openPiece(piece)}><IconInfo /> <span className="ui-tour__more-long">{t('walk.more')}</span><span className="ui-tour__more-short">{t('walk.moreShort')}</span></button>}
        </>}
      </div>
    </section>
  )
}
