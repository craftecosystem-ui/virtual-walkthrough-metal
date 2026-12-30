'use client'
import './GongVoice.css'
import { useEffect, useSyncExternalStore } from 'react'
import { useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { getEcho, onEcho, startEcho, stopEcho } from '../sound/echo'
import { setting } from '../sutradhar/lines'
import { usePage } from './Hud'
import { setPrefs, usePrefs } from './prefs'

const SAYS = { off: 'gong.voice.note', asking: 'gong.voice.asking', listening: 'gong.voice.speak', hearing: 'gong.voice.hears', answering: 'gong.voice.answers', waiting: 'gong.voice.waits' } as const satisfies Record<string, Key>

/** The microphone everybody knows: "mic" of Google's Material Icons, Apache 2.0, as it is, in every state. */
const Mic = () => <svg className="gv-mic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" /></svg>

/** In the gong's card: one's own voice, as the great bell gives it back. The microphone is on only while this can be seen, and only after a press on it. */
export function GongVoice() {
  const { t } = useT(), { sound } = usePrefs(), { ready, state, why } = useSyncExternalStore(onEcho, getEcho, getEcho), on = state !== 'off', page = usePage(), walks = useStone((s) => s.phase === 'walk')
  const may = setting('sound', 'echo'), free = may && walks && sound && !(page.sheet || page.station || page.photo || page.card || page.film || page.guide || page.aloft)
  useEffect(() => { if (!free) stopEcho() }, [free])
  useEffect(() => stopEcho, [])
  if (!may) return null
  if (!sound) return <div className="gv"><button type="button" className="ui-info__link" onClick={() => setPrefs({ sound: true })}>{t('hud.soundPlay')}</button></div>
  if (!free && !on) return null
  return (
    <div className="gv" data-on={on || undefined} data-state={state}>
      <button type="button" className="gv-press" aria-pressed={on} aria-describedby="gv-says" disabled={!ready} onClick={(e) => { if (e.detail) e.currentTarget.blur(); if (on) stopEcho(); else void startEcho() }}><Mic /><span>{t(on && state !== 'asking' ? 'gong.voice.on' : 'gong.voice')}</span></button>
      <p id="gv-says" role="status">{t(!on && why ? `gong.voice.${why}` as Key : SAYS[state])}</p>
    </div>
  )
}
