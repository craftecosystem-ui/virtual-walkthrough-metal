import { get } from './state'
import { setting } from '../sutradhar/lines'
export const TREMOR = {
  seal: 28,
  floor: 8, no: [14, 50, 14], work: 12, run: 6, mark: [18, 40, 18], splash: 22, climb: 12, land: 20,
} as const
export const canBuzz = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches && setting('walking', 'buzz')
export function buzz(k: keyof typeof TREMOR, more = 1) {
  if (!get().buzz || get().still || !canBuzz()) return
  const t = TREMOR[k]; try { navigator.vibrate(typeof t === 'number' ? Math.round(t * more) : [...t]) } catch { }
}
