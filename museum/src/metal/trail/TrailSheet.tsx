'use client'
import { useEffect, useState } from 'react'
import { SITE } from '../../site'
import { useStone } from '../engine/state'
import { bcp47, tr, useT, type Key } from '../i18n'
import { brush } from '../i18n/paint'
import { Drawer } from '../ui/Drawer'
import { save, setPage, toast, visitPiece } from '../ui/session'
import { placesOf } from '../world/twins'
import { againTrail, BEASTS, present, startTrail, stopTrail, told, useTrail, type Beast } from './trail'

const clue = (id: Beast) => `trail.${id}` as Key
export function TrailSheet() {
  const { on, found } = useTrail(), pieces = useStone((s) => s.pieces), { t, room, work, reads } = useT(), all = present(pieces), n = all.filter((id) => found.includes(id)).length, [told, setTold] = useState<readonly Beast[]>([])
  if (!on) return <Drawer title={t('trail.title')}><p>{t('trail.lead', { n: all.length })}</p><p className="st-row st-pass__end"><button type="button" className="st-btn st-btn--lit" onClick={startTrail}>{t(n ? 'trail.resume' : 'trail.start')}</button></p></Drawer>
  return (
    <Drawer title={t('trail.title')}>
      <p>{t(n === all.length ? 'trail.full' : 'trail.how')}</p><p className="st-pass__n" role="status">{t('trail.count', { n, all: all.length })}</p>
      <ul className="st-trail">{all.map((id) => { const p = pieces.find((q) => q.id === BEASTS[id])!, got = found.includes(id), at = placesOf(p, pieces)[0]; return (
        <li key={id} data-on={got || undefined}><p>{t(clue(id))}</p>
          {got ? <button type="button" className="ui-info__link" onClick={() => visitPiece(p.id, true)}>✓ <span lang={reads(p.title)}>{work(p).title}</span></button> : told.includes(id) ? <small>{at && t('trail.in', { room: room(at.zone).name })}</small> : <button type="button" className="ui-info__link" onClick={() => setTold([...told, id])}>{t('trail.where')}</button>}</li>) })}</ul>
      <p className="st-row">{n > 0 && <button type="button" className={`st-btn${n === all.length ? ' st-btn--lit' : ''}`} onClick={() => void certificate()}>{t('trail.save')}</button>}{n > 0 && <button type="button" className="st-btn" onClick={() => { againTrail(); setTold([]) }}>{t('trail.again')}</button>}<button type="button" className="st-btn" onClick={() => { stopTrail(); setPage({ sheet: null }) }}>{t('trail.stop')}</button></p>
    </Drawer>
  )
}
/** Says that one has been found, whatever is open. */
export function TrailWatch() {
  const { on, last, found } = useTrail(), pieces = useStone((s) => s.pieces), { t } = useT()
  useEffect(() => { if (!on || !last) return; const all = present(pieces), n = all.filter((id) => found.includes(id)).length; toast(n === all.length ? t('trail.all') : t('trail.found', { n, all: all.length }), 5200); told() }, [on, last, found, pieces, t])
  return null
}
/** The finds as a sheet of the same paper as the passport. Drawn here; nothing is sent anywhere. */
async function certificate() {
  const w = tr(), W = 1400, c = document.createElement('canvas'), g = c.getContext('2d')!, { get } = await import('../engine/state'), { getTrail } = await import('./trail'), pieces = get().pieces, all = present(pieces), found = all.filter((id) => getTrail().found.includes(id)), H = 420 + found.length * 92 + 90
  const css = getComputedStyle(document.querySelector('.st')!), cut = css.getPropertyValue('--cut'), read = css.getPropertyValue('--read'), title = w.t('trail.title'); c.width = W; c.height = H; const { from } = brush(g, w.lang)
  await Promise.all([document.fonts.load(`84px ${cut}`, title), document.fonts.load(`34px ${read}`, title)]).catch(() => {})
  g.fillStyle = '#e4d8c4'; g.fillRect(0, 0, W, H); let h = 7; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 22000; i++) { g.fillStyle = rnd() > 0.5 ? 'rgb(255 250 238 / .16)' : 'rgb(80 58 40 / .09)'; const r = 0.5 + rnd() * 1.6; g.fillRect(rnd() * W, rnd() * H, r, r) }
  g.strokeStyle = 'rgb(70 48 32 / .55)'; g.lineWidth = 2; g.strokeRect(46, 46, W - 92, H - 92); g.textAlign = 'center'; g.fillStyle = '#241b14'; g.font = `400 84px ${cut}`; g.fillText(title, W / 2, 180)
  g.fillStyle = '#5b4a3b'; g.font = `400 32px ${read}`; g.fillText(`${SITE.shortName}. ${new Date().toLocaleDateString(bcp47(w.lang), { day: 'numeric', month: 'long', year: 'numeric' })}. ${w.t('trail.count', { n: found.length, all: all.length })}`, W / 2, 246)
  found.forEach((id, i) => { const y = 370 + i * 92; g.textAlign = 'start'; g.fillStyle = '#a02f1c'; const at = from(150, W); g.beginPath(); g.arc(at, y - 12, 20, 0, 7); g.fill(); g.strokeStyle = '#eadfcc'; g.lineWidth = 4; g.beginPath(); g.moveTo(at - 9, y - 12); g.lineTo(at - 2, y - 4); g.lineTo(at + 10, y - 20); g.stroke(); g.fillStyle = '#241b14'; g.font = `400 44px ${cut}`; g.fillText(w.work(pieces.find((p) => p.id === BEASTS[id])!).title, from(200, W), y, W - 300) })
  c.toBlob((b) => { if (b) { save(b, `${SITE.fileStem}-trail.png`); toast(w.t('photo.saved')) } else toast(w.t('photo.unsaved')) }, 'image/png')
}
