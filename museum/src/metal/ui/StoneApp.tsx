'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Engine } from '../engine/engine'
import { get, set, subscribe, useStone, type Tier } from '../engine/state'
import { bcp47, dirOf, dress, speakIn, langInLink, tr, useT } from '../i18n'
import { switches } from '../../museum/sutradhar/switches'
import { thingOf } from '../world/machines'
import { MEANT, ZONES, type ZoneId } from '../world/plan'
import { liveExists, openLive } from '../live-visitors/live'
import { LiveSection, LiveWatch } from '../live-visitors/Panels'
import { CardSheet } from './Card'
import { getDesk, openDesk } from './desk'
import { Closer } from '../closer/Closer'
import { Film } from './Film'
import { GuideCard } from '../tour/GuideCard'
import { guiding, holdGuide, lastStop, nextStop, startGuide, stopGuide } from '../tour/guide'
import { Hint, Hop, Hud, MarkFinds, NewSeal, Prompt, RoomSeals, Stick, usePage } from './Hud'
import { Carillon } from './Carillon'
import { VoiceCard } from './VoiceCard'
import { Aloft } from '../aloft/Aloft'
import { lift } from '../aloft/lift'
import { GongCard } from './GongCard'
import { Strike } from './Strike'
import { Inspect, nextPiece } from './Inspect'
import { MapCard } from './Map'
import { begunTooHigh, getPrefs, gradeOf, planShown, setPrefs, usePrefs } from './prefs'
import { onMoment } from '../engine/events'
import { hold as holdValues, setting } from '../sutradhar/lines'
import { dressPanels } from '../sutradhar/look'
import { offered, onDays } from '../sutradhar/shown'
import { bringBack, daylight, openDaylight } from './daylight'
import * as Regain from './regain'
import { loadStoneContent } from '../content/load'
import { brought } from './brought'
import { applyFilm, connectStudio } from '../content/preview'
import { hourAt, HOURS_OPEN, lightAt, opensAt } from '../sky/sun'
import { attach, backdrop, canGoBack, closePiece, closeStation, covered, current, cut, enter, getPage, goBack, hurry, leaveFilm, nearest, onCue, openPiece, openStation, playFilm, playFrom, readLink, setHour, setPage, toast, visitPiece } from './session'
import { Photo, PhotoMode } from './Photo'
import { isStaff } from '../staff/needs'
import { Heard } from './Heard'
import { atWork } from './sound'
import { capture, frame, framesHere, still } from './framed'
import { Drawers, Modals } from './Sheets'
import { HeadsetSection, useHeadset } from '../xr/Headset'
import { TrailWatch } from '../trail/TrailSheet'
import { StationPanel } from './StationPanel'
import { openSound, type Sound } from './sound'
import { Lighter } from './Lighter'
import { Applying, Threshold, Trouble } from './Threshold'
import { REST } from '../engine/opening'

