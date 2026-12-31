'use client'
import { ViewChoice } from './MapSwitch'
import { OFFICE } from '../../museum/office'
import { openInSutradhar } from '../i18n/staff'
import { isStaff } from '../staff/needs'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { set, setWeather, useStone, weatherOf, type Hour } from '../engine/state'
import { tr, useT, type Key } from '../i18n'
import { languageOf } from '../i18n/languages'
import { IconGlobe, Tongues } from './Tongues'
import { setting } from '../sutradhar/lines'
import { chosen, closed, offered, placeSet, shutAt, skiesShown } from '../sutradhar/shown'
import { atHour, HOURS_OPEN, OPEN, riseSet, sunHeight } from '../sky/sun'
import { canLocate, followClock, forgetPlace, holdTime, locate, useDaylight } from './daylight'
import { signOut, useDesk } from './desk'
import { IconArrowRight, IconBook, IconHeart, IconQuality, IconSignOut, IconUser } from './icons'
import { setPrefs, usePrefs, type Quality } from './prefs'
import { relive, setHour, setPage, toast, toView } from './session'
import { MOMENTS } from '../world/moments'

/** Closes on a press outside and on Escape. In the museum's toolbar the keys then belong to the 3D view again, however it was closed; elsewhere the focus goes back to its button. */
export function usePopover() {
  const [open, setOpen] = useState(false), root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); root.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }) } }, own = root.current
    addEventListener('pointerdown', down, true); addEventListener('keydown', key, true)
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('keydown', key, true); requestAnimationFrame(() => { const at = document.activeElement; if (own?.isConnected && own.closest('.ui-hud') && (at === document.body || own.contains(at))) toView() }) }
  }, [open])
  return { open, setOpen, root }
}
const walkMenu = (e: ReactKeyboardEvent<HTMLElement>) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault(); const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button, a')], i = all.indexOf(document.activeElement as HTMLElement); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
}

const QUALITY: { v: Quality; note?: Key }[] = [{ v: 'auto', note: 'quality.autoNote' }, { v: 'low' }, { v: 'medium' }, { v: 'high' }, { v: 'ultra', note: 'quality.ultraNote' }]
const qualities = () => (setting('quality', 'finest') ? QUALITY : QUALITY.filter((o) => o.v !== 'ultra'))
export function QualityMenu() {
  const { quality } = usePrefs(), tier = useStone((s) => s.tier), { open, setOpen, root } = usePopover(), { t } = useT(), now = t(`quality.${tier}`), label = quality === 'auto' ? `${t('quality.auto')} · ${now}` : t(`quality.${quality}`)
  return (
    <div className="ui-quality" ref={root}>
      <button type="button" className="ui-quality__btn" aria-haspopup="menu" aria-expanded={open} aria-label={t('hud.quality', { label })} title={t('hud.qualityTitle')} onClick={() => setOpen(!open)}><IconQuality />
        <span className="ui-quality__label">{quality === 'auto' ? <>{t('quality.auto')} <em>· {now}</em></> : label}</span></button>
      {open && <div className="ui-quality__menu ui-panel" role="menu" aria-label={t('hud.qualityTitle')} onKeyDown={walkMenu}>
        <div className="ui-kicker ui-quality__menu-title">{t('hud.graphics')}</div>
        {qualities().map((o) => <button key={o.v} type="button" role="menuitemradio" aria-checked={quality === o.v} className="ui-quality__opt" onClick={() => { setPrefs({ quality: o.v }); setOpen(false) }}>
          <span>{t(`quality.${o.v}`)}{o.v === 'auto' && quality === 'auto' && <small> · {now}</small>}</span>{o.note && quality !== o.v && <small>{t(o.note)}</small>}</button>)}
      </div>}
    </div>
  )
}

