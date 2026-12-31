'use client'
import { HOURS_OPEN } from '../sky/sun'
import { GongSwitch } from './GongCard'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { canBuzz } from '../engine/buzz'
import { useT, type Key } from '../i18n'
import { setting } from '../sutradhar/lines'
import { closed, offered } from '../sutradhar/shown'
import { makeCard } from './Card'
import { SheetFrame } from './Frame'
import { coarse } from './Hud'
import { ViewChoice } from './MapSwitch'
import { LanguageSwitch, MomentsPart, Slide, Toggle } from './Menus'
import { setPrefs, usePrefs, type Prefs } from './prefs'
import { isStaff } from '../staff/needs'
import { useDesk } from './desk'
import { useExhibitions } from './exhibitions'
import { clock, copyLink, filmEnd, playFilm, saveView, setPage } from './session'
import { hasVoice, onVoices, Speaker } from './voice'
import { startGuide } from '../tour/guide'
import { lift } from '../aloft/lift'

const DESK: [Key, Key | null, string[]][] = [
  ['keys.look', 'help.drag', []], ['keys.walk', null, ['W', 'A', 'S', 'D', '↑', '↓']], ['help.turn', null, ['←', '→']], ['help.upDown', null, ['Page Up', 'Page Down']], ['help.run', null, ['Shift']], ['keys.jump', null, ['Space']], ['bell.strike', null, ['B']],
  ['help.mouseLook', null, ['V']], ['help.walkTo', 'help.clickFloor', []], ['help.details', 'help.clickWork', []], ['help.lean', 'help.wheel', []], ['help.nearby', null, ['E', 'Enter']], ['walk.keys', null, ['Space', '[', ']']], ['help.workKeys', null, ['←', '→', '+', '−', 'N']], ['closer.key', null, ['C']], ['help.lamp', null, ['F']],
  ['keys.hour', null, ['1', '2', '3']], ['torch.carry', null, ['F']], ['help.map', null, ['M']], ['map.full', null, ['Shift', 'M']], ['help.worksTodo', null, ['L', 'T']], ['help.passBook', null, ['K', 'G']], ['help.photo', null, ['P']], ['frame.key', null, ['[', ']']], ['aloft.key', null, ['U']], ['live.trace.key', null, ['R']], ['help.tab', null, ['Tab']], ['sheet.close', null, ['Esc']],
]
const STAFF: (typeof DESK)[number] = ['staff.title', null, ['Shift', 'S']], EXPOS: (typeof DESK)[number] = ['expo.title', 'panel.title', []]
const TOUCH: [Key, Key][] = [['keys.look', 'help.dragFinger'], ['keys.walk', 'help.joystick'], ['help.walkTo', 'help.tapFloor'], ['keys.jump', 'help.jumpButton'], ['help.details', 'help.tapWork'], ['help.lean', 'help.pinch'], ['help.travel', 'help.tapRoom'], ['walk.title', 'help.routeButton'], ['bar.film', 'help.filmButton']]
/** What is not offered has no key and no button. */
const WITH: Partial<Record<Key, () => boolean>> = {
  'keys.jump': () => setting('walking', 'jump'), 'help.walkTo': () => setting('walking', 'click'), 'walk.keys': () => offered('guide'), 'walk.title': () => offered('guide'), 'keys.hour': () => HOURS_OPEN, 'torch.carry': () => HOURS_OPEN,
  'help.photo': () => offered('photo'), 'frame.key': () => offered('photo'), 'live.trace.key': () => offered('photo'), 'aloft.key': () => offered('aloft'), 'bar.film': () => offered('film'), 'expo.title': () => setting('map', 'side'),
}
/** Two of a row's keys stand for two things; the row goes when both do. */
const KEYS: Partial<Record<Key, readonly [string, string][]>> = { 'help.worksTodo': [['T', 'todo']], 'help.passBook': [['K', 'passport'], ['G', 'book']] }
const there = (a: Key) => WITH[a]?.() ?? true, left = (a: Key, k: string[]) => k.filter((x) => KEYS[a]?.every(([key, what]) => key !== x || offered(what)) ?? true)
type Flag = 'still' | 'contrast' | 'large' | 'pointer' | 'captions' | 'heard' | 'labels' | 'buzz' | 'sound'

