'use client'
import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useStone } from '../engine/state'
import { useT } from '../i18n'
import { roomsShown } from '../sutradhar/shown'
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
import { getPage, visitPiece, type Sheet } from './session'
import { TodoSheet } from './Todo'
import { ENGLISH, type Label } from '../i18n/core'
import type { Piece } from '../world/collection'

const StaffSheet = lazy(() => import('../staff/StaffSheet').then((m) => ({ default: m.StaffSheet })))
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function WorksSheet() {
  const pieces = useStone((s) => s.pieces), [q, setQ] = useState(''), [mine, setMine] = useState(() => getPage().kept), { kept } = useDesk(), { t, room, work, reads } = useT(), line = (p: Label) => `${p.title} ${p.place} ${p.date} ${p.material}`
  const rooms = useMemo(() => { const k = plain(q.trim()), where = (p: Piece) => { const z = placesOf(p, pieces)[0].zone; return `${ENGLISH.rooms[z].name} ${room(z).name}` }, list = onView(pieces).filter((p) => (!mine || kept.has(p.id)) && (!k || plain(`${line(p)} ${line(work(p))} ${where(p)}`).includes(k))); return roomsShown().map((z) => ({ z, list: list.filter((p) => placesOf(p, pieces)[0].zone === z.id) })).filter((r) => r.list.length) }, [pieces, q, mine, kept, work, room])
  const n = rooms.reduce((a, r) => a + r.list.length, 0)
  return (
    <Drawer title={t('works.title')}>
      <div className="st-find"><label htmlFor="st-q">{t('works.find')}</label><input id="st-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /><p role="status">{n === 1 ? t('count.work') : t('count.works', { n })}</p></div>
      <Switch on={mine} set={setMine}>{t('works.kept')}</Switch>
      {n === 0 && <p className="st-none">{mine && !q ? t('works.nokept') : t('works.none', { q })}</p>}
      {rooms.map(({ z, list }) => (
        <section key={z.id} className="st-works" aria-labelledby={`st-w-${z.id}`}>
          <h3 className="ui-kicker" id={`st-w-${z.id}`}>{room(z.id).name}</h3>
          <ul className="ui-favs">{list.map((q) => ({ q, p: work(q) })).map(({ q, p }) => <li key={p.id} className="ui-favs__item"><button type="button" className="ui-favs__main st-work" onClick={() => visitPiece(p.id, true)}><span className="ui-favs__text"><span className="ui-favs__label">{p.place || p.date ? <>{p.place && <span lang={reads(q.place)}>{p.place}</span>}{p.place && p.date && ', '}{p.date && <span lang={reads(q.date)}>{p.date}</span>}</> : <span lang="en">{p.credit}</span>}</span><span className="ui-favs__title" lang={reads(q.title)}>{p.title}</span></span>{kept.has(p.id) && <span className="st-rownote" title={t('work.kept')}><IconHeart filled /></span>}</button></li>)}</ul>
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
    case 'staff': return <Suspense fallback={null}><StaffSheet /></Suspense>
    default: return null
  }
}
export function Modals({ sheet, live }: { sheet: Sheet; live?: ReactNode }) {
  return sheet === 'map' ? <MapSheet /> : sheet === 'options' ? <Help live={live} /> : sheet === 'account' ? <AccountSheet /> : null
}
