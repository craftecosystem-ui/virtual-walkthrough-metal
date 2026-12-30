'use client'
import './GongCard.css'
import './Strike.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { tell } from '../engine/events'
import { get } from '../engine/state'
import { useT, type Key } from '../i18n'
import { answers, isBell, NOTE, type BellId } from '../sound/tuning'
import { PLAN } from '../world/plan'
import { setPrefs, usePrefs } from './prefs'
import { covered, current, nearest } from './session'
import { useAimed } from './useAimed'

type Metal = BellId | 'cymbals'
const REST = 700, GATE = 7
function here(): Metal | null {
  const e = current(), z = get().zone; if (!e) return null
  return isBell(z) ? z : z === 'cymbals' && Math.abs(e.visitor.pos.z - PLAN.gate.z) < GATE ? 'cymbals' : null
}

function Card({ at }: { at: Metal }) {
  const { t, room } = useT(), { sound } = usePrefs(), [hits, setHits] = useState(0), last = useRef(-REST), bell = at === 'cymbals' ? null : at
  const strike = useCallback(() => { const now = performance.now(); if (now - last.current < REST) return; last.current = now; tell(bell ? { k: 'bell', id: bell, hard: 0.8 } : { k: 'cymbals' }); setHits((n) => n + 1) }, [bell])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || covered() || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return; e.preventDefault(); strike() }
    document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f)
  }, [strike])
  const name = room(at).name, card = useRef<HTMLElement>(null), aimed = useAimed(card, strike)
  const [told, tellIt] = useState(false); useEffect(() => { if (!hits) return; const on = setTimeout(() => tellIt(true)), off = setTimeout(() => tellIt(false), 9000); return () => { clearTimeout(on); clearTimeout(off) } }, [hits]) // on a small screen the card opens for what it says
  return (
    <section ref={card} onClick={aimed} className="sk ui-panel ui-interactive" data-ui data-metal={at} data-told={told || undefined} data-close={!!nearest() || undefined} aria-label={name}>
      <header><h2>{name}</h2><p role="status">{hits > 0 && (bell ? <>{t('bell.note', { name, note: t(`note.${NOTE[bell]}` as Key) })}<small>{t('bell.answer', { names: answers(bell).map((b) => room(b).name).join(', ') })}</small></> : t('cymbals.note'))}</p></header>
      <button type="button" className="gc-strike" aria-keyshortcuts="B" onClick={strike}><span key={hits} className="gc-wave" data-hit={hits > 0 || undefined} aria-hidden="true" /><b>{t(bell ? 'bell.strike' : 'cymbals.strike')}</b><kbd className="ui-kbd" aria-hidden="true">B</kbd></button>
      {!sound && <button type="button" className="ui-info__link" onClick={() => setPrefs({ sound: true })}>{t('hud.soundPlay')}</button>}
    </section>
  )
}
export function Strike() {
  const [at, set] = useState<Metal | null>(null)
  useEffect(() => { const k = setInterval(() => set(here()), 200); return () => clearInterval(k) }, [])
  return at && <Card key={at} at={at} />
}
