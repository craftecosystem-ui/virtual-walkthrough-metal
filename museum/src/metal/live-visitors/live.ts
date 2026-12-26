import { useSyncExternalStore } from 'react'
import { SITE } from '../../site'
import type { Engine } from '../engine/engine'
import { get } from '../engine/state'
import { tr } from '../i18n'
import { setting } from '../sutradhar/lines'
import { getDesk } from '../ui/desk'
import { getPage, walkWith } from '../ui/session'
import { isObj, type Claims } from './protocol'
import type { LiveSession, View } from './session'

const URL_ = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim(), KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim()
export const ROOM = ((process.env.NEXT_PUBLIC_LIVE_ROOM ?? '').trim() || SITE.liveRoom).toLowerCase()
const tabs = () => process.env.NODE_ENV !== 'production' && new URLSearchParams(location.search).get('live') === 'tabs'
export const liveExists = () => typeof window !== 'undefined' && setting('visitors', 'live') && (tabs() || (!!URL_ && !!KEY && !new URLSearchParams(location.search).has('nolive')))

let session: LiveSession | null = null
const subs = new Set<() => void>(), told = () => subs.forEach((f) => f())
export const live = () => session
export const useLive = (): View | null => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => session?.view ?? null, () => null)
const nameOf = () => { const u = getDesk().user; if (u) return u.displayName.slice(0, 40); try { let n = sessionStorage.getItem('metal.guest'); if (!n) sessionStorage.setItem('metal.guest', (n = String(10 + Math.floor(Math.random() * 90)))); return `${tr().t('live.visitor')} ${n}` } catch { return tr().t('live.visitor') } }

const verify = async (token: string): Promise<Claims | null> => {
  const r = await fetch(`/api/live/verify?token=${encodeURIComponent(token)}`, { credentials: 'omit', cache: 'no-store' }); if (!r.ok) return null
  const j: unknown = await r.json(); if (!isObj(j) || j.ok !== true || !isObj(j.claims)) return null
  const { sub, name, room, pub, exp } = j.claims; return typeof sub === 'string' && typeof name === 'string' && typeof room === 'string' && typeof pub === 'string' && typeof exp === 'number' ? { sub, name, room, pub, exp } : null
}
const mint = async (pub: string) => {
  const r = await fetch('/api/live/token', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room: ROOM, pub }) }); if (!r.ok) return null
  const j: unknown = await r.json(); return isObj(j) && typeof j.token === 'string' && isObj(j.claims) && typeof j.claims.exp === 'number' ? { token: j.token, exp: j.claims.exp } : null
}
const pretend = { mint: async (pub: string) => { const exp = Date.now() / 1000 + 1800; return { token: JSON.stringify({ sub: 'tab', name: nameOf(), room: ROOM, pub, exp }), exp } }, verify: async (t: string) => JSON.parse(t) as Claims }

export async function openLive(e: Engine): Promise<() => void> {
  const [{ LiveSession: S }, { betweenTabs, realtime }, { Lights }] = await Promise.all([import('./session'), import('./wire'), import('./lights')]), stub = tabs()
  let s: LiveSession | null = null, wire: import('./protocol').Wire | null = null
  s = new S({ open: (on) => queueMicrotask(() => { wire = stub ? betweenTabs(ROOM, s!.id) : realtime(URL_, KEY, ROOM, s!.id); wire.open(on) }), track: (m) => wire?.track(m), send: (k, p) => wire?.send(k, p), close: () => wire?.close() }, {
    room: ROOM, now: () => Date.now(), name: nameOf, open: () => get().open, ...(stub ? pretend : { mint, verify }),
    here: () => ((get().phase === 'walk' || get().phase === 'inspect') && document.visibilityState === 'visible' ? { x: e.visitor.pos.x, y: e.visitor.pos.y, z: e.visitor.pos.z, yaw: ((((e.visitor.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI } : null),
  })
  const me = s, lights = new Lights(e, () => me.peers.values()), off = me.subscribe(told); session = me; told()
  let walked = 0
  const beat = setInterval(() => { me.tick(); const p = me.leader(), now = performance.now(); if (p && now - walked > 450) { walked = now; walkWith(p) } }, 100)
  const free = () => me.follow(false), keys = (k: KeyboardEvent) => { if (/^(Key[WASD]|Arrow(Up|Down))$/.test(k.code) && !k.ctrlKey && !k.metaKey && !/INPUT|TEXTAREA|SELECT/.test((k.target as HTMLElement).tagName) && !getPage().sheet && get().phase === 'walk') free() }
  let x = 0, y = 0; const down = (k: PointerEvent) => { x = k.clientX; y = k.clientY }, up = (k: PointerEvent) => { if (get().phase === 'walk' && Math.hypot(k.clientX - x, k.clientY - y) < 8) free() }, stick = setInterval(() => { if (Math.hypot(e.visitor.stick.x, e.visitor.stick.y) > 0.2) free() }, 200), bye = () => me.close()
  addEventListener('keydown', keys); e.canvas.addEventListener('pointerdown', down); e.canvas.addEventListener('pointerup', up); addEventListener('pagehide', bye)
  return () => { clearInterval(beat); clearInterval(stick); removeEventListener('keydown', keys); e.canvas.removeEventListener('pointerdown', down); e.canvas.removeEventListener('pointerup', up); removeEventListener('pagehide', bye); off(); me.close(); lights.dispose(); if (session === me) { session = null; told() } }
}
