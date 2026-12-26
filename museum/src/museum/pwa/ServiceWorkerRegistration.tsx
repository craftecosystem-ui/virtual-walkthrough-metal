'use client'

import { lazy, Suspense, useEffect, useState } from 'react'
import { pageIsOld } from './version'

const UpdateToast = lazy(() => import('./UpdateToast'))
const HOUR = 60 * 60 * 1000

export function ServiceWorkerRegistration() {
  const [old, setOld] = useState(false)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.active?.scriptURL.endsWith('/sw.js') && void r.unregister()))
      return
    }
    const register = () => { navigator.serviceWorker?.register('/sw.js', { scope: '/' }).catch(() => { }) }
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
    const page = location.href; let looked = Date.now(), said = false
    const look = async () => {
      if (said || document.hidden || Date.now() - looked < HOUR) return
      looked = Date.now()
      if (await pageIsOld(page)) { said = true; setOld(true) }
    }
    const timer = window.setInterval(() => void look(), 60 * 1000), back = () => void look()
    document.addEventListener('visibilitychange', back)
    return () => {
      said = true
      window.clearInterval(timer)
      window.removeEventListener('load', register)
      document.removeEventListener('visibilitychange', back)
    }
  }, [])

  if (!old) return null
  return <Suspense fallback={null}><UpdateToast onNow={() => window.location.reload()} onLater={() => setOld(false)} /></Suspense>
}
