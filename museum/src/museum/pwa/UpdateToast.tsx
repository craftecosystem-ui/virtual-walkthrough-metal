'use client'
import { useEffect, useState } from 'react'
import { langInLink, speakIn, useT } from '../../metal/i18n'
import { getPrefs } from '../../metal/ui/prefs'
import '../amenities/amenities.css'

export default function UpdateToast({ onNow, onLater }: { onNow: () => void; onLater: () => void }) {
  const w = useT(), { t } = w, [busy, setBusy] = useState(false)
  useEffect(() => { void speakIn(langInLink() ?? getPrefs().lang) }, [])
  return (
    <div className="ui-sw-toast st-tongue" role="status" lang={w.lang}>
      <span>{t('update.here')}</span>
      <button type="button" className="ui-btn" disabled={busy} aria-busy={busy} onClick={() => { setBusy(true); setTimeout(onNow, 100) }}>{busy ? t('account.wait') : t('update.now')}</button>
      <button type="button" className="ui-btn ui-btn--ghost" disabled={busy} onClick={onLater}>{t('update.later')}</button>
    </div>
  )
}
