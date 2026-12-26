/**
 * What a page does that Sutradhar opened with `?review` or `?preview` (switches.ts). Loaded only then.
 *
 * Messages, all `{ sutradhar: 1, … }`, to and from the one address the build names:
 *   from here   { type: 'ready', museum }                      once the page listens, and in answer to 'hello'
 *               { type: 'look' | 'point', id?, museum, at }    `at` = View below; 'look' answers a request, 'point' is the
 *                                                              button "Point at this" in the page
 *               { type: 'escape', museum }                     Escape was pressed and the museum had nothing to close
 *   to here     { type: 'hello' }   { type: 'look', id? }
 */
import { SITE } from '../../site'
import type { Engine } from '../../metal/engine/engine'
import type { State } from '../../metal/engine/state'
import type { Switches } from './switches'

/** Fits Sutradhar's PointBody: room, place, look, hour, quality, record, picture. */
export interface View {
  room: string
  /** Where the visitor stands, metres: x, height of the floor, z. */
  place: [number, number, number]
  /** Degrees; heading 0 north, 90 east. */
  look: { yawDeg: number; pitchDeg: number }
  hour: string | null
  quality: string | null
  record: { type: string; id: string } | null
  /** JPEG as data:, or null when none could be taken. */
  picture: string | null
}
const WIDEST = 1280
const cm = (m: number) => Math.round(m * 100) / 100
const tenth = (d: number) => Math.round(d * 10) / 10 + 0 // + 0: never minus nothing

function picture(e: Engine): string | null {
  try {
    const m = e.visitor.marks
    if (m) {
      m.veiled = true
      m.update(0)
    }
    e.frame(1e-4)
    const k = Math.min(1, WIDEST / Math.max(e.canvas.width, e.canvas.height))
    const small = document.createElement('canvas')
    small.width = Math.round(e.canvas.width * k)
    small.height = Math.round(e.canvas.height * k)
    small.getContext('2d')!.drawImage(e.canvas, 0, 0, small.width, small.height) // at once: the picture is gone after this frame
    if (m) m.veiled = false
    const url = small.toDataURL('image/jpeg', 0.85)
    return url.startsWith('data:image/jpeg') ? url : null
  } catch {
    return null
  }
}
type Now = Pick<State, 'phase' | 'zone' | 'hour' | 'tier' | 'open'>
/** null: the visitor is not in the museum yet. */
export function viewOf(e: Engine | null, s: Now): View | null {
  if (!e || s.phase === 'loading') return null
  const { x, y, z } = e.visitor.pos
  // the way the camera looks: its third column points backwards
  const m = e.camera.matrixWorld.elements
  const heading = tenth((Math.atan2(-m[8], m[10]) * 180) / Math.PI)
  return {
    room: s.zone,
    place: [cm(x), cm(y), cm(z)],
    look: { yawDeg: heading < 0 ? tenth(heading + 360) : heading + 0, pitchDeg: tenth((Math.asin(Math.max(-1, Math.min(1, -m[9]))) * 180) / Math.PI) },
    hour: s.hour,
    quality: s.tier,
    record: s.open ? { type: 'sculptures', id: s.open } : null,
    picture: picture(e),
  }
}

/** Has the museum something of its own that Escape closes? Asked before its own listeners have closed it. A closed panel may stay in the page, inert. */
const HOLDS = 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]'
export function holdsEscape(d: Document): boolean {
  return !!(d.pointerLockElement || d.fullscreenElement) || [...d.querySelectorAll(HOLDS)].some((x) => !x.closest('[inert], [aria-hidden="true"]') && x.getClientRects().length > 0)
}
const typesIn = (x: EventTarget | null) => x instanceof Element && !!x.closest('input, textarea, select, [contenteditable]')
/** Escape with nothing left to close here is for the page around: it makes its window small again. */
function escapes(say: (m: object) => void, busy: () => boolean) {
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat || typesIn(e.target) || busy() || holdsEscape(document)) return
    // the museum's own listeners come after this one; those that used the key say so
    setTimeout(() => { if (!e.defaultPrevented) say({ type: 'escape' }) }, 0)
  }, true)
}

