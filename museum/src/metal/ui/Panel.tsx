'use client'
import { useMemo, type ComponentType, type ReactNode } from 'react'
import { useStone } from '../engine/state'
import { HOURS_OPEN } from '../sky/sun'
import { useT, type Key } from '../i18n'
import { LiveSection, LiveTour } from '../live-visitors/Panels'
import { useLive } from '../live-visitors/live'
import { chosen, offered, roomsShown, stationsShown } from '../sutradhar/shown'
import { setting } from '../sutradhar/lines'
import { leftAt, longLines, longOpen, minutesOf } from '../tour/long'
import { walksOffered } from '../tour/walks'
import { present, useTrail } from '../trail/trail'
import { MOMENTS } from '../world/moments'
import { enterHeadset } from '../xr/Headset'
import { startGuide } from '../tour/guide'
import { lift } from '../aloft/lift'
import { isStaff } from '../staff/needs'
import { useExhibitions } from './exhibitions'
import { makeCard } from './Card'
import { useDesk } from './desk'
import { Drawer } from './Drawer'
import { IconBook, IconCamera, IconCube, IconHeart, IconHelp, IconMap, IconTour, IconUser } from './icons'
import { AtmospherePart, LampPart, MapPart, MomentsPart, QualityPart, SoundPart } from './Menus'
import { earned, sealsShown } from './passport'
import { copyLink, lookClosely, playFilm, saveView, setPage, visitRoom, visitStation, type Sheet } from './session'
import { IconFilm, IconLens, IconLink, IconPassport, IconPaw, IconPeople, IconPicture, IconPin, IconTodo, IconUp, IconVR, IconWorks } from './stoneIcons'
import { Seal } from './Seal'
import { useStamps } from './Todo'

interface Now { online: boolean; user: boolean; company: boolean; touring: boolean; kept: number; seals: number; near: boolean; /** on their own feet: a headset takes over nothing else */ walks: boolean; /** found of all, while the family trail is on */ trail: string; /** whether any of its animals can be found today */ animals: boolean; staff: boolean; expos: boolean }
interface Entry { id: string; in: Key; name: Key; icon?: ComponentType; key?: string; note?: (n: Now) => string | number; go?: () => void; body?: ComponentType; when?: (n: Now) => boolean }
const open = (sheet: Sheet) => () => setPage({ sheet, kept: false }), away = (f: () => void) => () => { setPage({ sheet: null }); f() }
export const ENTRIES: Entry[] = [
  { id: 'tour', in: 'panel.now', name: 'live.title', body: LiveTour, when: (n) => n.touring },
  { id: 'works', in: 'panel.see', name: 'bar.works', icon: IconWorks, key: 'L', go: open('works') },
  { id: 'kept', in: 'panel.see', name: 'account.kept', icon: IconHeart, note: (n) => n.kept, go: () => setPage({ sheet: 'works', kept: true }), when: (n) => n.kept > 0 },
  { id: 'closer', in: 'panel.see', name: 'closer.title', icon: IconLens, go: lookClosely, when: (n) => n.near },
  { id: 'todo', in: 'panel.see', name: 'todo.title', icon: IconTodo, key: 'T', go: open('todo') },
  { id: 'passport', in: 'panel.see', name: 'pass.title', icon: IconPassport, key: 'K', note: (n) => `${n.seals}/${sealsShown().length}`, go: open('passport') },
  { id: 'guide', in: 'panel.see', name: 'walk.title', icon: IconTour, go: away(() => startGuide()) },
  { id: 'aloft', in: 'panel.see', name: 'aloft.title', icon: IconUp, key: 'U', go: away(() => lift()) },
  { id: 'trail', in: 'panel.see', name: 'trail.title', icon: IconPaw, note: (n) => n.trail, go: open('trail'), when: (n) => n.animals },
  { id: 'film', in: 'panel.see', name: 'hud.film', icon: IconFilm, go: away(playFilm) },
  { id: 'india', in: 'panel.see', name: 'panel.india', icon: IconPin, go: () => visitRoom('cymbals') },
  { id: 'plan', in: 'panel.see', name: 'map.full', icon: IconMap, key: 'Shift M', go: open('map') },
  { id: 'games', in: 'todo.game', name: 'todo.game', body: GamesPart, when: () => games().length > 0 },
  { id: 'light', in: 'hour.label', name: 'hour.label', body: AtmospherePart, when: () => HOURS_OPEN },
  { id: 'lamp', in: 'hour.label', name: 'torch.carry', body: LampPart, when: () => HOURS_OPEN },
  { id: 'quality', in: 'hud.qualityTitle', name: 'hud.qualityTitle', body: QualityPart },
  { id: 'map', in: 'map.button', name: 'map.button', body: MapPart },
  { id: 'sound', in: 'more.sound', name: 'more.sound', body: SoundPart },
  { id: 'moments', in: 'again.title', name: 'again.title', body: MomentsPart, when: () => MOMENTS.length > 0 },
  { id: 'photo', in: 'more.take', name: 'help.photo', icon: IconCamera, key: 'P', go: () => setPage({ sheet: null, shoot: true }) },
  { id: 'card', in: 'more.take', name: 'more.card', icon: IconPicture, go: () => void makeCard() },
  { id: 'view', in: 'more.take', name: 'more.view', icon: IconCube, go: away(() => saveView()) },
  { id: 'link', in: 'more.take', name: 'more.link', icon: IconLink, go: away(() => void copyLink()) },
  { id: 'live', in: 'panel.people', name: 'live.title', icon: IconPeople, go: open('live'), when: (n) => n.company },
  { id: 'book', in: 'panel.people', name: 'book.title', icon: IconBook, key: 'G', go: open('book'), when: (n) => n.online },
  { id: 'account', in: 'panel.people', name: 'account.in', icon: IconUser, go: open('account'), when: (n) => n.online && !n.user },
  { id: 'headset', in: 'panel.people', name: 'vr.enter', icon: IconVR, go: () => void enterHeadset(), when: (n) => n.walks },
  { id: 'exhibitions', in: 'expo.title', name: 'expo.title', body: ExhibitionsPart, when: (n) => n.expos },
  { id: 'staff', in: 'panel.people', name: 'staff.title', icon: IconTodo, key: 'Shift S', go: open('staff'), when: (n) => n.staff },
  { id: 'help', in: 'panel.people', name: 'panel.help', icon: IconHelp, key: 'H', go: open('options') },
]

