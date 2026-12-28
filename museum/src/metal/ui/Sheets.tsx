'use client'
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useStone } from '../engine/state'
import { useT } from '../i18n'
import { machinesShown, roomsShown } from '../sutradhar/shown'
import { TrailSheet } from '../trail/TrailSheet'
import { PARTS, partOf, type Part } from '../world/gathering'
import { counted } from '../../../app/number'
import { placesOf } from '../world/twins'
import { AccountSheet } from './Account'
import { onView } from './content'
import { useDesk } from './desk'
import { Drawer } from './Drawer'
import { BookSheet } from './GuestBook'
import { Help } from './Help'
import { IconHeart } from './icons'
import { MapSheet } from './Map'
import { LiveDrawer, MenuDrawer } from './Panel'
import { PassportSheet } from './PassportSheet'
import { getPage, visitMachine, visitPiece, type Sheet } from './session'
import { TodoSheet } from './Todo'
import { ENGLISH, type Label } from '../i18n/core'
import type { Piece } from '../world/collection'

const StaffSheet = lazy(() => import('../staff/StaffSheet').then((m) => ({ default: m.StaffSheet })))
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function WorksSheet() {
  const pieces = useStone((s) => s.pieces), [q, setQ] = useState(''), [mine, setMine] = useState(() => getPage().kept), [from, setFrom] = useState<Part | ''>(''), { kept } = useDesk(), { t, room, work, reads } = useT(), line = (p: Label) => `${p.title} ${p.place} ${p.date} ${p.material}`
  const rooms = useMemo(() => { const k = plain(q.trim()), where = (p: Piece) => { const z = placesOf(p, pieces)[0].zone; return `${ENGLISH.rooms[z].name} ${room(z).name}` }, list = onView(pieces).filter((p) => (!mine || kept.has(p.id)) && (!from || partOf(p) === from) && (!k || plain(`${line(p)} ${line(work(p))} ${where(p)}`).includes(k))); /* what we built ourselves is found here too, but it is no work, is counted apart and cannot be kept */ const own = mine || from ? [] : machinesShown().filter((m) => !k || plain(`${m.title} ${work(m).title} ${t('ours.head')} ${ENGLISH.text['ours.head']} ${ENGLISH.rooms[m.zone].name} ${room(m.zone).name}`).includes(k)); return roomsShown().map((z) => ({ z, list: list.filter((p) => placesOf(p, pieces)[0].zone === z.id), own: own.filter((m) => m.zone === z.id) })).filter((r) => r.list.length || r.own.length) }, [pieces, q, mine, from, kept, work, room, t])
  const { works: n, nature } = counted(rooms.flatMap((r) => r.list)), ours = rooms.reduce((a, r) => a + r.own.length, 0), told = [...(n || !(ours || nature) ? [n === 1 ? t('count.work') : t('count.works', { n })] : []), ...(nature ? [nature === 1 ? t('count.nature1') : t('count.nature', { n: nature })] : []), ...(ours ? [ours === 1 ? t('count.ours1') : t('count.ours', { n: ours })] : [])].join(' · ')
  return (
    <Drawer title={t('works.title')}>
      <div className="st-find"><label htmlFor="st-q">{t('works.find')}</label><input id="st-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /><p role="status">{told}</p></div>
      <div className="st-seg" role="group" aria-label={t('works.from')}>{(['', ...PARTS] as const).map((g) => <button key={g} type="button" aria-pressed={from === g} onClick={() => setFrom(g)}>{t(g ? `works.${g}` : 'works.all')}</button>)}</div>
      <Switch on={mine} set={setMine}>{t('works.kept')}</Switch>
      {!rooms.length && <p className="st-none">{mine && !q ? t('works.nokept') : t('works.none', { q })}</p>}
      {rooms.map(({ z, list, own }) => (
        <section key={z.id} className="st-works" aria-labelledby={`st-w-${z.id}`}>
          <h3 className="ui-kicker" id={`st-w-${z.id}`}>{room(z.id).name}</h3>
          <ul className="ui-favs">{list.map((q) => ({ q, p: work(q) })).map(({ q, p }) => <li key={p.id} className="ui-favs__item"><button type="button" className="ui-favs__main st-work" onClick={() => visitPiece(p.id, true)}><span className="ui-favs__text"><span className="ui-favs__label">{p.place || p.date ? <>{p.place && <span lang={reads(q.place)}>{p.place}</span>}{p.place && p.date && ', '}{p.date && <span lang={reads(q.date)}>{p.date}</span>}</> : <span lang="en">{p.credit}</span>}</span><span className="ui-favs__title" lang={reads(q.title)}>{p.title}</span></span>{kept.has(p.id) && <span className="st-rownote" title={t('work.kept')}><IconHeart filled /></span>}</button></li>)}
            {own.map((m) => <li key={m.id} className="ui-favs__item"><button type="button" className="ui-favs__main st-work" onClick={() => visitMachine(m.id)}><span className="ui-favs__text"><span className="ui-favs__label">{t('ours.head')}</span><span className="ui-favs__title" lang={reads(m.title)}>{work(m).title}</span></span></button></li>)}</ul>
        </section>
      ))}
    </Drawer>
  )
}

export function Switch({ on, set, children, note, disabled }: { on: boolean; set: (v: boolean) => void; children: ReactNode; note?: string; disabled?: boolean }) {
  return <label className="st-switch"><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /><span aria-hidden="true" /><b>{children}{note && <small>{note}</small>}</b></label>
}
export function Drawers({ sheet, company }: { sheet: Sheet; company: boolean }) {
  switch (sheet) {
    case 'menu': return <MenuDrawer company={company} />
    case 'works': return <WorksSheet key={String(getPage().kept)} />
    case 'todo': return <TodoSheet />
    case 'passport': return <PassportSheet />
    case 'book': return <BookSheet />
    case 'live': return <LiveDrawer />
    case 'trail': return <TrailSheet />
    case 'staff': return <Suspense fallback={null}><StaffSheet /></Suspense>
    default: return null
  }
}
export function Modals({ sheet, live }: { sheet: Sheet; live?: ReactNode }) {
  return sheet === 'map' ? <MapSheet /> : sheet === 'options' ? <Help live={live} /> : sheet === 'account' ? <AccountSheet /> : null
}