function review(origin: string, here: () => [Engine | null, Now], busy: () => boolean) {
  const say = (m: object) => window.parent.postMessage({ sutradhar: 1, museum: SITE.id, ...m }, origin)
  const send = (type: 'look' | 'point', id?: unknown) => say({ type, ...(typeof id === 'string' ? { id: id.slice(0, 100) } : {}), at: viewOf(...here()) })
  window.addEventListener('message', (e) => {
    if (e.origin !== origin || e.source !== window.parent || e.data?.sutradhar !== 1) return
    if (e.data.type === 'hello') say({ type: 'ready' })
    else if (e.data.type === 'look') send('look', e.data.id)
  })
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = 'Point at this'
  b.onclick = () => send('point')
  // the museum's own style sheet speaks for its own buttons, not for this one
  b.style.cssText = 'flex:none;min-height:36px;padding:6px 12px;border:0;border-radius:4px;background:#fff;color:#15171c;font:inherit;white-space:nowrap;cursor:pointer'
  bar().append(b)
  escapes(say, () => here()[1].phase !== 'walk' || busy())
  say({ type: 'ready' })
}

/** Drafts are shown, never saved: whatever is pressed in this page, nothing is written to the museum. */
export function refuseWrites(w: Pick<Window & typeof globalThis, 'fetch' | 'location'> & { navigator: Pick<Navigator, 'sendBeacon'> }) {
  const real = w.fetch.bind(w)
  const ours = (u: string) => {
    const at = new URL(u, w.location.href)
    return at.origin === w.location.origin && at.pathname.startsWith('/api/')
  }
  w.fetch = (input, init) => {
    const asked = typeof input === 'object' && 'method' in input ? input : null
    const method = (init?.method ?? asked?.method ?? 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD' && ours(asked ? asked.url : String(input))) {
      return Promise.resolve(new Response(JSON.stringify({ error: 'This page shows drafts. Nothing is saved from here.' }), { status: 403, headers: { 'content-type': 'application/json' } }))
    }
    return real(input, init)
  }
  const beacon = w.navigator.sendBeacon?.bind(w.navigator)
  if (beacon) w.navigator.sendBeacon = (u, data) => ours(String(u)) || beacon(u, data)
}

let line: HTMLElement | null = null
function bar(): HTMLElement {
  if (line) return line
  line = document.createElement('div')
  line.setAttribute('role', 'status')
  line.lang = 'en'
  line.style.cssText = 'position:fixed;top:76px;left:50%;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;transform:translateX(-50%);z-index:2147483000;display:flex;gap:12px;align-items:center;padding:8px 14px;border-radius:6px;background:#15171c;color:#fff;font:600 14px/1.4 system-ui,sans-serif'
  document.body.append(line)
  return line
}

let begun = false
/** Before the content is asked for; the museum may be loaded again in the same page, and this is done once. */
export function begin(s: Switches, here: () => [Engine | null, Now], busy: () => boolean = () => false) {
  if (begun) return
  begun = true
  if (s.preview) refuseWrites(window)
  if (s.review) review(s.origin, here, busy)
}
let told = false
/** Asks for the content with the drafts in it, and says which of the two one looks at; never drafts taken for the museum, nor the museum for drafts. */
export function asking(s: Switches, real: typeof fetch = fetch): typeof fetch {
  if (!s.preview) return real
  return async (input, init) => {
    const url = String(input)
    let state: unknown
    try {
      const r = await real(`${url}${url.includes('?') ? '&' : '?'}preview=${encodeURIComponent(s.preview!)}`, init)
      state = r.ok ? ((await r.clone().json()) as { preview?: unknown }).preview : null
      return r
    } finally {
      if (!told) {
        told = true
        const words = document.createElement('span')
        words.textContent = state === 'drafts' ? 'Drafts. Visitors do not see this yet.' : 'The drafts cannot be shown, so this is the museum as visitors see it. Open it from Sutradhar again.'
        bar().prepend(words)
      }
    }
  }
}
