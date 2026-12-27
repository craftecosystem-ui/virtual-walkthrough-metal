'use client'
/** A game, opened at its station. Each is downloaded only when someone sits down to it. The museum rests meanwhile: the dialog it opens in sees to that (ui/StationPanel). */
import { lazy, Suspense, useCallback, type ComponentType } from 'react'
import { useT } from '../i18n'
import { stamp } from '../ui/passport'
import type { PanelProps } from '../ui/StationPanel'
import type { GameProps } from './ui'
import './games.css'

const GAMES: Record<string, ComponentType<GameProps>> = { 'game-strike': lazy(() => import('./strike/Strike')), 'game-pour': lazy(() => import('./pour/Pour')), 'game-raise': lazy(() => import('./raise/Raise')), 'game-chase': lazy(() => import('./chase/Chase')),
  'game-thread': lazy(() => import('./thread/Thread')), 'game-inlay': lazy(() => import('./inlay/Inlay')), 'game-wire': lazy(() => import('./wire/Wire')), 'game-coin': lazy(() => import('./coin/Coin')) }
export default function Panel({ station }: PanelProps) {
  const { t } = useT(), Game = GAMES[station.id], done = useCallback(() => { stamp(station.id) }, [station.id])
  if (!Game) return null
  return <Suspense fallback={<p className="gm-wait" role="status">{t('station.loading')}</p>}><Game onDone={done} /></Suspense>
}
