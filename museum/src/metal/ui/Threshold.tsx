'use client'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Key } from '../i18n/en'
import { get, useStone } from '../engine/state'
import { useFit } from '../../museum/ui/useFit'
import { bcp47, dirOf, useT } from '../i18n'
import { setting } from '../sutradhar/lines'
import { offered } from '../sutradhar/shown'
import { Lighter } from './Lighter'
import { useLetters } from './letters'
import { Mark } from './Mark'
import { LanguageSwitch } from './Menus'
import { setPrefs, usePrefs } from './prefs'
import { DraftNote } from './Tongues'
import { clock, enter, filmEnd, hurry, playFilm } from './session'
import { startGuide } from '../tour/guide'

/** The server does not know what the curators have set for this exhibition, so the first picture is the made one, and the page takes over from there. */
const awake = () => () => {}
const useAwake = () => useSyncExternalStore(awake, () => true, () => false)
function useLogos() { const on = useAwake(); return on ? [setting('look', 'logo'), setting('look', 'logoSecond')] : ['', ''] }

/** `leaving`: it fades away over the museum, and nothing on it answers any more, neither to the hand nor to the keyboard. */
function Frame({ state = '', children, label = 'ui-entry-title', leaving }: { state?: string; children: ReactNode; label?: string; leaving?: boolean }) {
  const { t, lang } = useT(), box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), [one, two] = useLogos(), lettered = useLetters(lang, inner)
  useFit(box, inner)
  return (
    <div ref={box} className={`ui-entry${state}${lettered ? '' : ' is-lettering'}`} inert={leaving || undefined} data-ui role="group" aria-labelledby={label}>
      <div className="ui-entry__motif" aria-hidden="true"><svg preserveAspectRatio="xMidYMid slice"><defs><pattern id="ui-entry-pattern" width="72" height="72" patternUnits="userSpaceOnUse"><g fill="none" stroke="currentColor" strokeWidth="1"><path d="M36 16l20 20-20 20-20-20zM36 26l10 10-10 10-10-10zM0-10L10 0 0 10-10 0zM72-10L82 0 72 10 62 0zM0 62l10 10L0 82l-10-10zM72 62l10 10-10 10-10-10z" /></g></pattern></defs><rect width="100%" height="100%" fill="url(#ui-entry-pattern)" /></svg></div>
      <header className="ui-entry__brand" aria-label={t('entry.presentedBy')}><img className="ui-entry__logo ui-entry__logo--dc" src={one || '/brand/dc-handicrafts.png'} width={one ? undefined : 642} height={one ? undefined : 240} alt={one ? '' : 'DC Handicrafts'} decoding="async" draggable={false} /><img className="ui-entry__logo ui-entry__logo--iit" src={two || '/brand/iit-kharagpur.svg'} width={two ? undefined : 268} height={two ? undefined : 300} alt={two ? '' : t('entry.logoIit')} decoding="async" draggable={false} /></header>
      <div ref={inner} className="ui-entry__inner">{children}</div>
      <LanguageSwitch className="ui-entry__lang" />
      <div className="ui-entry__footer">{t('entry.footer')}</div>
    </div>
  )
}
/** Lines that take turns lie on one another, and the one that is not meant is there unseen: so the page is as high from the first moment on as it will ever be. It shrinks to fit the window (useFit), and with every line that came or grew the title became smaller and moved while one waited. */
function Pile({ of, at, className }: { of: readonly string[]; at: number; className?: string }) { return <span className="ui-entry__pile">{of.map((s, i) => (i === at ? <span key={i} className={className}>{s}</span> : <span key={i} className="ui-entry__held" aria-hidden="true">{s}</span>))}</span> }
/** The room of the buttons that come when all is here. */
function HeldActions() {
  const { t } = useT(), on = useAwake(), { still } = usePrefs(), may = (id: string) => !on || offered(id)
  return <div className="ui-entry__actions ui-entry__held" aria-hidden="true"><span className="ui-btn ui-entry__wide">{t('door.enter')}</span>{may('guide') && <span className="ui-btn ui-btn--ghost ui-entry__wide">{t('walk.start')}</span>}{may('film') && <span className="ui-btn ui-btn--ghost ui-entry__wide">{t('door.film', { time: clock(filmEnd()) })}</span>}<p className="ui-entry__ready-note">{t(still ? 'door.still' : 'door.arrive')}</p><span className="st-switch st-entry__sound"><span /><b>{t('door.sound')}</b></span></div>
}
const LABELS: Key[] = ['door.opening', 'entry.works', 'entry.light', 'entry.step.ready']
const STEPS: Key[] = ['entry.step.rooms', 'entry.step.light', 'entry.step.ready']
export function Shell({ progress, children, leaving, hurried }: { progress: number; children?: ReactNode; leaving?: boolean; hurried?: () => void }) {
  const { t, lang, num } = useT(), pct = Math.round(progress * 100), step = progress >= 1 ? 2 : progress > 0.9 ? 1 : 0, said = progress >= 1 ? 3 : step ? 2 : progress > 0.3 ? 1 : 0, label = t(LABELS[said]), { still } = usePrefs(), [touch, setTouch] = useState(false), [slow, setSlow] = useState(0), open = progress >= 1, eager = useStone((s) => s.eager)
  useEffect(() => { const a = setTimeout(() => setTouch(matchMedia('(pointer: coarse)').matches), 0), b = setTimeout(() => setSlow(1), 9000), c = setTimeout(() => setSlow(2), 22000); return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c) } }, [])
  return (
    <Frame state={`${leaving ? ' is-leaving' : ''}${open ? ' is-ready' : ''}${still ? ' is-still' : ''}`} leaving={leaving}>
      <Mark turning={!still} />
      <div className="ui-kicker">{t('entry.kicker')}</div>
      <h1 id="ui-entry-title" className="ui-entry__title">{t('entry.name')}</h1>
      <p className="ui-entry__subtitle">{t('door.line')}</p>
      <div className="ui-entry__rule" />
      <div className="ui-entry__status">
        <p className="ui-sr-live" aria-live="polite" aria-atomic="true">{label}</p>
        <div className="ui-entry__stage">{children ?? <HeldActions />}<div className={`ui-entry__loading${children ? ' ui-entry__held' : ''}`} inert={!!children || undefined} aria-hidden={children ? true : undefined}>
          <div className="ui-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${label} ${num(pct)}%`} aria-label={t('door.opening')}>
            <div className="ui-progress__meta" aria-hidden="true"><Pile of={LABELS.map((k) => t(k))} at={said} className="ui-progress__label" /><span className="ui-entry__pile ui-progress__pct"><span>{num(pct)}%</span><span className="ui-entry__held">{num(100)}%</span></span></div>
            <div className="ui-progress__track"><div className="ui-progress__bar" style={{ transform: `scaleX(${Math.max(0.02, progress)})`, transition: 'transform .4s' }} /></div>
            <ol className="ui-progress__steps" aria-hidden="true">{STEPS.map((k, i) => <li key={k} className={i < step ? 'is-done' : i === step ? 'is-current' : undefined}>{t(k)}</li>)}</ol>
          </div>
          <Tip shown={pct > 0} /><p className="ui-entry__wait"><Pile of={[t('entry.slow'), t('entry.slower')]} at={slow - 1} /></p>
          {slow > 0 && hurried ? <button type="button" className="ui-btn ui-btn--ghost ui-entry__skip" disabled={eager || !!children} onClick={() => { hurried(); hurry() }}>{t('entry.now')}</button> : <span className="ui-btn ui-btn--ghost ui-entry__skip ui-entry__held" aria-hidden="true">{t('entry.now')}</span>}
          <Lighter className="ui-btn ui-btn--ghost ui-entry__skip" held={!slow} />
        </div></div>
        <p className="ui-entry__note">{t(touch ? 'entry.note.touch' : 'entry.note.desk')}</p>
        <p className="ui-entry__hint">{t(touch ? 'entry.hint.touch' : 'entry.hint.desk')}</p>
        <a className="ui-entry__guide" href={lang === 'en' ? '/guide' : `/guide?lang=${lang}`}>{t('trouble.read')}</a>
        <DraftNote className="ui-entry__draft" />
      </div>
    </Frame>
  )
}
const TIPS = ['1', '2', '3', '4', '5', '6', '7', '8']
function Tip({ shown }: { shown: boolean }) {
  const own = setting('home', 'tips', { lang: useT().lang }), all = own.length ? own : TIPS, [i, setI] = useState(() => Math.floor(Math.random() * TIPS.length)), { t } = useT(), at = i % all.length
  useEffect(() => { const k = setInterval(() => setI((n) => n + 1), 5200); return () => clearInterval(k) }, [])
  return <p className="ui-entry__tips ui-entry__pile">{all.map((k, n) => { const on = shown && n === at; return <span key={n} className={`ui-entry__tip${on ? '' : ' ui-entry__held'}`} aria-hidden={on ? undefined : true}><span className="ui-entry__tip-label">{t('entry.tip')}</span><span className={on ? 'ui-entry__tip-text' : undefined}>{t(`tip.${k}` as Key)}</span></span> })}</p>
}
export function Threshold({ leaving, hurried }: { leaving: boolean; hurried: () => void }) {
  const ready = useStone((s) => s.phase !== 'loading'), n = useStone((s) => s.progress), { still, sound } = usePrefs(), go = useRef<HTMLButtonElement>(null), { t } = useT(), [heard, setHeard] = useState('')
  const way = (id: string, change: () => void) => ({ 'data-heard': heard === id || undefined, onClick: () => { setHeard(id); change() } })
  /* whoever would not wait has asked already: they go in by themselves */ useEffect(() => { if (get().phase === 'ready' && get().eager && !leaving) enter({ arrival: false }) }, [ready, leaving])
  useEffect(() => { if (ready && !leaving) go.current?.focus({ preventScroll: true }) }, [ready, leaving])
  return (
    <Shell progress={ready ? 1 : Math.min(n, 0.99)} leaving={leaving} hurried={hurried}>
      {ready ? <div className="ui-entry__actions">
        <button ref={go} type="button" className="ui-btn ui-entry__enter" disabled={leaving} {...way('enter', () => enter())}>{t('door.enter')}</button>
        {offered('guide') && <button type="button" className="ui-btn ui-btn--ghost ui-entry__tour" disabled={leaving} {...way('guide', () => startGuide())}>{t('walk.start')}</button>}
        {offered('film') && <button type="button" className="ui-btn ui-btn--ghost ui-entry__tour" disabled={leaving} {...way('film', playFilm)}>{t('door.film', { time: clock(filmEnd()) })}</button>}
        <p className="ui-entry__ready-note">{t(still ? 'door.still' : 'door.arrive')}</p>
        <label className="st-switch st-entry__sound"><input type="checkbox" role="switch" checked={sound} onChange={(e) => setPrefs({ sound: e.target.checked })} /><span aria-hidden="true" /><b>{t('door.sound')}</b></label>
      </div> : undefined}
    </Shell>
  )
}
export const Applying = ({ lost }: { lost?: boolean }) => { const { t } = useT(); return <div className="ui-boot st-applying" role="status"><p>{lost ? <>{t('trouble.lost')}<br />{t('room.coming')}</> : t('hud.applying')}</p></div> }
export function Trouble({ kind, least, retry }: { kind: 'nogl' | 'lost' | 'load'; least?: boolean; retry: () => void }) {
  const { t, lang } = useT()
  return (
    <main className="st" lang={bcp47(lang)} dir={dirOf(lang)}><div className="ui-root"><Frame state=" is-ready" label="st-trouble">
      <div className="ui-kicker">{t('entry.name')}</div><div role="alert"><h1 id="st-trouble" className="ui-entry__title st-trouble">{t(`trouble.${kind}`)}</h1>{!(kind === 'lost' && least) && <p className="st-trouble__text">{t(`trouble.${kind}.text`)}</p>}</div><div className="ui-entry__rule" />
      <div className="ui-entry__actions"><a className="ui-btn" href={lang === 'en' ? '/guide' : `/guide?lang=${lang}`}>{t('trouble.read')}</a><button type="button" className="ui-btn ui-btn--ghost" onClick={retry}>{t(kind === 'nogl' ? 'trouble.check' : 'trouble.again')}</button></div>
    </Frame></div></main>
  )
}
