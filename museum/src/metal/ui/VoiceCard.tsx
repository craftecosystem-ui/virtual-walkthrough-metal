'use client'
import './Carillon.css'
import './Voice.css'
import { useEffect, useState } from 'react'
import { onMoment } from '../engine/events'
import { get } from '../engine/state'
import { strikeVoice } from '../engine/voice'
import { useT } from '../i18n'
import { besideSounders, SOUNDERS } from '../world/voice'
import { setPrefs, usePrefs } from './prefs'
import { covered, current } from './session'

function Card({ near, far }: { near: number; far: number }) {
  const { t, room } = useT(), { sound } = usePrefs(), [hits, setHits] = useState<readonly number[]>(() => SOUNDERS.map(() => 0)), half = SOUNDERS[near].half, name = room(half).name, what = half === 'struck' ? 'gong' : 'horn'
  useEffect(() => onMoment((m) => { if (m.k === 'sounder') setHits((l) => l.map((n, i) => (i === m.i ? n + 1 : n))) }), [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || covered() || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return; e.preventDefault(); strikeVoice(near, get().still) }
    document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f)
  }, [near])
  // each gong keeps its button while one walks from one to the other, so that nothing changes its place under a finger
  return (
    <section className="ca vo ui-panel ui-interactive" data-ui data-half={half} aria-label={name}>
      <h2>{name}</h2>
      <div className="ca-bells">
        {[near, far].sort((a, b) => a - b).map((i) => (
          <button key={i} type="button" aria-label={t(`voice.${what}.${i === near ? 'near' : 'far'}`)} aria-keyshortcuts={i === near ? 'B' : undefined} onClick={() => strikeVoice(i, get().still)}>
            <span key={hits[i]} className="ca-wave" data-hit={hits[i] > 0 || undefined} aria-hidden="true" /><b aria-hidden="true">{t(i === near ? 'voice.near' : 'voice.far')}</b>{i === near && <kbd aria-hidden="true">B</kbd>}
          </button>
        ))}
      </div>
      {!sound && <button type="button" className="ui-info__link" onClick={() => setPrefs({ sound: true })}>{t('hud.soundPlay')}</button>}
    </section>
  )
}
/** The card of the two gongs, or of the two great horns, for whoever stands near one of them. */
export function VoiceCard() {
  const [at, set] = useState<readonly [number, number] | null>(null)
  useEffect(() => { const k = setInterval(() => { const p = current()?.visitor.pos, b = p ? besideSounders(p) : null; set((was) => (was?.[0] === b?.[0] ? was : b)) }, 200); return () => clearInterval(k) }, [])
  return at && <Card near={at[0]} far={at[1]} />
}