const IconSky = ({ moon, rain, storm }: { moon: boolean; rain: boolean; storm: boolean }) => rain ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M7 15.5a4 4 0 0 1 .6-7.95A5.5 5.5 0 0 1 18 9.5a3 3 0 0 1-.5 6H7z" /><path d={storm ? 'M13 12.5l-2.5 4h3l-2 4.5M7.5 18.5l-1 2M17.5 18.5l-1 2' : 'M9 18.5l-1 2M13 18.5l-1 2M17 18.5l-1 2'} /></svg> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{moon ? <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>}</svg>
const W = 248, H = 112, PAD = 12, HORIZON = 80, X = (h: number) => PAD + (h / 24) * (W - 2 * PAD), Y = (el: number) => HORIZON - Math.max(-58, Math.min(90, el)) * 0.5
const clockText = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`
function DayDial() {
  const d = useDaylight(), svg = useRef<SVGSVGElement>(null), held = useRef(false), { t, figures, lang } = useT(), city = lang === 'en' ? d.place.name : '', { lat, lon } = d.place, date = new Date(), day = date.toDateString()
  const curve = useMemo(() => {
    const at = new Date(day), y = (h: number) => Y(sunHeight(atHour(at, h), lat, lon)), { rise, set } = riseSet(at, lat, lon), path = 'M' + Array.from({ length: 97 }, (_, i) => `${X(i / 4).toFixed(1)} ${y(i / 4).toFixed(1)}`).join('L')
    const fill = rise !== null && set !== null && set > rise ? `M${X(rise).toFixed(1)} ${HORIZON}${Array.from({ length: 49 }, (_, i) => { const h = rise + ((set - rise) * i) / 48; return `L${X(h).toFixed(1)} ${Math.min(HORIZON, y(h)).toFixed(1)}` }).join('')}L${X(set).toFixed(1)} ${HORIZON}Z` : ''
    return { path, fill, rise, set }
  }, [day, lat, lon])
  const el = sunHeight(atHour(date, d.hours), lat, lon), up = el > -0.8, text = figures(clockText(d.hours))
  const drag = (e: ReactPointerEvent) => { const r = svg.current!.getBoundingClientRect(); holdTime(Math.round((((e.clientX - r.left) / r.width) * W - PAD) / (W - 2 * PAD) * 288) / 12) }
  const key = (e: ReactKeyboardEvent) => { const by = ({ ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25, PageUp: 1, PageDown: -1 } as Record<string, number>)[e.key], to = by ? d.hours + by : e.key === 'Home' ? curve.rise : e.key === 'End' ? curve.set : null; if (to === null) return; e.preventDefault(); e.stopPropagation(); holdTime((to + 24) % 24) }
  return (
    <div className="ui-daydial">
      <div className="ui-daydial__clock" aria-hidden="true"><span className="ui-daydial__time">{text}</span><small>{d.live ? (d.place.exact ? t('hour.here') : city ? t('hour.near', { place: city }) : t('hour.yours')) : t(d.fixed ? `hour.${d.fixed}` : 'hour.chosen')}</small></div>
      <svg ref={svg} className="ui-daydial__svg" viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0} aria-label={t('hour.sun')} aria-valuemin={0} aria-valuemax={24} aria-valuenow={Math.round(d.hours * 100) / 100} aria-valuetext={text} onKeyDown={key}
        onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={(e) => { if (held.current) drag(e) }} onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }}>
        <defs><linearGradient id="ui-daydial-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e0a06a" stopOpacity=".38" /><stop offset="1" stopColor="#c96a58" stopOpacity=".06" /></linearGradient></defs>
        {curve.fill && <path d={curve.fill} fill="url(#ui-daydial-sky)" />}<line x1={PAD} x2={W - PAD} y1={HORIZON} y2={HORIZON} className="ui-daydial__horizon" /><path d={curve.path} className="ui-daydial__path" />
        {[curve.rise, curve.set].map((h, i) => h !== null && <g key={i} transform={`translate(${X(h).toFixed(1)} ${HORIZON})`}><line y1={-4} y2={4} className="ui-daydial__tick" /><text y={18} textAnchor="middle" className="ui-daydial__label">{figures(clockText(h))}</text></g>)}
        <circle cx={X(d.hours)} cy={Y(el)} r={up ? 10 : 7} className={`ui-daydial__halo${up ? '' : ' ui-daydial__halo--night'}`} /><circle cx={X(d.hours)} cy={Y(el)} r={up ? 5.5 : 4.5} className={`ui-daydial__sun${up ? '' : ' ui-daydial__sun--night'}`} />
      </svg>
    </div>
  )
}
const HOURS: { v: Hour; name: Key }[] = [{ v: 'day', name: 'hour.day' }, { v: 'gold', name: 'hour.gold' }, { v: 'night', name: 'hour.night' }]
function AtmosphereBody() {
  const d = useDaylight(), sky = useStone(weatherOf), skies = skiesShown(), { t } = useT()
  return (
    <>
      <div className="ui-atmos__head"><span className="ui-kicker">{t('hour.label')}</span><button type="button" className="ui-atmos__chip ui-atmos__chip--live" aria-pressed={d.live} onClick={followClock}><span className="ui-atmos__dot" aria-hidden="true" />{t('hour.live')}</button></div>
      <DayDial />
      <div className="ui-atmos__chips" role="group" aria-label={t('hour.label')}>{HOURS.filter((q) => OPEN.includes(q.v)).map((q) => <button key={q.v} type="button" className="ui-atmos__chip" aria-pressed={d.fixed === q.v} onClick={() => setHour(q.v)}>{t(q.name)}</button>)}</div>
      {skies.length > 1 && <div className="ui-atmos__row"><span className="ui-kicker">{t('sky.weather')}</span><div className="ui-atmos__seg" role="radiogroup" aria-label={t('sky.weather')}>{skies.map((w) => <button key={w} type="button" role="radio" data-rain={w !== 'clear'} data-sky={w} aria-checked={sky === w} className="ui-atmos__segbtn" onClick={() => setWeather(w)}>{t(`sky.${w}`)}</button>)}</div></div>}
      {!placeSet() && canLocate() && <div className="ui-atmos__row"><span className="ui-kicker">{t('sun.title')}</span><button type="button" className="ui-atmos__chip" title={t('sun.note')} onClick={() => { if (d.place.exact) forgetPlace(); else void locate().then((ok) => { if (!ok) toast(tr().t('sun.none')) }) }}>{t(d.place.exact ? 'sun.forget' : 'sun.use')}</button></div>}
    </>
  )
}
export const AtmosphereMenu = () => (HOURS_OPEN ? <AtmosphereButton /> : null)
function AtmosphereButton() {
  const { open, setOpen, root } = usePopover(), d = useDaylight(), hour = useStone((s) => s.hour), sky = useStone(weatherOf), { t, figures } = useT(), time = d.live ? t('hour.live') : d.fixed ? t(`hour.${d.fixed}`) : figures(clockText(d.hours)), name = skiesShown().length > 1 ? `${time}, ${t(`sky.${sky}`)}` : time
  return (
    <div className="ui-quality ui-atmos" ref={root}>
      <button type="button" className="ui-icon-btn" aria-haspopup="dialog" aria-expanded={open} aria-label={`${t('hour.label')}: ${name}`} data-tip={open ? undefined : name} onClick={() => setOpen(!open)}><IconSky moon={hour === 'night'} rain={sky !== 'clear'} storm={sky === 'storm'} />{d.live && <span className="ui-atmos__live" aria-hidden="true" />}</button>
      {open && <div className="ui-quality__menu ui-panel ui-atmos__panel" role="dialog" aria-label={t('hour.label')}>
        <AtmosphereBody />
      </div>}
    </div>
  )
}

export function LanguageMenu() {
  const { open, setOpen, root } = usePopover(), { lang } = usePrefs(), { t } = useT(), now = languageOf(lang).native
  return (
    <div className="ui-quality ui-lang" ref={root}>
      <button type="button" className="ui-icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${t('more.language')}: ${now}`} data-tip={open ? undefined : `${t('more.language')} · ${now}`} onClick={() => setOpen(!open)}><IconGlobe /></button>
      {open && <div className="ui-quality__menu ui-panel">
        <div className="ui-kicker ui-quality__menu-title">{t('more.language')}</div>
        <Tongues onPick={() => { setOpen(false); root.current?.querySelector('button')?.focus({ preventScroll: true }) }} />
      </div>}
    </div>
  )
}
/** The language by its own name on a button that opens the list: on the door, and `within` the settings, where the list pushes the rest down. */
export function LanguageSwitch({ className = '', within }: { className?: string; within?: boolean }) {
  const { open, setOpen, root } = usePopover(), { lang } = usePrefs(), { t } = useT(), l = languageOf(lang)
  return (
    <div className={`ui-langpick${within ? ' ui-langpick--in' : ''} ${className}`} ref={root}>
      <button type="button" className="ui-langpick__btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${t('more.language')}: ${l.native}`} onClick={() => setOpen(!open)}><IconGlobe /><span lang={l.tag} dir={l.dir}>{l.native}</span><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg></button>
      {open && <div className="ui-langpick__list ui-panel"><Tongues onPick={() => { setOpen(false); root.current?.querySelector('button')?.focus({ preventScroll: true }) }} /></div>}
    </div>
  )
}

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
export function AccountMenu() {
  const { online, user, kept } = useDesk(), { open, setOpen, root } = usePopover(), { t, lang } = useT(), office = OFFICE && isStaff(user?.role) ? openInSutradhar(lang) : null
  if (!online) return null
  const pick = (f: () => void) => () => { setOpen(false); f() }
  return (
    <div className="ui-account" ref={root}>
      <button type="button" className={`ui-account__chip${user ? ' is-signed-in' : ''}`} aria-haspopup="menu" aria-expanded={open} aria-label={user ? t('account.as', { name: user.displayName }) : t('account.visitor')} title={user?.displayName ?? t('account.visitor')} onClick={() => setOpen(!open)}>
        {user ? <span className="ui-account__avatar">{initials(user.displayName)}</span> : <IconUser />}<span className="ui-account__name">{user ? user.displayName : t('account.in')}</span></button>
      {open && <div className="ui-quality__menu ui-panel ui-account__menu" role="menu" aria-label={t('account.visitor')} onKeyDown={walkMenu}>
        {user ? <div className="ui-account__who"><span className="ui-account__avatar ui-account__avatar--lg">{initials(user.displayName)}</span><span><strong>{user.displayName}</strong></span></div> : <div className="ui-kicker ui-quality__menu-title">{t('account.visitor')}</div>}
        <button type="button" role="menuitem" className="ui-quality__opt ui-account__opt" onClick={pick(() => setPage({ sheet: 'works', kept: true }))}><span><IconHeart /> {t('account.kept')}</span>{kept.size > 0 && <small>{kept.size}</small>}</button>
        {offered('book') && <button type="button" role="menuitem" className="ui-quality__opt ui-account__opt" onClick={pick(() => setPage({ sheet: 'book' }))}><span><IconBook /> {t('book.title')}</span></button>}
        {office && <a role="menuitem" className="ui-quality__opt ui-account__opt" href={OFFICE!} lang={languageOf(office.lang).tag} dir={languageOf(office.lang).dir}><span><IconArrowRight /> {office.words}</span></a>}
        <div className="ui-account__rule" />
        {user ? <button type="button" role="menuitem" className="ui-quality__opt ui-account__opt" onClick={pick(() => void signOut())}><span><IconSignOut /> {t('account.out')}</span></button>
          : <button type="button" role="menuitem" className="ui-quality__opt ui-account__opt" onClick={pick(() => setPage({ sheet: 'account' }))}><span><IconUser /> {t('account.in')}</span></button>}
      </div>}
    </div>
  )
}

