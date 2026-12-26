import type { Vec3 } from './museum'
import type { SurfaceId } from './layout'
import type { ContentI18n } from '../i18n/core'

export type SpeakerChannel = 'FL' | 'FR' | 'C' | 'LFE' | 'SL' | 'SR' | 'BL' | 'BR'

export interface VideoConfig {
  id: string
  title: string
  description?: string
  src: string
  poster?: string
  placement: { surface: SurfaceId; at: number; centerHeight: number }
  width: number
  screen: 'flat' | 'led-wall' | 'curved'
  curveDeg?: number
  audio: {
    mode: 'spatial' | 'surround' | 'none'
    volume: number
    refDistance: number
    rolloff: number
    maxDistance: number
    speakers?: { channel: SpeakerChannel; position: Vec3 }[]
    channels?: 2 | 6 | 8
    reverb?: number
  }
  lightSpill?: boolean
  playback: 'proximity' | 'always' | 'click'
  activationDistance?: number
  zone?: string
  loop: boolean
  placeholder?: boolean
  kind?: 'wall' | 'portrait'
  stand?: { x: number; z: number; rotationDeg: number }
  cropAspect?: number
  alt?: string
  i18n?: ContentI18n<'title' | 'description' | 'alt'>
}

export const VIDEOS: VideoConfig[] = []
