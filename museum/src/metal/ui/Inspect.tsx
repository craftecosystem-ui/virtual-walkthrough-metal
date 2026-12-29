'use client'
import { InRoom } from './InRoom'
import { IconClose, IconHeart } from './icons'
import { useEffect, useRef, useState } from 'react'
import type { PerspectiveCamera } from 'three'
import { get, useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { closed, offered, relatedTo, saleOf, spokenWork } from '../sutradhar/shown'
import { SLOT_BY_ID } from '../world/plan'
import { roomOnly } from '../world/roomOnly'
import { makeCard } from './Card'
import { creditParts, licenceUrl, sourceLink } from './content'
import { keep, useDesk } from './desk'
import { Thread } from './GuestBook'
import { usePage } from './Hud'
import { closePiece, cue, current, detailComing, neighbours, setPage, visitPiece } from './session'
import { IconLens } from './stoneIcons'
import { openBook, WorkLabel } from './WorkLabel'

const LAMPS: [Key, number, number][] = [['lamp.left', -0.95, 0.15], ['lamp.above', 0, 0.95], ['lamp.right', 0.95, 0.15], ['lamp.front', 0.05, 0.1]]
export function Inspect() {
  const w = useT(), { t, room } = w, { closer } = usePage(), zone = useStone((s) => s.zone), { kept, online } = useDesk(), [notes, setNotes] = useState(false)
  const id = useStone((s) => s.open), p = useStone((s) => s.pieces.find((x) => x.id === s.open)), head = useRef<HTMLHeadingElement>(null), [lamp, setLamp] = useState({ x: -0.62, y: 0.42 }), [shut, setShut] = useState(false), [lit, setLit] = useState(false), [more, setMore] = useState(0)
  useEffect(() => { if (id) { head.current?.focus({ preventScroll: true }); setLamp({ x: -0.62, y: 0.42 }); setNotes(false); setLit(false); setMore(0) } }, [id])
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) setLit((v) => !v) }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const was = useRef(false)
  useEffect(() => { current()?.light({ lamp: lit, more }); if (was.current !== lit) { was.current = lit; if (get().open) cue(lit ? 'lamp-on' : 'lamp-off') } }, [lit, more, id])
  const [coming, setComing] = useState(false)
  useEffect(() => { if (!id) return; const f = () => setComing(detailComing(id)), k = setInterval(f, 300); f(); return () => clearInterval(k) }, [id])
  const panel = useRef<HTMLElement>(null)
  useEffect(() => { const k = setTimeout(() => void openBook(w.lang).catch(() => { }), 3000); return () => clearTimeout(k) }, [w.lang])
  useEffect(() => {
    const c = current()?.camera, el = panel.current; if (!id || !c || !el || closer) return
    const fit = () => { aside(c, el) }
    const ro = new ResizeObserver(fit); ro.observe(el); fit()
    return () => { ro.disconnect(); c.clearViewOffset() }
  }, [id, closer])
  const lens = useRef<HTMLButtonElement>(null), near2 = useRef(false)
  useEffect(() => { if (near2.current && !closer) lens.current?.focus({ preventScroll: true }); near2.current = closer }, [closer])
  if (!p) return null
  const near = neighbours(p.id), move = (x: number, y: number) => { setLamp({ x, y }); current()?.lamp(x, y) }, src = sourceLink(p), lic = licenceUrl(p.license), owed = creditParts(p)
  const kin = [...new Set(relatedTo(p.id))].flatMap((k) => { const q = k.trim() === p.id ? null : get().pieces.find((x) => x.id === k.trim() && !x.held && SLOT_BY_ID[x.slot] && !SLOT_BY_ID[x.slot].bare && !closed(SLOT_BY_ID[x.slot].zone)); return q ? [q] : [] }), sale = saleOf(p.id), heard = spokenWork(p.id, w.lang)
  const own = w.work(p)
  return (
    <aside ref={panel} className="ui-info is-open st-piece" data-shut={shut || undefined} aria-labelledby="st-piece-title"><div className="ui-info__sheet ui-panel">
      <div className="ui-info__grip" aria-hidden="true" />
      <header className="ui-info__head"><div className="ui-kicker">{room(zone).name}</div><h2 id="st-piece-title" className="ui-info__title" lang={w.reads(p.title)} ref={head} tabIndex={-1}>{own.title}</h2>
        <button type="button" className={`ui-icon-btn ui-info__fav${kept.has(p.id) ? ' is-on' : ''}`} aria-pressed={kept.has(p.id)} aria-label={t(kept.has(p.id) ? 'work.kept' : 'work.keep')} data-tip={t(kept.has(p.id) ? 'work.kept' : 'work.keep')} onClick={() => void keep(p.id)}><IconHeart filled={kept.has(p.id)} /></button>
        <button type="button" className="ui-icon-btn ui-info__close" aria-label={t('work.back')} onClick={closePiece}><IconClose /></button>
        <p className="st-detail" role="status">{coming && t('work.loading')}</p>
        <button type="button" className="ui-info__link st-only-small" aria-expanded={!shut} onClick={() => setShut(!shut)}>{t(shut ? 'work.read' : 'work.look')}</button></header>
      <div className="ui-info__body st-piece__body">
        <WorkLabel key={`label-${p.id}`} piece={p} />
        {heard && <audio key={heard} className="st-heard" controls preload="none" src={heard} lang={w.reads(p.title)} aria-label={own.title} />}
        <p className="st-row"><button ref={lens} type="button" className="st-btn st-btn--icon" aria-keyshortcuts="C" onClick={() => setPage({ closer: true })}><IconLens />{t('closer.open')}</button>{offered('card') && !roomOnly(p.id) && <button type="button" className="st-btn" onClick={() => void makeCard()}>{t('work.share')}</button>}{sale && <a className="st-btn" href={sale} {...(sale.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{w.station('market-desk').name}</a>}</p>
        {kin.length > 0 && <section aria-labelledby="st-kin-h"><h3 id="st-kin-h" className="ui-kicker">{t('bar.works')}</h3><ul className="ui-favs">{kin.map((q) => <li key={q.id} className="ui-favs__item"><button type="button" className="ui-favs__main st-work" onClick={() => visitPiece(q.id, true)}><span className="ui-favs__text"><span className="ui-favs__label">{w.room(SLOT_BY_ID[q.slot].zone).name}</span><span className="ui-favs__title" lang={w.reads(q.title)}>{w.work(q).title}</span></span></button></li>)}</ul></section>}
        <InRoom key={`room-${p.id}`} piece={p} />
        {!p.confirmed && <p className="st-hint">{t('work.unconfirmed')}</p>}
        <section className="st-lamp" aria-labelledby="st-lamp-h"><h3 id="st-lamp-h">{t('lamp.title')}</h3>
          <p className="st-hint">{t('lamp.hint')}</p>
          <label className="st-range">{t('lamp.more')}<input type="range" min="0" max="1" step="0.05" value={more} onChange={(e) => setMore(+e.target.value)} /></label>
          <p className="st-row"><button type="button" className="st-btn" aria-pressed={lit} aria-keyshortcuts="F" onClick={() => setLit(!lit)}>{t('lamp.own')}</button></p>
          {lit && <><p className="st-hint">{t('lamp.move')}</p><p className="st-row st-place">{LAMPS.map(([n, x, y]) => <button key={n} type="button" className="st-btn" onClick={() => move(x, y)}>{t(n)}</button>)}</p>
          <label className="st-range">{t('lamp.x')}<input type="range" dir="ltr" min="-0.95" max="0.95" step="0.05" value={lamp.x} onChange={(e) => move(+e.target.value, lamp.y)} /></label>
          <label className="st-range">{t('lamp.y')}<input type="range" min="-0.95" max="0.95" step="0.05" value={lamp.y} onChange={(e) => move(lamp.x, +e.target.value)} /></label></>}
          <p className="st-row st-place"><button type="button" className="st-btn" onClick={() => current()?.orbit(-0.35, 0)}>{t('lamp.turnLeft')}</button><button type="button" className="st-btn" onClick={() => current()?.orbit(0.35, 0)}>{t('lamp.turnRight')}</button><button type="button" className="st-btn" onClick={() => current()?.zoom(0.8)}>{t('lamp.nearer')}</button><button type="button" className="st-btn" onClick={() => current()?.zoom(1.25)}>{t('lamp.further')}</button></p>
        </section>
        <p className="ui-info__credit"><span lang="en" dir="ltr">{owed[0]}{lic && owed[1] ? <a href={lic} target="_blank" rel="noopener noreferrer license">{owed[1]}</a> : p.license === 'Shown by permission of the owner' ? <bdi lang={w.lang}>{t('work.permission')}</bdi> : owed[1]}{owed[2]}</span>{src && <> <a href={src} target="_blank" rel="noopener noreferrer">{t('work.source')}</a></>}</p>
        {online && offered('book') && <details className="st-notes" key={`notes-${p.id}`} onToggle={(e) => setNotes(e.currentTarget.open)}><summary>{t('book.notes')}</summary>{notes && <Thread work={p.id} />}</details>}
      </div>
      {near && <nav className="ui-info__foot st-next" aria-label={t('work.inroom')}><button type="button" className="st-btn" onClick={() => visitPiece(near[0].id, true)}><small>{t('work.previous')}</small><span lang={w.reads(near[0].title)}>{w.work(near[0]).title}</span></button><button type="button" className="st-btn" onClick={() => visitPiece(near[1].id, true)}><small>{t('work.next')}</small><span lang={w.reads(near[1].title)}>{w.work(near[1]).title}</span></button></nav>}
    </div></aside>
  )
}
export const aside = (c: PerspectiveCamera, el: HTMLElement) => { const w = innerWidth, h = innerHeight, side = w > 720; c.setViewOffset(w, h, side ? (el.offsetWidth + 18) / 2 : 0, side ? 0 : el.offsetHeight / 2, w, h) }
export const nextPiece = (d: 0 | 1) => { const id = get().open, n = id && neighbours(id); if (n) visitPiece(n[d].id, true) }
