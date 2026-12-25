import { FILM } from '../i18n/en'

export interface Still { yaw: number; say: string; secs: number }
export const OPENING: readonly Still[] = [{ yaw: 180, say: FILM[3], secs: 7 }, { yaw: 0, say: FILM[4], secs: 11 }]
const DARK = 0.35
export class Opening {
  private t = 0
  private i = 0
  private left = false
  constructor(private readonly stills: readonly Still[] = OPENING) {}
  get on() { return this.i < this.stills.length }
  get still(): Still | null { return this.stills[this.i] ?? null }
  get shade() { const s = this.still; if (!s) return 0; return Math.max(0, Math.min(1, Math.max(1 - this.t / DARK, 1 - (s.secs - this.t) / DARK))) }
  leave() { this.left = true }
  step(dt: number): boolean {
    const s = this.still; if (!s) return false
    if (this.left && this.t < s.secs - DARK) this.t = Math.max(s.secs - DARK, s.secs - this.t)
    this.t += dt; if (this.t < s.secs) return false
    this.i = this.left ? this.stills.length : this.i + 1; this.t = 0; return true
  }
}
export const pressed = (sources: Iterable<{ gamepad?: { buttons: readonly { pressed: boolean }[]; axes: readonly number[] } | null }>) => { for (const s of sources) if (s.gamepad?.buttons.some((b) => b.pressed) || s.gamepad?.axes.some((a) => Math.abs(a) > 0.6)) return true; return false }