const onNet = (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }
function Bringing() {
  const net = useSyncExternalStore(onNet, () => navigator.onLine, () => true)
  const on = useStone((s) => s.bringing), offers = useStone((s) => s.offers && !s.behind && !s.eager), share = useStone((s) => s.share), slow = useStone((s) => s.slow), at = useStone((s) => s.behind ?? s.awaited ?? s.zone), gate = useStone((s) => !!s.behind), stalled = useStone((s) => (s.stalled && !!s.behind) || (s.stalled && s.slow)), fails = useStone((s) => s.fails) && stalled, { t, room, num } = useT(), k = (share ?? 0) / 100
  return <div className="st-bringing">{on && <div className="st-coming ui-panel"><p role="status"><b>{room(at).name}</b><span className={fails ? 'st-coming__why' : undefined}>{!net ? t('live.lost') : fails ? t(gate ? 'gate.waits' : 'trouble.load.text') : slow ? t('room.share', { n: share ?? 0 }) : t('room.coming')}</span></p><span className="st-coming__k" aria-hidden="true">{num(share ?? 0)}%</span>{stalled && <button type="button" className="ui-atmos__chip" onMouseDown={(e) => e.preventDefault() /* the keys go on moving the visitor */} onClick={() => current()?.house.tryGate()}>{t('gate.now')}</button>}{offers && <button type="button" className="ui-atmos__chip" onClick={hurry}>{t('entry.now')}</button>}{slow && <Lighter className="ui-atmos__chip st-coming__lighter" />}{slow && (canGoBack() || at !== 'link') && <button type="button" className="ui-atmos__chip" onClick={() => { if (guiding()) stopGuide(); goBack() }}>{t(canGoBack() ? 'room.back' : 'room.entrance')}</button>}<i aria-hidden="true" style={{ transform: `scaleX(${k})` }} /></div>}</div>
}
/** One quiet line while works of the hall one stands in are still on their way, for whoever would not wait: their stands are empty until then. */
function StillComing() {
  const eager = useStone((s) => s.eager && (s.phase === 'walk' || s.phase === 'inspect') && !s.bringing), zone = useStone((s) => s.zone), { t } = useT(), [n, setN] = useState(0), [said, setSaid] = useState<{ zone: ZoneId | null; text: string }>({ zone: null, text: '' })
  useEffect(() => { if (!eager) return; const k = setInterval(() => setN(current()?.works.comingIn(get().zone) ?? 0), 400); return () => { clearInterval(k); setN(0) } }, [eager, zone])
  const text = eager && n ? t('room.still', { n }) : ''; if (text && said.zone !== zone) setSaid({ zone, text }) /* read out once in each hall, not at every number */
  return <div className="st-bringing"><p className="st-still" aria-hidden="true">{text}</p><p className="ui-sr-live" role="status">{text && said.text}</p></div>
}
type Handle = { gl?: unknown; store: { getState: () => Record<string, unknown>; setState: typeof set; subscribe: typeof subscribe }; teleport: (x: number, z: number, yaw?: number, pitch?: number, y?: number) => void; engine?: Engine; sky?: (el: number) => void }
const handle = (e: Engine): Handle => ({
  gl: e.gl, engine: e, teleport: (x, z, yaw = 0, pitch = 0, y = MEANT.groundY(x, z)) => e.teleport(x, z, yaw, pitch, y),
  sky: (el) => e.shine(lightAt(el), hourAt(el), false),
  store: { getState: () => { const s = get(); return { ...s, stage: s.phase, phase: s.phase === 'walk' || s.phase === 'inspect' ? 'entered' : s.phase, sceneCompiled: s.phase !== 'loading', setTimeOfDay: (h: string) => e.setHour(h === 'night' ? 'night' : h === 'evening' || h === 'gold' ? 'gold' : 'day') } }, setState: set, subscribe },
})
const hasGL = () => { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g } catch { return false } }
const report = (e: unknown, stage: string) => void import('../../museum/utils/errorReporter').then((m) => m.reportError(e, { extra: { stage } })).catch(() => {})
if (typeof window !== 'undefined') void import('../../museum/utils/errorReporter').then((m) => m.installErrorReporting()).catch(() => {})
let back: Regain.Place | null = null
let returning = false
const standing = (): Regain.Place | null => { const v = current()?.visitor, p = get().phase; if (!v || p === 'ready' || p === 'loading') return null; const { live, fixed, hours } = daylight(), { rain, torch, storm } = get() as ReturnType<typeof get> & { storm?: boolean }; return { x: v.pos.x, y: v.pos.y, z: v.pos.z, yaw: (v.yaw * 180) / Math.PI, pitch: (v.pitch * 180) / Math.PI, light: { live, fixed, hours }, rain, ...(storm ? { storm } : {}), torch } }

