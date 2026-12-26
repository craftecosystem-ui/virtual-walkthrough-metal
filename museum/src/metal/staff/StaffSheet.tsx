'use client'
import { useEffect, useState } from 'react'
import { get, useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { useDesk } from '../ui/desk'
import { Drawer } from '../ui/Drawer'
import { current, toast, visitPiece } from '../ui/session'
import type { Pose } from '../world/before'
import { placesOf } from '../world/twins'
import { isStaff, lacking, studioLink, viewLink } from './needs'

const here = (): Pose => { const v = current()?.visitor, d = 180 / Math.PI; return v ? [v.pos.x, v.pos.z, ((((v.yaw * d) % 360) + 360) % 360), v.pitch * d, v.pos.y] : [0, 0, 0, 0, 0] }
export function StaffSheet() {
  const { user } = useDesk(), { t, room, work, reads } = useT(), pieces = useStone((s) => s.pieces), near = useStone((s) => s.near), zone = useStone((s) => s.zone), [at, setAt] = useState(here)
  useEffect(() => { const k = setInterval(() => setAt(here()), 300); return () => clearInterval(k) }, [])
  if (!isStaff(user?.role)) return <Drawer title={t('staff.title')}><p>{t('staff.only')}</p></Drawer>
  const copy = async (s: string) => { try { await navigator.clipboard.writeText(s); toast(t('staff.copied')) } catch { toast(t('staff.uncopied')) } }
  const p = pieces.find((q) => q.id === near), slot = p && placesOf(p, pieces)[0], list = pieces.map((q) => ({ q, lack: lacking(q) })).filter((k) => k.lack.length)
  return (
    <Drawer title={t('staff.title')}>
      <h3 className="ui-kicker">{t('staff.here')}</h3><p>{room(zone).name}<br /><code>x {at[0].toFixed(1)}, z {at[1].toFixed(1)}, {at[2].toFixed(0)}°</code></p>
      <p className="st-row"><button type="button" className="st-btn" onClick={() => void copy(viewLink(location.origin, location.pathname, here(), get().hour))}>{t('staff.view')}</button></p>
      {p && <><h3 className="ui-kicker">{t('staff.near')}</h3><p><span lang={reads(p.title)}>{work(p).title}</span><br /><code>{p.id}{slot && `, ${slot.id}`}</code></p><p className="st-row"><a className="st-btn" href={studioLink(p.id)} target="_blank" rel="noopener">{t('staff.edit')}</a>{slot && <button type="button" className="st-btn" onClick={() => void copy(slot.id)}>{t('staff.slot')}</button>}</p></>}
      <h3 className="ui-kicker">{t('staff.needs')}</h3><p>{list.length ? t('staff.count', { n: list.length }) : t('staff.none')}</p>
      <ul className="ui-favs">{list.map(({ q, lack }) => <li key={q.id} className="ui-favs__item"><button type="button" className="ui-favs__main st-work" onClick={() => visitPiece(q.id, false)}><span className="ui-favs__text"><span className="ui-favs__label">{lack.map((k) => t(`staff.${k}` as Key)).join(', ')}</span><span className="ui-favs__title" lang={reads(q.title)}>{work(q).title}</span></span></button></li>)}</ul>
    </Drawer>
  )
}
