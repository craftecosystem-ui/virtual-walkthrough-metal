'use client'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'
import { useStone } from '../engine/state'
import { Keys } from './Frame'
import { coarse, usePage } from './Hud'
import { IconCamera, IconClose } from './icons'
import { canPhotograph, closePhoto, downloadPhoto, photograph, setPage, stopPhoto } from './session'
import { capture, frame, frameName, framesHere, still, unframe } from './framed'

export function PhotoMode() {
  const { t } = useT(), walking = useStone((s) => s.phase === 'walk'), [touch] = useState(coarse), [hint, setHint] = useState(true), [awake, setAwake] = useState(true), [flash, setFlash] = useState(0), { view, live } = usePage(), [frames] = useState(framesHere), on = awake || touch
  useEffect(() => unframe, [])
  useEffect(() => {
    let idle = 0; const h = window.setTimeout(() => setHint(false), 3200), wake = () => { setAwake(true); clearTimeout(idle); idle = window.setTimeout(() => setAwake(false), 2600) }, shot = () => setFlash((n) => n + 1)
    idle = window.setTimeout(() => setAwake(false), 2600); addEventListener('pointermove', wake); addEventListener('pointerdown', wake); addEventListener('stone-shot', shot)
    return () => { clearTimeout(h); clearTimeout(idle); removeEventListener('pointermove', wake); removeEventListener('pointerdown', wake); removeEventListener('stone-shot', shot) }
  }, [])
  return (
    <div className="ui-photo">
      <div className={`ui-photo__hint ui-panel${hint ? ' is-visible' : ''}`} role="status"><IconCamera /><span><Keys text={t(touch ? 'photo.hint.touch' : 'photo.hint.desk')} /></span></div>
      {walking && frames.length > 0 && <div className={`st-frames ui-panel ui-interactive${on ? ' is-awake' : ''}`} role="group" aria-label={t('frame.title')} onFocus={() => setAwake(true)}>
        {frames.map((f) => <button key={f.id} type="button" aria-pressed={view === f.id} onClick={() => frame(f.id)}>{t(frameName(f.id))}</button>)}
      </div>}
      {live && <p className={`st-tracing ui-panel${live.k < 1 || on ? ' is-on' : ''}`} role="status">{live.k <= 0 ? t('live.trace.rest') : live.k < 1 ? <>{t('live.trace.busy')} <progress max={1} value={live.k} /></> : t('live.trace.done')}</p>}
      <div className={`ui-photo__bar ui-panel ui-interactive${on ? ' is-awake' : ''}`} onFocus={() => setAwake(true)}>
        <button type="button" className="ui-photo__shutter" aria-keyshortcuts="Enter" onClick={() => void capture()}><span aria-hidden="true" />{t('photo.capture')}</button>
        {walking && canPhotograph() && <button type="button" className="ui-icon-btn st-trace" aria-pressed={!!live} aria-keyshortcuts="R" title={t('live.trace.note')} onClick={() => still(!live)}>{t('live.trace')}</button>}
        {walking && canPhotograph() && !live && <button type="button" className="ui-icon-btn st-trace" title={t('photo.trace.note')} onClick={() => void photograph()}>{t('photo.trace')}</button>}
        <button type="button" className="ui-icon-btn" aria-label={t('photo.exit')} onClick={() => setPage({ shoot: false })}><IconClose /></button>
      </div>
      {flash > 0 && <div key={flash} className="ui-photo__flash" aria-hidden="true" />}
    </div>
  )
}

export function Photo() {
  const { photo } = usePage(), { t } = useT(), ref = useRef<HTMLDialogElement>(null), open = !!photo
  useEffect(() => { const d = ref.current; if (!open || !d) return; if (!d.open) d.showModal(); return () => d.close() }, [open])
  if (!photo) return null
  const { stage, k, url, room } = photo, percent = Math.round(k * 100)
  if (stage === 'done') return (
    <dialog ref={ref} key="done" data-ui className="st-photo st-photo--done" aria-labelledby="st-photo-title" onCancel={(e) => { e.preventDefault(); closePhoto() }}>
      <img src={url} alt={t('photo.alt', { room })} />
      <div><h2 id="st-photo-title">{t('photo.done')}</h2><p>{t('photo.done.text')}</p>
        <p className="st-row"><button type="button" autoFocus className="st-btn st-btn--lit" onClick={downloadPhoto}>{t('sheet.download')}</button><button type="button" className="st-btn" onClick={closePhoto}>{t('photo.back')}</button></p></div>
    </dialog>
  )
  return (
    <dialog ref={ref} key="work" data-ui className="st-photo" aria-labelledby="st-photo-title" onCancel={(e) => { e.preventDefault(); stopPhoto() }}>
      <div role="status"><h2 id="st-photo-title">{t(stage === 'preparing' ? 'photo.preparing' : stage === 'stopping' ? 'photo.stopping' : 'photo.tracing')}</h2>
        <p>{t(stage === 'preparing' ? 'photo.preparing.text' : stage === 'stopping' ? 'photo.stopping.text' : 'photo.tracing.text')}</p></div>
      <progress aria-label={t('bar.photo')} max={100} {...(stage === 'tracing' ? { value: percent } : {})} />
      <button type="button" autoFocus className="st-btn" disabled={stage === 'stopping'} onClick={stopPhoto}>{t('photo.cancel')}</button>
    </dialog>
  )
}
