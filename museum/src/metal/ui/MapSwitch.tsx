'use client'
import type { ReactElement } from 'react'
import { useT } from '../i18n'
import { planShown, setPrefs, usePrefs, type MapView } from './prefs'

export const VIEWS: readonly MapView[] = ['dial', 'plan', 'near']
/** The three views as small drawings: a round instrument with its ring, a sheet with rooms, a visitor in a circle. */
const DRAWN: Record<MapView, ReactElement> = {
  dial: <><circle cx="12" cy="13.6" r="7.6" /><circle cx="12" cy="13.6" r="3" /><circle cx="12" cy="3.6" r="1.5" /><path d="M12 6v1.6M4.4 13.6h1.8M17.8 13.6h1.8M12 19.4v1.8" /></>,
  plan: <path d="M5 3.5h14v17H5zM5 10.5h6v-7M11 10.5v3M19 14h-8v6.5" />,
  near: <><circle cx="12" cy="12" r="8.5" strokeDasharray="3.2 2.14" /><path d="M12 7l3.4 8.4L12 13.6l-3.4 1.800z" fill="currentColor" stroke="none" /></>,
}
export const ViewIcon = ({ of }: { of: MapView }) => <svg className="mm-view" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DRAWN[of]}</svg>
/** The dial and the plan are two hands to draw in; near is drawn in the one chosen last. */
export const seeMap = (map: MapView, more: { plan?: boolean } = {}) => setPrefs({ map, ...(map === 'near' ? {} : { hand: map }), ...more })

/** On the small card only the drawings, since three words do not fit there in every language; their names are read out and shown on touch of the pointer. */
export function CardSwitch() {
  const { map } = usePrefs(), { t } = useT()
  return <span className="st-mapseg mm-views" role="group" aria-label={t('map.kind')}>{VIEWS.map((k) => <button key={k} type="button" data-map={k} aria-pressed={map === k} aria-label={t(`map.${k}`)} title={t(`map.${k}`)} onClick={() => seeMap(k)}><ViewIcon of={k} /></button>)}</span>
}
/** With their names, in the menu, the settings and the full plan. `card`: it also shows or hides the map in the corner. */
export function ViewChoice({ card }: { card?: boolean }) {
  const { plan, map } = usePrefs(), on = !card || planShown(plan), { t } = useT()
  return <div className="mm-choice" role="group" aria-label={t('map.kind')}>{VIEWS.map((k) => <button key={k} type="button" data-map={k} aria-pressed={on && map === k} onClick={() => seeMap(k, card ? { plan: true } : {})}><ViewIcon of={k} />{t(`map.${k}`)}</button>)}{card && <button type="button" aria-pressed={!on} onClick={() => setPrefs({ plan: false })}>{t('map.none')}</button>}</div>
}
