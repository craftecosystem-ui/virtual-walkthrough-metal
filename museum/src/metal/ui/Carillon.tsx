'use client'
import './Carillon.css'
import { useEffect, useState } from 'react'
import { strikeBell } from '../engine/carillon'
import { onMoment } from '../engine/events'
import { useT, type Key } from '../i18n'
import { CARILLON } from '../world/carillon'
import { setPrefs, usePrefs } from './prefs'
import { besideBells, bellOfKey, CHIMES } from './chimes'
import { covered, current } from './session'

function Card() {
  const { t, room } = useT(), { sound } = usePrefs(), [hits, setHits] = useState<readonly number[]>(() => CARILLON.map(() => 0)), name = room('carillon').name
  useEffect(() => onMoment((m) => { if (m.k === 'chime') setHits((l) => l.map((n, i) => (i === m.n - 1 ? n + 1 : n))) }), [])
  useEffect(() => { // before the keys of the hour, which are the same figures
    const f = (e: KeyboardEvent) => { const n = bellOfKey(e.code); if (!n || e.ctrlKey || e.metaKey || e.altKey || covered() || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) strikeBell(n) }
    document.addEventListener('keydown', f, true); return () => document.removeEventListener('keydown', f, true)
  }, [])
  return (
    <section className="ca ui-panel ui-interactive" data-ui aria-label={name}>
      <h2>{name}</h2>
      <div className="ca-bells">
        {CHIMES.map((note, i) => (
          <button key={note} type="button" aria-label={t(`note.${note}` as Key)} aria-keyshortcuts={String(i + 1)} onClick={() => strikeBell(i + 1)}>
            <span key={hits[i]} className="ca-wave" data-hit={hits[i] > 0 || undefined} aria-hidden="true" /><b data-high={note === 'high' || undefined} aria-hidden="true">{t((note === 'high' ? 'note.sa' : `note.${note}`) as Key)}</b><kbd aria-hidden="true">{i + 1}</kbd>
          </button>
        ))}
      </div>
      {!sound && <button type="button" className="ui-info__link" onClick={() => setPrefs({ sound: true })}>{t('hud.soundPlay')}</button>}
    </section>
  )
}
/** The card of the eight bells on the Lip, for whoever stands near them. */
export function Carillon() {
  const [near, set] = useState(false)
  useEffect(() => { const k = setInterval(() => { const p = current()?.visitor.pos; set(!!p && besideBells(p)) }, 200); return () => clearInterval(k) }, [])
  return near && <Card />
}
