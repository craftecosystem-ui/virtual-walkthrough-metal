'use client'
import { useState, useSyncExternalStore } from 'react'
import { brush } from '../i18n/paint'
import { SITE } from '../../site'
import { clearMarks, foundMarks, noMarks, onMarks } from '../games/marks'
import { figured, tr, useT, type Key } from '../i18n'
import { MARKS } from '../world/marks'
import { Drawer } from './Drawer'
import { clearPassport, earned, sealsShown, stamps } from './passport'
import { MarkSign, Seal } from './Seal'
import { edge, MOTIF } from './seals'
import { save, toast } from './session'
import { useStamps } from './Todo'

export function PassportSheet() {
  const w = useT(), { t } = w, have = useStamps(), seals = sealsShown(), n = earned(have), all = seals.length, marks = useSyncExternalStore(onMarks, foundMarks, noMarks), [sure, setSure] = useState(false)
  const day = (ms: number) => new Date(ms).toLocaleDateString(figured(w.lang), { day: 'numeric', month: 'short' })
  const list = (rooms: boolean) => (
    <ul className="st-seals">{seals.filter((s) => !!s.room === rooms).map((s) => { const at = have[s.id]; return (
      <li key={s.id} data-on={at ? '' : undefined}><Seal id={s.id} on={!!at} /><b>{s.room ? w.room(s.room.id).name : w.station(s.id).name}</b><small>{at ? day(at) : t('pass.empty')}</small></li>) })}</ul>
  )
  return (
    <Drawer title={t('pass.title')}>
      <p>{n === all ? t('pass.full') : t('pass.lead')}</p>
      <p className="st-pass__n">{t('pass.count', { n, all })}</p>
      {seals.some((s) => s.room) && <section className="st-pass" aria-labelledby="st-p-r"><h3 className="ui-kicker" id="st-p-r">{t('pass.rooms')}</h3>{list(true)}</section>}
      {seals.some((s) => s.station) && <section className="st-pass" aria-labelledby="st-p-d"><h3 className="ui-kicker" id="st-p-d">{t('pass.done')}</h3>{list(false)}</section>}
      <section className="st-pass" aria-labelledby="st-p-m"><h3 className="ui-kicker" id="st-p-m">{t('mark.title')}</h3>
        <p>{marks.length === MARKS.length ? t('mark.all') : t('mark.lead')}</p><p className="st-pass__n">{t('mark.count', { n: marks.length, all: MARKS.length })}</p>
        <ul className="st-marks">{MARKS.map((m) => { const on = marks.includes(m.id); return (
          <li key={m.id} data-on={on || undefined}><MarkSign lines={m.lines} /><span>{t(`mark.${m.id}` as Key)}{on && <em> ✓</em>}</span></li>) })}</ul></section>
      {(n > 0 || marks.length > 0) && <div className="st-row st-pass__end">
        {n > 0 && <button type="button" className={`st-btn${n === all ? ' st-btn--lit' : ''}`} onClick={() => void savePassport()}>{t('pass.save')}</button>}
        {sure ? <span className="st-row" role="group" aria-label={t('pass.sure')}><span>{t('pass.sure')}</span><button type="button" className="st-btn" autoFocus onClick={() => setSure(false)}>{t('pass.no')}</button><button type="button" className="st-btn" onClick={() => { clearPassport(); clearMarks(); setSure(false) }}>{t('pass.yes')}</button></span>
          : <button type="button" className="st-btn" onClick={() => setSure(true)}>{t('pass.clear')}</button>}
      </div>}
    </Drawer>
  )
}

export async function drawPassport(): Promise<HTMLCanvasElement> {
  const w = tr(), W = 1600, H = 350 + 330 * Math.max(3, Math.ceil(sealsShown().length / 7)), c = document.createElement('canvas'), g = c.getContext('2d')!, have = stamps(), seals = sealsShown(), css = getComputedStyle(document.querySelector('.st')!), cut = css.getPropertyValue('--cut'), readFace = css.getPropertyValue('--read'); c.width = W; c.height = H
  await Promise.all([document.fonts.load(`64px ${cut}`, w.room('round').name), document.fonts.load(`26px ${readFace}`, w.room('round').name)]).catch(() => {})
  brush(g, w.lang); g.fillStyle = '#e4d8c4'; g.fillRect(0, 0, W, H)
  let h = 11; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() > 0.5 ? 'rgb(255 250 238 / .16)' : 'rgb(80 58 40 / .09)'; const r = 0.5 + rnd() * 1.6; g.fillRect(rnd() * W, rnd() * H, r, r) }
  g.strokeStyle = 'rgb(70 48 32 / .55)'; g.lineWidth = 2; g.strokeRect(46, 46, W - 92, H - 92); g.strokeStyle = 'rgb(255 252 244 / .8)'; g.strokeRect(48.5, 48.5, W - 92, H - 92)
  g.fillStyle = '#241b14'; g.textAlign = 'center'; g.font = `400 84px ${cut}`; g.fillText(SITE.shortName, W / 2, 176)
  g.font = `400 32px ${readFace}`; g.fillStyle = '#5b4a3b'
  const last = Math.max(0, ...Object.values(have)); g.fillText(`${w.t('pass.picture', { date: new Date(last).toLocaleDateString(figured(w.lang), { day: 'numeric', month: 'long', year: 'numeric' }) })}. ${w.t('pass.count', { n: earned(have), all: seals.length })}.`, W / 2, 232)
  const cols = 7, step = 204, x0 = W / 2 - ((cols - 1) * step) / 2, size = 138
  seals.forEach((s, i) => {
    const on = s.id in have, x = x0 + (i % cols) * step, y = 370 + Math.floor(i / cols) * 330, m = MOTIF[s.id], tilt = on ? (rnd() - 0.5) * 0.12 : 0
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(size / 64, size / 64); g.translate(-32, -32)
    const body = new Path2D(edge(s.id, !!s.station))
    if (on) { g.fillStyle = '#a02f1c'; g.fill(body); g.fillStyle = g.strokeStyle = '#eadfcc'; g.lineWidth = 2.1; g.lineCap = g.lineJoin = 'round'; if (m) { g.fill(new Path2D(m.f), 'evenodd'); g.stroke(new Path2D(m.s)) } } else { g.strokeStyle = 'rgb(70 48 32 / .3)'; g.lineWidth = 0.8; g.stroke(body) }
    g.restore()
    g.fillStyle = on ? '#241b14' : 'rgb(91 74 59 / .75)'; g.font = `400 25px ${readFace}`
    const name = s.room ? w.room(s.room.id).name : w.station(s.id).name, words = name.split(' '), lines = ['']
    for (const q of words) { const k = lines[lines.length - 1], next = k ? `${k} ${q}` : q; if (k && g.measureText(next).width > step - 24) lines.push(q); else lines[lines.length - 1] = next }
    lines.forEach((l, k) => g.fillText(l, x, y + size / 2 + 40 + k * 30))
  })
  return c
}
async function savePassport() {
  try { const c = await drawPassport(); c.toBlob((b) => { if (b) { save(b, `${SITE.fileStem}-passport.png`); toast(tr().t('photo.saved')) } else toast(tr().t('photo.unsaved')) }, 'image/png') } catch { toast(tr().t('photo.unsaved')) }
}