export const AtmospherePart = () => <div className="ui-atmos__panel st-atmos"><AtmosphereBody /></div>
export function LampPart() { const on = useStone((s) => s.torch), { t } = useT(); return <ul className="ui-a11y__list st-lamp"><Toggle id="torch" on={on} set={(torch) => set({ torch })} name={t('torch.carry')} note={t('torch.note')} /></ul> }
export function QualityPart() {
  const { quality } = usePrefs(), tier = useStone((s) => s.tier), { t } = useT()
  return <><div className="ui-atmos__chips" role="group" aria-label={t('hud.qualityTitle')}>{qualities().map((o) => <button key={o.v} type="button" className="ui-atmos__chip" data-quality={o.v} aria-pressed={quality === o.v} onClick={() => setPrefs({ quality: o.v })}>{t(`quality.${o.v}`)}</button>)}</div>{quality === 'auto' && <p className="st-hint">{t('quality.autoNote')} · {t(`quality.${tier}`)}</p>}</>
}
export const MapPart = () => <ViewChoice card />
export function Toggle({ on, set, name, note, id, disabled }: { on: boolean; set: (v: boolean) => void; name: string; note?: string; id: string; disabled?: boolean }) {
  return <li className="ui-a11y__row"><span className="ui-a11y__text"><span id={`st-s-${id}`}>{name}</span>{note && <small id={`st-n-${id}`}>{note}</small>}</span><button type="button" role="switch" aria-checked={on} disabled={disabled} aria-labelledby={`st-s-${id}`} aria-describedby={note ? `st-n-${id}` : undefined} className={`ui-switch${on ? ' is-on' : ''}`} onClick={() => set(!on)}><span className="ui-switch__knob" aria-hidden="true" /></button></li>
}
export const Slide = ({ name, ...q }: { name: string; min: number; max: number; step: number; value: number; disabled?: boolean; onChange: (v: number) => void }) => <li className="ui-a11y__row"><label className="ui-a11y__text st-slide"><span>{name}</span><input type="range" {...q} onChange={(e) => q.onChange(+e.target.value)} /></label></li>
export function SoundPart() {
  const p = usePrefs(), { t } = useT()
  return <ul className="ui-a11y__list"><Toggle id="p-sound" on={p.sound} set={(sound) => setPrefs({ sound })} name={t('more.rooms')} /><Toggle id="p-heard" on={p.heard} set={(heard) => setPrefs({ heard })} name={t('heard.title')} /><Slide name={t('more.volume')} min={0} max={1} step={0.05} value={p.volume} disabled={!p.sound} onChange={(volume) => setPrefs({ volume })} /></ul>
}
export function MomentsPart() {
  const { t } = useT(), list = chosen(MOMENTS, setting('walks', 'moments'), (m) => m.id).filter((m) => !(m.at ? shutAt(m.at[0], m.at[1], m.at[4]) : closed('link')))
  if (!list.length) return null
  return (
    <section className="ui-moments" aria-labelledby="st-h-m"><h3 id="st-h-m" className="ui-kicker">{t('again.title')}</h3><p className="ui-moments__intro">{t('again.lead')}</p>
      <ul className="ui-moments__list st-again">{list.map((m) => { const name = t(`again.${m.id}`); return <li key={m.id} className="ui-moments__item"><span className="ui-moments__name">{name}</span><button type="button" className="ui-moments__play" data-moment={m.id} aria-label={`${t('again.go')}: ${name}`} onClick={() => relive(m.id)}>{t('again.go')}</button></li> })}</ul></section>
  )
}