const byId = (e: Entry) => e.id, FIXED = new Set(['tour', 'staff', 'help'])
/** As the curators want them; what is going on, the staff's own entry and Help keep their places. */
export const entries = (): readonly Entry[] => { const l = setting('map', 'menu'); return (l.length ? [...ENTRIES.filter((e) => FIXED.has(e.id) && e.in === 'panel.now'), ...chosen(ENTRIES.filter((e) => !FIXED.has(e.id)), l, byId), ...ENTRIES.filter((e) => FIXED.has(e.id) && e.in !== 'panel.now')] : ENTRIES).filter((e) => offered(e.id)) }

export function Row({ icon: Icon, mark, label, title, note, onClick, current, id }: { icon?: ComponentType; mark?: ReactNode; label?: ReactNode; title: string; note?: ReactNode; onClick: () => void; current?: boolean; id?: string }) {
  return (
    <li className="ui-favs__item"><button type="button" className="ui-favs__main" data-entry={id} aria-current={current ? 'location' : undefined} onClick={onClick}>
      <span className="ui-favs__thumb" aria-hidden="true">{Icon ? <Icon /> : mark}</span>
      <span className="ui-favs__text">{label && <span className="ui-favs__label">{label}</span>}<span className="ui-favs__title">{title}</span></span>
      {note != null && note !== '' && <span className="st-rownote">{note}</span>}
    </button></li>
  )
}
const games = () => stationsShown().filter((s) => s.kind === 'game')
/** Each game by its name and its seal, and the way to its bench. */
function GamesPart() { const { t, station } = useT(), have = useStamps(); return <ul className="ui-favs st-games">{games().map((s) => <Row key={s.id} id={s.id} mark={<Seal id={s.id} on={s.id in have} />} title={station(s.id).name} label={station(s.id).line} note={s.id in have ? t('todo.done') : t('todo.go')} onClick={() => visitStation(s.id)} />)}</ul> }
function ExhibitionsPart() {
  const list = useExhibitions(), here = location.pathname.replace(/\/$/, '')
  return <ul className="ui-favs">{list.map((e) => <li key={e.id} className="ui-favs__item"><a className="ui-favs__main st-work" href={e.path} aria-current={e.path === here ? 'page' : undefined}><span className="ui-favs__text">{e.subtitle && <span className="ui-favs__label">{e.subtitle}</span>}<span className="ui-favs__title">{e.title}</span></span></a></li>)}</ul>
}
export function MenuDrawer({ company }: { company: boolean }) {
  const { t, room, num, figures, lang } = useT(), zone = useStone((s) => s.zone), { online, user, kept } = useDesk(), v = useLive(), trail = useTrail(), near = useStone((s) => !!s.near && s.phase === 'walk'), walks = useStone((s) => s.phase === 'walk')
  const all = present(useStone((s) => s.pieces))
  const now: Now = { online: !!online, user: !!user, company, touring: touring(v), kept: kept.size, seals: earned(useStamps()), near, trail: trail.on ? `${all.filter((b) => trail.found.includes(b)).length}/${all.length}` : '', animals: all.length > 0, walks, staff: isStaff(user?.role), expos: useExhibitions().length > 1 }
  const parts = new Map<Key, Entry[]>(); for (const e of entries()) if (!e.when || e.when(now)) parts.set(e.in, [...(parts.get(e.in) ?? []), e])
  const rooms = <section key="rooms" className="st-part" aria-labelledby="st-p-rooms"><h3 id="st-p-rooms" className="ui-kicker">{t('pass.rooms')}</h3><ul className="ui-favs">{roomsShown().map((z, i) => <Row key={z.id} id={`room-${z.id}`} mark={num(i + 1, { minimumIntegerDigits: 2 })} title={room(z.id).name} current={zone === z.id} label={zone === z.id ? t('plan.here') : undefined} onClick={() => visitRoom(z.id)} />)}</ul></section>
  const pieces = useStone((q) => q.pieces), long = useMemo(() => longOpen(pieces), [pieces]), left = leftAt(long)
  /** The long tour and the curators' own walks stand under the museum's. */
  const row = (e: Entry) => [<Row key={e.id} id={e.id} icon={e.icon} title={t(e.name)} note={e.note ? figures(String(e.note(now))) : e.key && e.key.split(' ').map((q) => <kbd key={q} className="ui-kbd">{q}</kbd>)} onClick={e.go!} />, ...(e.id === 'guide' ? [<Row key="long" id="walk-long" icon={IconTour} label={t('walk.length', { s: num(long.length), n: num(minutesOf(long.length)) })} title={t('walk.long')} onClick={away(() => startGuide(0, longLines(), true))} />, ...(left ? [<Row key="long-on" id="walk-long-on" icon={IconTour} label={t('walk.long')} title={t('walk.goOn', { i: num(left + 1), n: num(long.length) })} onClick={away(() => startGuide(left, longLines(), true))} />] : []), ...walksOffered(lang).map((w) => <Row key={w.id} id={`walk-${w.id}`} icon={IconTour} title={w.name} note={num(w.lines.length)} onClick={away(() => startGuide(0, w.lines))} />)] : [])]
  return (
    <Drawer title={t('panel.title')} kicker={t('panel.kicker')} back={false}>
      {!parts.has('panel.see') && rooms}
      {[...parts].flatMap(([k, list]) => {
        const rows = list.filter((e) => e.go), part = <section key={k} className="st-part" aria-labelledby={`st-p-${k}`}><h3 id={`st-p-${k}`} className="ui-kicker">{t(k)}</h3>
          {list.map((e) => e.body && <e.body key={e.id} />)}
          {rows.length > 0 && <ul className="ui-favs">{rows.flatMap(row)}</ul>}</section>
        return k === (parts.has('todo.game') && parts.has('panel.see') ? 'todo.game' : 'panel.see') ? [part, rooms] : [part]
      })}
    </Drawer>
  )
}
export const touring = (v: ReturnType<typeof useLive>) => !!v && (!!v.joined || !!v.leading || v.tours.some((k) => !k.lost && !v.declined.includes(k.id)))
export const LiveDrawer = () => { const { t } = useT(); return <Drawer title={t('live.title')}><LiveTour /><LiveSection /></Drawer> }