export default function StoneApp({ exhibition }: { exhibition?: string }) {
  const host = useRef<HTMLDivElement>(null), phase = useStone((s) => s.phase), prefs = usePrefs(), page = usePage(), { t, lang } = useT()
  const [q] = useState(() => new URLSearchParams(location.search)), forced = q.get('quality') as Tier | null
  const [tier, setTier] = useState<Tier>(() => (forced && ['low', 'medium', 'high'].includes(forced) ? forced : gradeOf(prefs.quality))), pinned = !!forced || prefs.quality !== 'auto', [after] = useState(() => { const k = Regain.anew(); if (k) returning = true; if (k?.place) { back = k.place; if (k.place.light) bringBack(k.place.light); const sky = { rain: !!k.place.rain, torch: !!k.place.torch, ...(k.place.storm ? { storm: true } : {}) }; set(sky) } return k }), [again, setAgain] = useState<false | 'quality' | 'lost'>(after?.place ? 'lost' : false), was = useRef(pinned), hold = useRef(pinned)
  const [trouble, setTrouble] = useState<'none' | 'nogl' | 'lost' | 'load'>(() => (hasGL() ? 'none' : after ? 'lost' : 'nogl')), [round, setRound] = useState(0), [sound, setSound] = useState<Sound | null>(null), [touch] = useState(() => matchMedia('(pointer: coarse)').matches)
  const shots = q.has('shots'), hush = q.has('preview')

  useEffect(() => {
    if (trouble !== 'none') return
    const box = host.current!; let dead = false, engine: Engine | null = null, off = () => {}, uncount = () => {}, unpace = () => {}, noise: Sound | null = null
    const canvas = document.createElement('canvas'); canvas.tabIndex = 0; canvas.setAttribute('role', 'application'); canvas.setAttribute('aria-label', tr().t('canvas.label'))
    box.append(canvas)
    const lost = (ev: Event) => {
      ev.preventDefault(); if (dead || canvas.dataset.lost) return; canvas.dataset.lost = '1'; report(new Error('WebGL context lost'), 'context')
      const now = Date.now(), alone = !returning && Regain.byItself(Regain.read(), now), place = standing() ?? back; back = place; returning = true; if (place) setAgain('lost')
      setPage({ sheet: null, station: null, shoot: false, closer: false }); engine?.hold(true)
      const kept = Regain.keep({ at: now, place, anew: false }); if (!alone) return setTrouble('lost')
      void Regain.givenBack(canvas).then((ok) => { if (dead) return; if (ok) setRound((n) => n + 1); else if (kept && navigator.onLine && Regain.keep({ at: now, place, anew: true })) location.reload(); else setTrouble('lost') })
    }
    canvas.addEventListener('webglcontextlost', lost)
    set({ phase: 'loading', bringing: false, behind: null, share: null, progress: 0, tier, still: getPrefs().still, error: '', open: null, near: null })
    void (async () => {
      try {
        // a page Sutradhar opened with ?review or a signed ?preview; null for every visitor
        const asked = switches(), office = asked && (await import('../../museum/sutradhar/page')); if (asked) office?.begin(asked, () => [current(), get()], /* what Escape closes here */ () => { const p = getPage(); return covered() || p.shoot || !!p.station || !!p.guide })
        const [{ Engine: E }, { KEYS }, content] = await Promise.all([brought(() => import('../engine/engine'), () => dead), brought(() => import('../engine/film'), () => dead), loadStoneContent({ exhibition, preview: q.has('preview') && !asked?.preview, ...(asked && office ? { fetch: office.asking(asked) } : {}) })])
        if (dead) return
        if (content.values) { holdValues(content.values); dress(); dressPanels() } // with a curator's drafts in them, or newer than the page
        const e = (engine = new E(canvas, tier)); e.fixedScale = hold.current; e.tooMuch = () => { if (!hold.current && !forced && !shots) begunTooHigh(tier) }
        e.onSound = (c) => { atWork(); noise?.work(c) }
        applyFilm(KEYS, content.film); const pieces = onDays(content.pieces) as typeof content.pieces, detach = attach(e)
        const studio = connectStudio({ onContent: (c) => { applyFilm(KEYS, c.film); const l = onDays(c.pieces) as typeof c.pieces; set({ pieces: l }); e.setPieces(l) }, onShow: (id) => { if (get().phase !== 'loading') visitPiece(id) }, onFilm: (t) => { if (get().phase !== 'loading') playFrom(t) } })
        const dusk = openDaylight(e, back ? 'keep' : opensAt(readLink().hour, content.opening)); off = () => { detach(); studio.close(); dusk() }; set({ pieces }); window.__museum = handle(e) as never
        await e.load(pieces, (n) => { if (!dead) set({ progress: n * REST }) })
        if (dead) return
        studio.send({ stone: 'ready' })
        if (!hush && !shots && setting('visitors', 'counting')) void import('../visits').then((v) => { if (!dead) uncount = v.countVisit(e) }).catch((x) => report(x, 'visits'))
        // how fast the rooms run, for the museums' office: numbers only, from one visit in ten
        if (!hush && !shots && setting('visitors', 'counting')) void import('../../museum/sutradhar/pace').then((m) => { if (!dead) unpace = m.startPace(() => { const s = get(); return s.phase === 'walk' && s.zone ? { room: s.zone, tier: s.tier } : null }) }).catch(() => {})
        if (!hush) void openSound(e).then((s) => { if (dead) s.dispose(); else { noise = s; onCue(s.cue); setSound(s) } }).catch((x) => report(x, 'sound'))
        if (back) { const b = back; back = null; e.post.fade = 0; cut(() => { set({ phase: 'walk' }); e.teleport(b.x, b.z, b.yaw, b.pitch, b.y) }); e.start(); setAgain(false) }
        else { const begin = () => { if (q.has('autostart') && q.has('guided') && offered('guide')) startGuide(+(q.get('guided') || 1) - 1); else if (q.has('autostart')) { enter({ arrival: !q.has('noarrival') && !shots && !(q.has('tour') && offered('film')) }); if (q.has('tour') && offered('film')) playFilm() } }; backdrop(begin) }
        if (returning) { returning = false; Regain.stands(Date.now()) }
      } catch (x) {
        if (dead) return
        console.error(x); report(x, 'load')
        // the graphics were lost while the museum was still coming: what was being handed over then fails, often before the browser says why. That is `lost`'s to mend, which builds it again
        if (canvas.dataset.lost) return
        if (canvas.getContext('webgl2')?.isContextLost()) return lost(new Event('webglcontextlost')) // asked of the canvas: the engine itself may have failed to stand
        setTrouble(hasGL() ? 'load' : 'lost')
      }
    })()
    return () => { dead = true; canvas.removeEventListener('webglcontextlost', lost); uncount(); unpace(); off(); onCue(null); noise?.dispose(); setSound(null); if (engine) { engine.dispose(); engine.gl.forceContextLoss() } canvas.remove(); delete window.__museum }
  }, [tier, trouble, round, exhibition, forced, q, shots, hush])

  useEffect(() => { const l = langInLink(); if (l && l !== getPrefs().lang) setPrefs({ lang: l }) }, [])
  useEffect(() => { let on = true; void speakIn(prefs.lang).then((ok) => { if (on && !ok) setPrefs({ lang: tr().lang }) }); return () => { on = false } }, [prefs.lang])
  useEffect(() => { host.current?.querySelector('canvas')?.setAttribute('aria-label', t('canvas.label')) }, [t, trouble, tier, round])
  useEffect(() => { if (!hush && !shots) void openDesk() }, [hush, shots])
  const [company] = useState(() => liveExists() && !hush && !shots && offered('live')), here = phase === 'walk' || phase === 'inspect'
  useEffect(() => {
    const e = current(); if (!company || !prefs.company || !here || !e) return
    let shut: (() => void) | null = null, gone = false
    void openLive(e).then((f) => { if (gone) f(); else shut = f }).catch((x) => report(x, 'live'))
    return () => { gone = true; shut?.() }
  }, [company, prefs.company, here, tier, round])
  const headset = useHeadset()
  useEffect(() => onMoment((m) => { if (m.k === 'noway') toast(tr().t(m.nearer ? 'way.nearest' : 'way.none'), 4200); if (m.k === 'shut') toast(tr().t('room.closed', { room: tr().room(m.zone).name })) }), [])
  useEffect(() => { set({ still: prefs.still, sense: prefs.sense, buzz: prefs.buzz }) }, [prefs.still, prefs.sense, prefs.buzz])
  useEffect(() => {
    if (forced) return
    const want = gradeOf(prefs.quality); if (want === tier && was.current === pinned) return
    was.current = hold.current = pinned
    const at = standing(); if (at) { back = at; setAgain('quality') }
    setPage({ sheet: null }); setTier(want); if (want === tier) setRound((n) => n + 1)
  }, [prefs.quality, forced, tier, pinned])
  useEffect(() => { const h = document.documentElement, was = h.lang; h.lang = bcp47(lang); h.dir = dirOf(lang); return () => { h.lang = was; h.removeAttribute('dir') } }, [lang])
  useEffect(() => { const c = document.documentElement.classList; c.toggle('a11y-contrast', prefs.contrast); c.toggle('a11y-large', prefs.large); c.toggle('a11y-reduce-motion', prefs.still); c.toggle('own-pointer', prefs.pointer); return () => c.remove('a11y-contrast', 'a11y-large', 'a11y-reduce-motion', 'own-pointer') }, [prefs.contrast, prefs.large, prefs.still, prefs.pointer])
  const built = phase !== 'loading'
  useEffect(() => {
    const el = host.current, signs = current()?.signs; if (!built || !el || !signs) return
    let on = true; const w = tr(), cut = getComputedStyle(el).getPropertyValue('--cut').trim() || 'serif', name = (z: ZoneId) => w.room(z).name
    void document.fonts.load(`600 60px ${cut}`, ZONES.map((z) => name(z.id)).join(' ')).catch(() => []).then(() => { if (on) signs.write(name, cut) })
    return () => { on = false }
  }, [t, built, tier, round])
  const outside = phase === 'loading' || phase === 'ready', [door, setDoor] = useState(true)
  useEffect(() => { const k = setTimeout(() => setDoor(outside), outside ? 0 : 1150); return () => clearTimeout(k) }, [outside])
  useEffect(() => { if (!sound || phase === 'loading' || phase === 'ready') return; if (prefs.sound) sound.start(); sound.quiet(!prefs.sound); set({ sound: prefs.sound }) }, [sound, prefs.sound, phase])
  useEffect(() => { sound?.volume(prefs.volume); sound?.speak(prefs.voice && prefs.sound) }, [sound, prefs.volume, prefs.voice, prefs.sound])
  useEffect(() => { if (phase === 'walk' && !page.sheet && !page.photo && !page.card && !page.station) host.current?.querySelector('canvas')?.focus({ preventScroll: true }) }, [phase, page.sheet, page.photo, page.card, page.station])
  useEffect(() => { const f = () => { if (get().phase === 'walk' || get().phase === 'inspect') { const l = readLink(); if (l.piece || l.zone || l.station) enter({ arrival: false }) } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])

  /* while the picture is away its letters open and change nothing behind the page that says so */ const barred = useRef(false); useEffect(() => { barred.current = !!again || trouble !== 'none' }, [again, trouble])
  const keys = useCallback((ev: KeyboardEvent) => {
    const el = ev.target as HTMLElement, ui = !!el.closest?.('[data-ui]'), s = get().phase
    if (ui && /^(Arrow|Space|Enter|Page|Home|End)/.test(ev.code)) { ev.stopPropagation(); if (ev.key !== 'Escape') return }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName) || covered() || barred.current) return
    if (getPage().shoot) { if (k0(ev) === 'enter') { ev.preventDefault(); void capture() } else if (k0(ev) === 'escape' || k0(ev) === 'p') setPage({ shoot: false }); else if (k0(ev) === 'r' && !ev.repeat && s === 'walk') still(!getPage().live); else if ((k0(ev) === '[' || k0(ev) === ']') && !ev.repeat && s === 'walk') { const l = framesHere(), i = l.findIndex((f) => f.id === getPage().view), n = k0(ev) === ']' ? i + 1 : i < 0 ? l.length - 1 : i - 1; if (l.length) frame(l[(n + l.length) % l.length].id) }
      return }
    const at = getPage().station; if (at && !['making', 'ours'].includes(thingOf(at)?.kind ?? '')) return
    const e = current(), k = k0(ev)
    if (s === 'film') { if (k === 'escape') leaveFilm(); else if (k === ' ') { ev.preventDefault(); setPage({ paused: !getPage().paused }) } return }
    if (s === 'inspect') {
      const d = ({ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] } as Record<string, [number, number]>)[k]
      if (k === 'escape') closePiece(); else if (k === '+' || k === '=') e?.zoom(0.88); else if (k === '-') e?.zoom(1.14); else if (k === 'n') nextPiece(1); else if (k === 'c') setPage({ closer: true }); else if (k === 'p') { if (offered('photo')) setPage({ shoot: true }) }
      else if (d) { ev.preventDefault(); if (ev.shiftKey) { lampAt.x = Math.max(-0.95, Math.min(0.95, lampAt.x + d[0] * 0.1)); lampAt.y = Math.max(-0.95, Math.min(0.95, lampAt.y + d[1] * 0.1)); e?.lamp(lampAt.x, lampAt.y) } else e?.orbit(d[0] * 0.12, d[1] * 0.08) }
      return
    }
    if (s === 'walk' && getPage().guide && !at && (k === ' ' || k === '[' || k === ']' || k === 'pageup' || k === 'pagedown' || k === 'escape')) {
      ev.preventDefault(); if (k === ' ' || k.startsWith('page')) ev.stopPropagation() /* the legs and the head would take them as well */; if (ev.repeat) return; if (k === ' ') holdGuide(); else if (k === 'escape') stopGuide(); else if (k === ']' || k === 'pagedown') nextStop(); else lastStop()
      return
    }
    if (s !== 'walk' || (ev.repeat && k !== 'escape')) return
    if (k === 'enter') { const n = nearest(); if (n) { if ('piece' in n) openPiece(n.piece); else openStation(n.station) } }
    else if (k === 'escape') closeStation()
    else if (k === 'e') { const n = nearest(); if (n) { if ('piece' in n) openPiece(n.piece); else openStation(n.station) } }
    else if (k === 'v') { if (!ev.repeat && matchMedia('(pointer: fine)').matches) e?.visitor.hold(!get().held) }
    else if (k === 'f') { if (HOURS_OPEN) set({ torch: !get().torch }) }
    else if (k === '1') setHour('day'); else if (k === '2') setHour('gold'); else if (k === '3') setHour('night')
    else if (k === 'm') { if (ev.shiftKey) setPage({ sheet: 'map' }); else setPrefs({ plan: !planShown(getPrefs().plan) }) } else if (k === 'l') setPage({ sheet: 'works', kept: false }); else if (k === 's' && ev.shiftKey && isStaff(getDesk().user?.role)) setPage({ sheet: 'staff' }); else if (k === 'u') lift(); else if (k === 't') setPage({ sheet: 'todo' }); else if (k === 'k') { if (offered('passport')) setPage({ sheet: 'passport' }) } else if (k === 'g') { if (getDesk().online && offered('book')) setPage({ sheet: 'book' }) } else if (k === 'p') { if (offered('photo')) setPage({ shoot: true }) } else if (k === '?' || k === 'h') setPage({ sheet: 'options' })
  }, [])
  useEffect(() => { document.addEventListener('keydown', keys); return () => document.removeEventListener('keydown', keys) }, [keys])

  // without a connection the page still opens, out of its own store, and then its rooms cannot come: once the connection is back they are asked for again
  useEffect(() => {
    if (trouble !== 'load') return
    const back = () => { setTrouble('none'); setRound((n) => n + 1) }
    window.addEventListener('online', back); return () => window.removeEventListener('online', back)
  }, [trouble])

  if (trouble !== 'none') return <Trouble kind={trouble} least={tier === 'low'} retry={() => {
    if (trouble === 'lost') { const less = Regain.lighter(tier); if (less) { if (!forced) { was.current = hold.current = true; setPrefs({ quality: less }) } setTier(less); toast(t('trouble.lighter')) } }
    if (trouble === 'nogl') return location.reload()
    if (trouble === 'lost' && !hasGL()) { Regain.keep({ at: Date.now(), place: back, anew: true }); return location.reload() }
    setTrouble('none'); setRound(round + 1) }} />
  const inside = phase === 'walk' || phase === 'inspect'
  return (
    <main className="st" lang={bcp47(lang)} dir={dirOf(lang)} data-phase={phase} data-shoot={page.shoot || undefined}>
      <div ref={host} className="st-canvas" />
      {!shots && <>
        <div className={`ui-root${page.shoot ? ' is-photo' : page.closer ? ' is-closer' : ''}`} data-ui onClick={(e) => { if (e.detail && (e.target as Element).closest('.ui-hud__actions > .ui-icon-btn, .ui-hud__fold > .ui-icon-btn, .ui-map')) host.current?.querySelector('canvas')?.focus({ preventScroll: true }) }}>
          {/* under the page of an interrupted picture nothing stands that a finger, a mouse or the Tab key could reach */ !again && <>
          {(inside || (phase === 'film' && page.film === 'tour')) && <Hud hush={hush} company={company} />}
          {inside && <MapCard yields={phase === 'inspect' || !!page.station || !!page.sheet} />}
          {phase === 'walk' && page.aloft && <Aloft />}
          {phase === 'walk' && !page.station && page.guide && <GuideCard />}
          {phase === 'walk' && !page.station && !page.aloft && <>{!page.guide && <Prompt />}{!page.guide && !page.shoot && <><GongCard /><Strike /><Carillon /><VoiceCard /></>}{!page.photo && !page.guide && <Hint />}{touch && <>{setting('walking', 'touch') && <Stick />}{setting('walking', 'jump') && <Hop />}</>}</>}
          {phase === 'walk' && page.station && <StationPanel id={page.station} />}
          {phase === 'inspect' && <Inspect />}
          {phase === 'inspect' && page.closer && <Closer />}
          {inside && !page.station && <Drawers sheet={page.sheet} company={company} />}
          {phase === 'film' && <Film />}
          <Bringing /><StillComing />
          {page.shoot && <PhotoMode />}</>}
          {again ? <Applying lost={again === 'lost'} /> : (door || outside) && <Threshold leaving={!outside} hurried={() => { if (prefs.sound && sound) { sound.start(); sound.quiet(true) } /* asked for in the press itself, or Safari stays silent; it is heard inside */ }} />}
        </div>
        {!hush && inside && offered('passport') && <><RoomSeals />{!page.aloft && <MarkFinds />}</>}
        {inside && !hush && offered('trail') && <TrailWatch />}
        {inside && !page.shoot && prefs.heard && <Heard />}
        <Modals sheet={page.sheet} live={<>{headset && <HeadsetSection />}{company && <LiveSection />}</>} />
        {company && inside && <LiveWatch />}
        <Photo />
        {page.card && <CardSheet />}
        {inside && !hush && <NewSeal />}
        <p className="st-toast" role="status" data-on={page.toast ? '' : undefined}>{page.toast}</p>
      </>}
    </main>
  )
}
const k0 = (ev: KeyboardEvent) => ev.key.toLowerCase()
const lampAt = { x: -0.62, y: 0.42 }
