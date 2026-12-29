import type { Engine } from '../engine/engine'
import { get } from '../engine/state'
import { onStamp } from './passport'
import { onMoment } from '../engine/events'
import type { Cue, Work } from '../sound'
import { tr } from '../i18n'
import { getPage } from './session'
import { onTalk, Speaker } from './voice'

export interface Sound { start(): void; quiet(on: boolean): void; volume(v: number): void; cue(c: Cue): void; work(c: string): void; speak(on: boolean): void; dispose(): void }
const tools = new Set<() => void>()
export const onWork = (f: () => void) => { tools.add(f); return () => { tools.delete(f) } }
export const atWork = () => { for (const f of tools) f() }
export async function openSound(e: Engine): Promise<Sound> {
  const { Soundscape, Narrator, WORK } = await import('../sound')
  const s = new Soundscape({ quality: e.tier === 'low' ? 'low' : 'high' }), n = new Narrator((on) => s.duck(on), () => e.film.stops), other = new Speaker(() => e.film.stops, (on) => s.duck(on))
  const deafM = onMoment((m) => (m.k === 'mark' ? s.cue('seal') : s.moment(m))), deafS = onStamp(() => s.cue('seal')), deafT = onTalk((on) => s.duck(on)), deaf = () => { deafM(); deafS(); deafT() }
  let raf = 0, last = performance.now(), x = 0, z = 0, dead = false
  const tick = (t: number) => {
    if (dead) return
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (t - last) / 1000), c = e.camera, m = c.matrixWorld.elements, walking = get().phase === 'walk'; last = t
    const speed = walking && dt > 0 ? Math.min(7, Math.hypot(c.position.x - x, c.position.z - z) / dt) : 0; x = c.position.x; z = c.position.z
    s.update({ x, y: c.position.y, z, yaw: Math.atan2(-m[8], m[10]), zone: get().zone, hour: get().hour, speed, dt, ...e.weather.now, chosen: get().rain })
    const w = tr(), film = get().phase === 'film', mine = film && aloud && w.lang !== 'en'
    /* moved along, or another film: what is said now is said anew; and a film that stands still says nothing */ if (film && (Math.abs(e.film.t - said) > 1.5 || e.film.tour !== long)) { n.stop(); other.stop() } said = e.film.t; long = e.film.tour; const rests = film && getPage().paused; if (rests !== hush && typeof speechSynthesis !== 'undefined') { hush = rests; if (rests) speechSynthesis.pause(); else speechSynthesis.resume() }
    if (n.enabled !== (aloud && w.lang === 'en')) n.setEnabled(aloud && w.lang === 'en')
    if (film) n.update(e.film.t); else if (speechOn && n.enabled) n.stop()
    if (mine) other.update(e.film.t, w); else other.stop()
    speechOn = film
  }
  let speechOn = false, aloud = false, said = 0, long = false, hush = false
  raf = requestAnimationFrame(tick)
  const work = (c: string) => { if ((WORK as readonly string[]).includes(c)) s.work(c as Work, [e.camera.position.x, e.camera.position.y, e.camera.position.z]) }
  return { work, start: () => void s.start().catch(() => {}), quiet: (on) => s.mute(on), volume: (v) => s.setVolume(v), cue: (c) => s.cue(c), speak: (on) => { aloud = on; n.setEnabled(on && tr().lang === 'en') }, dispose: () => { dead = true; deaf(); cancelAnimationFrame(raf); n.stop(); other.stop(); s.dispose() } }
}
