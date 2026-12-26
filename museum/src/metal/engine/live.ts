import type * as THREE from 'three'
import type { Station } from '../world/plan'
import type { Tier } from './state'

export interface Surface { color?: string; map?: THREE.Texture | null; normalMap?: THREE.Texture | null; polish?: number; bend?: string; head?: string; uniforms?: Record<string, THREE.IUniform> }
export interface LiveKit {
  tier: Tier
  surface: (s: Surface) => THREE.Material
  load: (url: string) => Promise<THREE.Group>
  contact: (hx: number, hz: number) => THREE.Mesh
  sound: (cue: string) => void
}
export interface Live {
  root: THREE.Object3D
  t: number
  playing: boolean
  seconds: number
  steps: { at: number; name: string; text: string }[]
  update: (dt: number) => void
  dispose: () => void
}
export type LiveMaker = (station: Station, kit: LiveKit) => Promise<Live>
