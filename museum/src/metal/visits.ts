import { api, checkBackend, type AnalyticsEvent, type AnalyticsEventType } from '../museum/api/client'
import { newSessionId } from '../museum/analytics/ids'
import { createOutbox } from '../museum/analytics/outbox'
import type { Engine } from './engine/engine'
import { get, subscribe } from './engine/state'
import { onStamp } from './ui/passport'

const KEY = 'metal.visit'
const visitId = () => { try { const had = sessionStorage.getItem(KEY); if (had) return had; const id = newSessionId(); sessionStorage.setItem(KEY, id); return id } catch { return newSessionId() } }
const secs = (ms: number) => Math.round(ms / 100) / 10

export function countVisit(e: Engine): () => void {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl || new URLSearchParams(location.search).has('noanalytics')) return () => {}
  const id = visitId(), box = createOutbox({ send: (b) => api.analytics.send(id, b.id, b.events), beacon: (b) => api.analytics.beacon(id, b.id, b.events) })
  let on = true, ready = false, entered = false, zone = '', zoneAt = 0, open: string | null = null, openAt = 0, near: string | null = null, film = false
  const track = (type: AnalyticsEventType, extra: Partial<AnalyticsEvent> = {}) => { if (on) box.push({ ...extra, type, t: Date.now() }) }
  const leaveRoom = () => { const d = Date.now() - zoneAt; if (zone && d >= 1000) track('zone_dwell', { zone, seconds: secs(d) }); zoneAt = Date.now() }
  const leaveWork = () => { const d = Date.now() - openAt; if (open && d >= 500) track('item_dwell', { itemKind: 'object', itemId: open, zone, seconds: secs(d) }); openAt = Date.now() }
  const look = () => {
    const s = get()
    if (s.phase === 'loading' || s.phase === 'ready') return
    if (!entered) { entered = true; track('session_start', { tier: s.tier }) }
    if (s.phase === 'film' && !film) { film = true; if (e.film.end > 60) track('tour_start') }
    if (s.phase !== 'film' && film) { film = false; if (e.film.end > 60 && e.film.t >= e.film.end - 0.5) track('tour_complete') }
    if (s.zone !== zone && s.phase !== 'film') { leaveRoom(); zone = s.zone; track('zone_enter', { zone }) }
    if (s.open !== open) { leaveWork(); open = s.open; if (open) track('inspect_open', { itemKind: 'object', itemId: open, zone }) }
    if (s.near !== near) { near = s.near; if (near) track('item_view', { itemKind: 'object', itemId: near, zone }) }
  }
  const seals = onStamp((itemId) => track('stamp', { itemId, zone: get().zone }))
  const off = subscribe(look), r1 = (v: number) => Math.round(v * 10) / 10
  const steps = setInterval(() => { if (entered && get().phase === 'walk' && document.visibilityState === 'visible') track('pos', { x: r1(e.visitor.pos.x), z: r1(e.visitor.pos.z), zone: get().zone }) }, 2000)
  const post = setInterval(() => { if (ready && on) box.flush() }, 10_000)
  const hide = () => { if (document.visibilityState === 'hidden') { leaveRoom(); leaveWork(); if (ready && on) box.flushAll() } else { zoneAt = openAt = Date.now() } }
  document.addEventListener('visibilitychange', hide)
  void checkBackend().then((ok) => { on = ok; ready = true; if (!ok) box.clear() }).catch(() => { on = false })
  return () => { leaveRoom(); leaveWork(); if (ready && on) box.flushAll(); on = false; off(); seals(); clearInterval(steps); clearInterval(post); document.removeEventListener('visibilitychange', hide) }
}
