import { SITE } from '../../site'
import { get, set } from '../engine/state'
import { tr, type Key } from '../i18n'
import { setting } from '../sutradhar/lines'
import { chosen, shutAt } from '../sutradhar/shown'
import { FRAMES, lensFor, standFor } from '../world/frames'
import { daylight, holdHour, recall, type Daylight } from './daylight'
import { canPhotograph, current, cut, getPage, onPage, save, saveView, setPage, toast } from './session'

export const frameName = (id: string) => `frame.${id}` as Key
let had: { light: Daylight; torch: boolean; rain: boolean; storm: boolean } | null = null
export const framesHere = () => { const e = current(); return e ? chosen(FRAMES, setting('walks', 'photoPlaces'), (f) => f.id).filter((f) => { const at = standFor(f, get().pieces, e.obstacles()); return at && !shutAt(at[0], at[1], at[4]) }) : [] }
export function frame(id: string) {
  const e = current(), f = FRAMES.find((q) => q.id === id), at = e && f && standFor(f, get().pieces, e.obstacles()); if (!e || !f || !at || get().phase !== 'walk') return
  still(false); had ??= { light: daylight(), torch: get().torch, rain: get().rain, storm: get().storm }
  setPage({ shoot: true, view: id, sheet: null, station: null })
  cut(() => { if (getPage().view !== id) return; holdHour(f.hour); set({ torch: !!f.lamp, rain: false, storm: false }); e.teleport(...at); e.fov = lensFor(f.lens, e.camera.aspect) })
}
export function unframe() { still(false); const e = current(), h = had; had = null; if (getPage().view) setPage({ view: null }); if (!e || !h) return; e.resize(); set({ torch: h.torch, rain: h.rain, storm: h.storm }); recall(h.light) }

export async function named(from: HTMLCanvasElement | ImageBitmap): Promise<HTMLCanvasElement> {
  const w = tr(), p = getPage().view, s = get(), what = p ? w.t(frameName(p)) : s.open ? s.pieces.filter((q) => q.id === s.open).map((q) => w.work(q).title).join() : w.room(s.zone).name, text = what && what !== SITE.shortName ? `${SITE.shortName} · ${what}` : SITE.shortName
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = from.width; c.height = from.height; g.drawImage(from, 0, 0)
  const k = Math.max(0.5, Math.min(c.width, c.height * 1.6) / 1600), face = getComputedStyle(document.querySelector('.st')!).getPropertyValue('--read') || 'serif', font = `500 ${Math.round(24 * k)}px ${face}`
  await document.fonts.load(font, text).catch(() => {}); g.font = font; const pad = 20 * k, wide = g.measureText(text).width + 34 * k + 2 * pad, x = 26 * k, y = c.height - 72 * k
  g.fillStyle = 'rgba(245, 241, 232, .82)'; g.beginPath(); g.roundRect(x, y, wide, 46 * k, 6 * k); g.fill(); g.fillStyle = '#8f3520'; g.fillRect(x + pad, y + 22.25 * k, 22 * k, Math.max(1, 1.5 * k)); g.fillStyle = '#2b2621'; g.textBaseline = 'middle'; g.fillText(text, x + pad + 34 * k, y + 24 * k)
  return c
}

const REST = 900
let on = false, stop: AbortController | null = null, timer = 0, off: (() => void) | null = null, shown: Blob | null = null
export async function capture() {
  if (!shown) return saveView(named)
  try { const c = await named(await createImageBitmap(shown)); dispatchEvent(new Event('stone-shot')); c.toBlob((b) => { if (b) { save(b, `${SITE.fileStem}-${get().zone}.png`); toast(tr().t('photo.saved')) } else toast(tr().t('photo.unsaved')) }, 'image/png') } catch { toast(tr().t('photo.unsaved')) }
}
export function still(want: boolean) {
  const e = current(); if (want === on || (want && (!e || !canPhotograph()))) return
  on = want; clearTimeout(timer); move(); setPage({ live: want ? { k: 0 } : null }); if (!want) { off?.(); off = null; return }
  const again = () => { if (on) { move(); wait() } }, kinds = ['pointerdown', 'wheel', 'keydown', 'resize'] as const, drag = (ev: PointerEvent) => { if (ev.buttons || get().held) again() }
  const f = (ev: Event) => { const t = ev.target as Element; if (ev.type === 'keydown' && /^(Enter|Tab|Escape)$/.test((ev as KeyboardEvent).key)) return; if (!t.closest?.('.ui-photo')) again() }
  kinds.forEach((k) => addEventListener(k, f, true)); addEventListener('pointermove', drag, true); const leave = onPage(() => { if (on && !getPage().shoot) still(false) })
  off = () => { kinds.forEach((k) => removeEventListener(k, f, true)); removeEventListener('pointermove', drag, true); leave() }
  wait()
}
function move() { stop?.abort(); stop = null; if (shown) { shown = null; current()?.hold(false) } if (getPage().live?.k) setPage({ live: { k: 0 } }) }
function wait() { clearTimeout(timer); timer = window.setTimeout(() => void begin(), REST) }
async function begin() {
  const e = current(); if (!on || !e) return
  if (get().phase !== 'walk' || e.visitor.going || e.flight || e.post.fade < 1 || Math.hypot(e.visitor.body?.v.x ?? 0, e.visitor.body?.v.z ?? 0) > 0.05 || getPage().photo) return wait()
  const mine = (stop = new AbortController()), m = e.visitor.marks; m?.clear()
  try {
    const b = await e.photograph({ signal: mine.signal, onProgress: (k) => { if (!mine.signal.aborted && on) { if (k >= 1) e.hold(true); setPage({ live: { k } }) } } })
    if (mine.signal.aborted || !on) e.hold(false); else shown = b
  } catch (x) { e.hold(false); if (mine.signal.aborted || (x instanceof Error && /cancelled|already/.test(x.message)) ) { if (on && !mine.signal.aborted) wait(); return } console.warn('live trace', x); still(false); toast(tr().t('photo.failed', { why: x instanceof Error ? x.message : String(x) })) }
}
