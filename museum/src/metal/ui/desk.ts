import { useSyncExternalStore } from 'react'
import { api, ApiError, checkBackend, type User } from '../../museum/api/client'
import { googleSignedOut } from '../../museum/api/google'
import type { Key } from '../i18n'

export interface Desk { online: boolean | null; user: User | null; kept: ReadonlySet<string> }
const KEY = 'metal.kept', ID = /^[a-z0-9][a-z0-9_-]{0,99}$/i
let desk: Desk = { online: null, user: null, kept: new Set() }, begun = false
const subs = new Set<() => void>(), put = (p: Partial<Desk>) => { desk = { ...desk, ...p }; subs.forEach((f) => f()) }
const local = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && ID.test(x)) : [] } catch { return [] } }
const store = (ids: Iterable<string>) => { try { localStorage.setItem(KEY, JSON.stringify([...ids])) } catch { } }
export const getDesk = () => desk
export const useDesk = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getDesk, getDesk)

export async function openDesk() {
  if (begun) return
  begun = true; put({ kept: new Set(local()) })
  const online = await checkBackend(); put({ online }); if (!online) return
  try { const u = await api.auth.me(); if (u) await welcome(u) } catch { }
}
async function welcome(user: User) {
  put({ user })
  try {
    const mine = local(), theirs = (await api.favorites.list()).filter((f) => f.itemKind === 'object').map((f) => f.itemId), add = mine.filter((id) => !theirs.includes(id))
    await Promise.all(add.map((id) => api.favorites.add('object', id).catch(() => {})))
    store([]); put({ kept: new Set([...theirs, ...add]) })
  } catch { }
}
const why = (e: unknown): Key => { const s = e instanceof ApiError ? e.status : 0; return s === 401 ? 'account.wrong' : s === 409 ? 'account.taken' : s === 429 ? 'account.many' : s === 0 || s >= 500 ? 'account.offline' : 'account.failed' }
const attempt = async (f: () => Promise<User>): Promise<Key | null> => { try { await welcome(await f()); return null } catch (e) { return why(e) } }
export const signIn = (email: string, password: string) => attempt(() => api.auth.login(email.trim(), password))
export const join = (email: string, password: string, name: string) => attempt(async () => { await api.auth.register(email.trim(), password, name.trim()); return api.auth.login(email.trim(), password) })
export const signInWithGoogle = (credential: string) => attempt(() => api.auth.google(credential))
export async function signOut() { try { await api.auth.logout() } catch { } googleSignedOut(); store([]); put({ user: null, kept: new Set() }) }

export async function keep(id: string) {
  const had = desk.kept.has(id), next = new Set(desk.kept); if (had) next.delete(id); else next.add(id)
  put({ kept: next })
  if (!desk.user) return store(next)
  try { await (had ? api.favorites.remove('object', id) : api.favorites.add('object', id)) } catch { const back = new Set(desk.kept); if (had) back.add(id); else back.delete(id); put({ kept: back }) }
}
