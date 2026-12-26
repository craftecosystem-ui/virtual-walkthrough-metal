import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { zoneAt, type ZoneId } from '../config/layout'
import { perchZone } from '../navigation/perch'
import { useMuseum } from '../state/store'
import { visitor } from '../state/visitor'

export type KnownCue =
  | 'arrival:eye'
  | 'reveal:turn'
  | 'court:mandala'
  | 'court:drip'
  | 'strata:sweep'
  | 'theatre:firing'
  | 'theatre:kilnFilm'
  | 'theatre:dim'
  | 'weather:monsoon'
  | 'night:diyas'
  | 'night:preview'
  | 'bells:ring'
  | 'podium:spot'
  | 'gather:oculus'
  | 'helix:chime'
  | 'music:drone'
  | 'music:pulse'
  | 'music:wind'
  | 'music:coda'
  | 'parikrama:alpana'
  | `zone-first:${ZoneId}`

export type CueId = KnownCue | (string & {})

export type CueSource = 'tour' | 'docent' | 'visitor' | 'zone' | 'replay' | 'system'

export interface CueEvent {
  id: CueId
  source: CueSource
  data?: unknown
  at: number
}

type Listener = (e: CueEvent) => void

const listeners = new Map<string, Set<Listener>>()
const ANY = '*'

export const cueHistory: CueEvent[] = []
const HISTORY = 40

export function fireCue(id: CueId, opts: { source?: CueSource; data?: unknown } = {}): CueEvent {
  const e: CueEvent = { id, source: opts.source ?? 'system', data: opts.data, at: typeof performance !== 'undefined' ? performance.now() : Date.now() }
  cueHistory.push(e)
  if (cueHistory.length > HISTORY) cueHistory.splice(0, cueHistory.length - HISTORY)
  for (const key of [id, ANY]) {
    const set = listeners.get(key)
    if (!set) continue
    for (const fn of [...set]) {
      try {
        fn(e)
      } catch (err) {
        console.error(`[spectacle] cue ${id}:`, err)
      }
    }
  }
  return e
}

export function onCue(id: CueId | '*', fn: Listener): () => void {
  let set = listeners.get(id)
  if (!set) listeners.set(id, (set = new Set()))
  set.add(fn)
  return () => {
    set.delete(fn)
  }
}

export function useCue(id: CueId | '*', fn: Listener) {
  const ref = useRef(fn)
  useEffect(() => {
    ref.current = fn
  })
  useEffect(() => onCue(id, (e) => ref.current(e)), [id])
}

const SEEN_KEY = 'clay.zonesSeen.v1'

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function writeSeen(seen: Set<string>) {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen]))
  } catch {
  }
}

export function resetZoneFirst() {
  writeSeen(new Set())
}

export function ZoneFirstCues() {
  const st = useRef({ frame: 0, zone: null as string | null, seen: null as Set<string> | null })
  useFrame(() => {
    const s = st.current
    if (s.frame++ % 8 !== 0) return
    if (useMuseum.getState().phase !== 'entered') return
    const z = perchZone() ?? zoneAt(visitor.x, visitor.z)?.id ?? null
    if (!z || z === s.zone) return
    s.zone = z
    fireCue(`zone:${z}`, { source: 'zone' })
    s.seen = readSeen()
    if (s.seen.has(z)) return
    s.seen.add(z)
    writeSeen(s.seen)
    fireCue(`zone-first:${z}` as CueId, { source: 'zone' })
  })
  return null
}
