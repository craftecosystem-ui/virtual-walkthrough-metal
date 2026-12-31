'use client'
import { useState } from 'react'
import { useT } from '../i18n'
import { bySoftware } from './chip'
import { chipName, gradeOf, setPrefs, usePrefs } from './prefs'

/** On a machine without a graphics chip the museum begins on Low by itself. Whoever has chosen more keeps it, waits long, and is offered Low while waiting. An address that names the quality is left alone. */
export function useLighter() { const { quality } = usePrefs(), [soft] = useState(() => typeof window !== 'undefined' && !new URLSearchParams(location.search).has('quality') && bySoftware(chipName())); return soft && quality !== 'auto' && gradeOf(quality) !== 'low' }
export function Lighter({ className }: { className: string }) {
  const { t } = useT(), on = useLighter(); return on ? <button type="button" className={className} onClick={() => setPrefs({ quality: 'low' })}>{t('hud.quality', { label: t('quality.low') })}</button> : null
}
