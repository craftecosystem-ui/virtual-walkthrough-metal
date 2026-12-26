import { setting } from '../sutradhar/lines'
import { MEANT } from '../world/plan'

export const LIVE = { posMs: 200, idleMs: 4000, staleMs: 20_000, announceMs: 8000, lostMs: 24_000, goneMs: 90_000, chatEveryMs: 1500, chatBurst: 5, chatWindowMs: 20_000, chatLength: 240, chatKept: 60, most: 40 }

export interface Meta { name?: string; hand?: boolean; joined?: string | null; docent?: string | null }
export type Kind = 'announce' | 'at' | 'focus' | 'mute' | 'lower' | 'chat' | 'end'
export interface Signed { tour: string; from: string; seq: number; t: number; k: Kind; d: string; s: string }
export interface Claims { sub: string; name: string; room: string; pub: string; exp: number }
export type Status = 'connecting' | 'online' | 'lost'
export interface Wire {
  open(on: { status: (s: Status) => void; presence: (all: ReadonlyMap<string, Meta>) => void; message: (event: string, payload: unknown) => void }): void
  track(m: Meta): void
  send(event: string, payload: object): void
  close(): void
}

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function readSigned(m: unknown): Signed | null {
  if (!isObj(m)) return null
  const { tour, from, seq, t, k, d, s } = m
  if (typeof tour !== 'string' || typeof from !== 'string' || typeof d !== 'string' || typeof s !== 'string' || !Number.isSafeInteger(seq) || !Number.isFinite(t)) return null
  if (tour.length > 32 || from.length > 32 || d.length > 4096 || s.length > 200 || !['announce', 'at', 'focus', 'mute', 'lower', 'chat', 'end'].includes(k as string)) return null
  return { tour, from, seq: seq as number, t: t as number, k: k as Kind, d, s }
}
export function readPlace(m: Record<string, unknown>): { x: number; y: number; z: number; yaw: number } | null {
  const x = Number(m.x), z = Number(m.z), yaw = Number(m.y), y = typeof m.h === 'number' && Math.abs(m.h) < 100 ? m.h : MEANT.groundY(x, z); return Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(yaw) && Math.abs(x) < 200 && Math.abs(z) < 250 ? { x, y, z, yaw } : null
}

const ALG = { name: 'ECDSA', namedCurve: 'P-256' } as const, SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const
export const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...(b instanceof Uint8Array ? b : new Uint8Array(b)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0))
export async function docentKeys() { const p = await crypto.subtle.generateKey(ALG, false, ['sign', 'verify']); return { key: p.privateKey, pub: b64u(await crypto.subtle.exportKey('raw', p.publicKey)) } }
export const publicKey = (pub: string) => crypto.subtle.importKey('raw', unb64u(pub), ALG, false, ['verify'])
const bytes = (m: Omit<Signed, 's'>) => new TextEncoder().encode(`${m.tour}|${m.seq}|${m.t}|${m.k}|${m.d}`)
export const sign = async (key: CryptoKey, m: Omit<Signed, 's'>): Promise<Signed> => ({ ...m, s: b64u(await crypto.subtle.sign(SIGN, key, bytes(m))) })
export const signedBy = async (key: CryptoKey, m: Signed) => { try { return await crypto.subtle.verify(SIGN, key, unb64u(m.s), bytes(m)) } catch { return false } }

const WORDS = new Set(['fuck', 'fucker', 'shit', 'bullshit', 'bitch', 'bastard', 'asshole', 'arsehole', 'cunt', 'slut', 'whore', 'wanker', 'twat', 'motherfucker', 'nigger', 'nigga', 'faggot', 'retard', 'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'bhosdike', 'gandu', 'randi', 'harami'])
const STEMS = ['fuck', 'shit', 'bitch', 'cunt', 'wank', 'bhenchod', 'madarchod', 'chutiya'], LEET: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/g
export const tidyName = (s: unknown) => (typeof s === 'string' ? s.replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : '')
export function tidy(s: string): string {
  const own = setting('visitors', 'badWords').map((x) => x.trim().toLowerCase())
  return s.replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim().slice(0, LIVE.chatLength).replace(/[\p{L}\p{N}@$!]+/gu, (w) => {
    const n = w.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c] ?? c).replace(/(.)\1{2,}/g, '$1').replace(/[^a-z]/g, '')
    return WORDS.has(n) || own.includes(n) || own.includes(w.toLowerCase()) || STEMS.some((b) => n.startsWith(b)) ? w[0] + '•'.repeat(Math.max(2, w.length - 1)) : w
  })
}
export function limiter(max: number, ms: number) {
  const seen = new Map<string, number[]>()
  return (key: string, now: number) => { const a = (seen.get(key) ?? []).filter((t) => now - t < ms), ok = a.length < max; if (ok) a.push(now); seen.set(key, a); if (seen.size > 500) seen.delete(seen.keys().next().value as string); return ok }
}
export const rid = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('')
