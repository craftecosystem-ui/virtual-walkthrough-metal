'use client'
import { useEffect, useState } from 'react'
import { get, useStone } from '../engine/state'
import { useT, tr } from '../i18n'
import { current, setPage, toast } from '../ui/session'

let running = false
export function useHeadset(): boolean {
  const [yes, set] = useState(false)
  useEffect(() => { let on = true; navigator.xr?.isSessionSupported('immersive-vr').then((ok) => { if (on) set(ok) }).catch(() => {}); return () => { on = false } }, [])
  return yes
}
export async function enterHeadset() {
  const e = current(); if (!e || running || get().phase !== 'walk') return
  if (!(await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false))) { toast(tr().t('vr.none'), 9000); return }
  if (!navigator.xr) return
  running = true; let s: XRSession | null = null
  try { s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); setPage({ sheet: null, station: null }); const { runHeadset } = await import('./rig'); await runHeadset(e, s, () => { running = false }) } catch (x) { console.warn('[stone] headset', x); running = false; void s?.end().catch(() => {}); toast(tr().t('vr.failed')) }
}
export function HeadsetSection() { const { t } = useT(), walks = useStone((s) => s.phase === 'walk'); return walks && <div className="ui-a11y st-set"><h3 className="ui-kicker">{t('vr.enter')}</h3><p className="st-hint">{t('vr.note')}</p><p><button type="button" className="st-btn st-btn--lit" onClick={() => void enterHeadset()}>{t('vr.enter')}</button></p></div> }
