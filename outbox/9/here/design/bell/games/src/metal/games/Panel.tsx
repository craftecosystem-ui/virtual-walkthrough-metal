'use client'
import './games.css'
import { lazy, Suspense, useCallback, useEffect, type ComponentType } from 'react'
import { useT } from '../i18n'
import { stamp } from '../ui/passport'
import { current } from '../ui/session'
import type { Station } from '../world/plan'
import type { GameProps } from './kit/Frame'

const GAMES: Record<string, ComponentType<GameProps>> = { 'play-tune': lazy(() => import('./tune/Tune')), 'play-steel': lazy(() => import('./steel/Steel')) }
export default function Panel({ station }: { station: Station; onClose: () => void }) {
  const { t } = useT(), Game = GAMES[station.id], done = useCallback(() => { stamp(station.id) }, [station.id])
  useEffect(() => { const e = current(); e?.hold(true); return () => e?.hold(false) }, [])
  return Game ? <Suspense fallback={<p className="st-station__wait" role="status">{t('station.loading')}</p>}><Game onDone={done} /></Suspense> : null
}
