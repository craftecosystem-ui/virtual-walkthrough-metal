import { linesOf } from '../content/film'
import type { FilmStop } from '../content/types'
import { bcp47, filmIn, type Lang, type Tongue } from '../i18n/core'
import { voiceFor } from '../sound/voices'
import { setting } from '../sutradhar/lines'
import { getPrefs } from './prefs'

const synth = () => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis)
const pick = (l: Lang) => { const all = (synth()?.getVoices() ?? []).filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(l)); return voiceFor(l, all) ?? all[0] ?? null }
export const onVoices = (f: () => void) => { const s = synth(); s?.addEventListener?.('voiceschanged', f); return () => s?.removeEventListener?.('voiceschanged', f) }
export const hasVoice = (l: Lang) => l === 'en' || !!pick(l)

const ears = new Set<(on: boolean) => void>()
export const onTalk = (f: (on: boolean) => void) => { ears.add(f); return () => { ears.delete(f) } }
export function talk(text: string, l: Lang, done: () => void): (() => void) | null {
  const s = synth(), v = pick(l); if (!s || !Speaker.available || !hasVoice(l)) return null
  const parts = text.match(/[^.!?।۔؟꯫᱾]+[.!?।۔؟꯫᱾]*\s*/g) ?? [text]; let on = true, i = 0
  const end = () => { if (!on) return; on = false; ears.forEach((f) => f(false)); done() }
  const say = () => { if (!on) return; if (i >= parts.length) return end(); const u = new SpeechSynthesisUtterance(parts[i++].trim()); if (v) u.voice = v; u.lang = bcp47(l); u.rate = 0.95 * setting('sound', 'pace', { lang: l }); u.onend = say; u.onerror = end; s.speak(u) }
  s.cancel(); ears.forEach((f) => f(true)); say()
  return () => { if (!on) return; on = false; s.cancel(); ears.forEach((f) => f(false)) }
}
/** The curators' recording where there is one, or else, or when it does not come, the voice of the device. */
export function readOut(recording: string, text: string, l: Lang, done: () => void): (() => void) | null {
  if (!recording) return talk(text, l, done)
  const a = new Audio(recording); let on = true, other: (() => void) | null = null; a.volume = Math.min(1, getPrefs().volume * setting('sound', 'all'))
  const quiet = () => ears.forEach((f) => f(false)), end = () => { if (!on) return; on = false; quiet(); done() }
  const instead = () => { if (!on || other) return; quiet(); other = talk(text, l, end); if (!other) end() }
  a.onended = end; a.onerror = instead; ears.forEach((f) => f(true)); void a.play().catch(instead)
  return () => { if (!on) return; on = false; a.pause(); other?.(); quiet() }
}
export class Speaker {
  static get available() { return !!synth() && typeof SpeechSynthesisUtterance !== 'undefined' }
  private said = -1
  constructor(private of: () => readonly FilmStop[], private onSpeak: (on: boolean) => void) {}
  update(t: number, w: Tongue) {
    const stops = this.of(), i = linesOf(stops).findIndex((l) => t >= l.t && t < l.end); if (i < 0 || i === this.said) return
    this.said = i; const v = pick(w.lang), s = synth(); if (!v || !s) return
    const u = new SpeechSynthesisUtterance(linesOf(filmIn(stops, w))[i].say); u.voice = v; u.lang = bcp47(w.lang); u.rate = 0.95 * setting('sound', 'pace', { lang: w.lang })
    u.onstart = () => this.onSpeak(true); u.onend = u.onerror = () => { if (!s.speaking) this.onSpeak(false) }
    s.cancel(); s.speak(u)
  }
  stop() { if (this.said < 0) return; this.said = -1; synth()?.cancel(); this.onSpeak(false) }
}