export function Help({ live }: { live?: ReactNode }) {
  const p = usePrefs(), { t, lang, room } = useT(), voice = useSyncExternalStore(onVoices, () => hasVoice(lang), () => false), [touch] = useState(coarse), [mouse] = useState(() => matchMedia('(any-pointer: fine)').matches), shut = () => setPage({ sheet: null }), staff = isStaff(useDesk().user?.role), expos = useExhibitions().length > 1
  const flag = (f: Flag, name: Key, note?: Key) => <Toggle id={f} on={p[f]} set={(v) => setPrefs({ [f]: v } as Partial<Prefs>)} name={t(name)} note={note && t(note)} />
  const desk = <section key="d" className={`ui-help__col${touch ? ' ui-help__col--secondary' : ''}`}><h3 className="ui-kicker">{t('help.desk')}</h3><ul className="ui-help__list">{[...DESK, ...(expos ? [EXPOS] : []), ...(staff ? [STAFF] : [])].filter(([a, g, k]) => there(a) && (g || left(a, k).length > 0)).map(([a, g, k0]) => [a, g, left(a, k0)] as const).map(([a, g, k]) => <li key={a}><span>{t(a)}</span><span className="ui-help__keys">{g && <span className="ui-help__gesture">{t(g)}</span>}{k.map((x) => <kbd className="ui-kbd" key={x}>{x}</kbd>)}</span></li>)}{!closed('carillon') && <li><span>{room('carillon').name}</span><span className="ui-help__keys"><kbd className="ui-kbd">1</kbd><span aria-hidden="true">–</span><kbd className="ui-kbd">8</kbd></span></li>}</ul></section>
  const thumbs = <section key="t" className={`ui-help__col${touch ? '' : ' ui-help__col--secondary'}`}><h3 className="ui-kicker">{t('help.touch')}</h3><ul className="ui-help__list">{TOUCH.filter(([a]) => (a === 'keys.walk' ? setting('walking', 'touch') : there(a))).map(([a, g]) => <li key={a}><span>{t(a)}</span><span className="ui-help__keys"><span className="ui-help__gesture">{t(g)}</span></span></li>)}</ul></section>
  return (
    <SheetFrame title={t('help.title')} kicker={t('help.kicker')}>
      <div className="ui-help__cols">{touch ? [thumbs, desk] : [desk, thumbs]}</div>
      <p className="ui-help__foot">{t('help.foot')}</p><p className="ui-help__foot"><a href="/credits">{t('more.credits')} <span className="st-onward">→</span></a></p>
      <MomentsPart />
      <section className="ui-a11y" aria-labelledby="st-h-a"><h3 id="st-h-a" className="ui-kicker">{t('help.settings')}</h3>
        <ul className="ui-a11y__list">
          {flag('still', 'more.still', 'more.still.note')}<GongSwitch />{flag('contrast', 'help.contrast', 'help.contrast.note')}{flag('large', 'help.large', 'help.large.note')}{mouse && flag('pointer', 'help.pointer')}{flag('captions', 'more.captions')}{flag('heard', 'heard.title', 'heard.note')}{flag('labels', 'more.labels')}
          <Slide name={t('more.sense')} min={0.3} max={2.5} step={0.1} value={p.sense} onChange={(sense) => setPrefs({ sense })} />{canBuzz() && flag('buzz', 'more.buzz', 'more.buzz.note')}
          <li className="ui-a11y__row st-langrow"><span className="ui-a11y__text"><span>{t('more.language')}</span></span><LanguageSwitch within /></li>
          <li className="ui-a11y__row mm-setrow"><span className="ui-a11y__text"><span>{t('map.button')}</span></span><ViewChoice card /></li>
        </ul>
        <p className="ui-a11y__guide"><a href={lang === 'en' ? '/guide' : `/guide?lang=${lang}`}>{t('trouble.read')} <span className="st-onward">→</span></a></p></section>
      <section className="ui-a11y" aria-labelledby="st-h-s"><h3 id="st-h-s" className="ui-kicker">{t('more.sound')}</h3>
        <ul className="ui-a11y__list">{flag('sound', 'more.rooms', 'more.rooms.note')}<Slide name={t('more.volume')} min={0} max={1} step={0.05} value={p.volume} disabled={!p.sound} onChange={(volume) => setPrefs({ volume })} />
          {Speaker.available && <Toggle id="voice" on={p.voice} set={(v) => setPrefs({ voice: v })} name={t('more.voice')} note={t(voice ? 'more.voice.note' : 'more.voice.none')} />}</ul></section>
      <section className="ui-a11y" aria-labelledby="st-h-t"><h3 id="st-h-t" className="ui-kicker">{t('more.take')}</h3>
        <p className="st-row">{offered('photo') && <button type="button" className="st-btn" onClick={() => setPage({ sheet: null, shoot: true })}>{t('more.photo')}</button>}{offered('card') && <button type="button" className="st-btn" onClick={() => void makeCard()}>{t('more.card')}</button>}<button type="button" className="st-btn" onClick={() => { shut(); saveView() }}>{t('more.view')}</button>{offered('link') && <button type="button" className="st-btn" onClick={() => { shut(); void copyLink() }}>{t('more.link')}</button>}{offered('guide') && <button type="button" className="st-btn" onClick={() => { shut(); startGuide() }}>{t('walk.start')}</button>}{offered('aloft') && <button type="button" className="st-btn" onClick={() => { shut(); lift() }}>{t('aloft.title')}</button>}{offered('trail') && <button type="button" className="st-btn" onClick={() => setPage({ sheet: 'trail' })}>{t('trail.title')}</button>}{offered('film') && <button type="button" className="st-btn" onClick={() => { shut(); playFilm() }}>{t('door.film', { time: clock(filmEnd()) })}</button>}</p></section>
      {live}
    </SheetFrame>
  )
}
