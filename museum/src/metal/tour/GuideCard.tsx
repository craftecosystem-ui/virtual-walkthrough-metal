'use client'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { get } from '../engine/state'
import { useT } from '../i18n'
import { useTourHeight } from '../ui/column'
import { usePage } from '../ui/Hud'
import { IconClose, IconInfo, IconNarration, IconNext, IconPause, IconPlay, IconPrev } from '../ui/icons'
import { planShown, setPrefs, usePrefs } from '../ui/prefs'
import { current, openStation } from '../ui/session'
import { hasVoice, onVoices, Speaker } from '../ui/voice'
import { againGuide, goOn, heed, holdGuide, lastStop, nextStop, stopGuide } from './guide'
import { recordingAt, wordsAt } from './stops'

export function GuideCard() {
  const { guide: g, sheet } = usePage(), prefs = usePrefs(), w = useT(), { t } = w, aloud = prefs.voice && prefs.sound, was = useRef(aloud), box = useRef<HTMLElement>(null), voice = useSyncExternalStore(onVoices, () => hasVoice(w.lang), () => false); useTourHeight(box, !!g)
  useEffect(() => { if (was.current !== aloud) { was.current = aloud; heed() } }, [aloud])
  if (!g) return null
  const { title, text, langs, aloud: read } = wordsAt(g.place, w, get().pieces), place = w.room(g.place.zone).name, walking = g.stage === 'walk' && !g.held, done = g.stage === 'done', { piece } = g.place, { machine } = g.place.stop
  return (
    <section ref={box} className={`ui-tour ui-panel st-guide${planShown(prefs.plan) ? ' has-map' : ''}${sheet ? ' has-panel' : ''}`} aria-label={t('walk.title')} data-stage={g.stage} data-held={g.held ?? undefined}>
      <div className="ui-tour__top"><span className="ui-kicker">{t('walk.stop', { i: g.i + 1, n: g.n })}<span className="ui-tour__place"> · {place}</span></span>
        <button type="button" className="ui-icon-btn ui-tour__exit" aria-label={t('walk.end')} data-tip={`${t('walk.end')} · Esc`} onClick={stopGuide}><IconClose /></button></div>
      <div className="ui-tour__content" aria-live="polite" key={done ? 'done' : g.i}>
        <h2 className="ui-tour__title" lang={done ? undefined : langs?.title}>{done ? t('walk.done') : title}</h2>
        {done ? <p className="ui-tour__text">{t('walk.done.text')}</p> : walking ? <p className="ui-tour__text ui-tour__text--muted"><span className="ui-tour__walking" aria-hidden="true" />{t('walk.going', { place })}</p> : g.stage === 'look' && !g.hush && text && <p className="ui-tour__text" lang={langs?.text}>{text}</p>}
        {g.held && <p className="ui-tour__paused">{t(g.held === 'asked' ? 'walk.held' : 'walk.strayed')} <button type="button" className="ui-info__link" onClick={goOn}>{t('walk.on')}</button></p>}
      </div>
      <div className="ui-tour__bar" aria-hidden="true"><div className="ui-tour__bar-fill" style={{ transform: `scaleX(${done ? 1 : (g.i + (g.stage === 'look' ? 1 : 0)) / g.n})` }} /></div>
      <div className="ui-tour__controls">
        {done ? <><button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={againGuide}>{t('walk.again')}</button><button type="button" className="ui-btn ui-btn--sm" onClick={stopGuide}>{t('walk.free')}</button></> : <>
          <div className="ui-tour__transport">
            <button type="button" className="ui-icon-btn" aria-label={t('walk.back')} data-tip={`${t('walk.back')} · [`} aria-keyshortcuts="[" disabled={g.i === 0} onClick={lastStop}><IconPrev /></button>
            <button type="button" className="ui-icon-btn ui-tour__play" aria-label={t(g.held ? 'walk.on' : 'film.pause')} data-tip={`${t(g.held ? 'walk.on' : 'film.pause')} · Space`} onClick={holdGuide}>{g.held ? <IconPlay /> : <IconPause />}</button>
            <button type="button" className="ui-icon-btn" aria-label={t(walking ? 'walk.skip' : 'walk.next')} data-tip={`${t(walking ? 'walk.skip' : 'walk.next')} · ]`} aria-keyshortcuts="]" onClick={nextStop}><IconNext /></button>
            {((Speaker.available && (voice || read?.lang === 'en')) || !!recordingAt(g.place, w.lang)) && <button type="button" className="ui-icon-btn" aria-pressed={aloud} aria-label={t('walk.voice')} data-tip={t('walk.voice')} onClick={() => setPrefs(aloud ? { voice: false } : { voice: true, sound: true })}><IconNarration />{!aloud && <span className="ui-tour__slash" aria-hidden="true" />}</button>}
          </div>
          {(piece || machine) && g.stage === 'look' && <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm ui-tour__more" aria-label={t('walk.more')} onClick={() => (machine ? openStation(machine) : piece && current()?.openPiece(piece))}><IconInfo /> <span className="ui-tour__more-long">{t('walk.more')}</span><span className="ui-tour__more-short">{t('walk.moreShort')}</span></button>}
        </>}
      </div>
    </section>
  )
}
