'use client'
import { useEffect, useState } from 'react'
import { brush } from '../i18n/paint'
import { SITE } from '../../site'
import { get } from '../engine/state'
import { roomOnly } from '../world/roomOnly'
import { tr, useT } from '../i18n'
import { usePage } from './Hud'
import { SheetFrame } from './Frame'
import { creditLine } from './content'
import { copyLink, current, getPage, hereLink, save, setPage, toast } from './session'

const W = 1080, H = 1350, PIC = 1010
export async function makeCard() {
  const e = current(); if (!e) return
  const w = tr(), s = get(), q0 = s.open && !roomOnly(s.open) ? s.pieces.find((x) => x.id === s.open) : null, p = q0 && w.work(q0), link = hereLink(), cam = e.camera, view = cam.view ? { ...cam.view } : null
  try {
    const css = getComputedStyle(document.querySelector('.st')!), cut = css.getPropertyValue('--cut'), readFace = css.getPropertyValue('--read'), title = p?.title ?? w.room(s.zone).name
    await Promise.all([document.fonts.load(`60px ${cut}`, title), document.fonts.load(`30px ${readFace}`, title)]).catch(() => {})
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H; const b = brush(g, w.lang)
    if (view?.enabled) cam.clearViewOffset()
    e.pictured(); const q = e.canvas, k = Math.max(W / q.width, PIC / q.height), sw = W / k, sh = PIC / k
    g.fillStyle = '#15120f'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(q, (q.width - sw) / 2, (q.height - sh) / 2, sw, sh, 0, 0, W, PIC)
    if (view?.enabled) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height)
    g.fillStyle = 'rgb(255 240 220 / .22)'; g.fillRect(0, PIC, W, 2)
    const wrap = (text: string, font: string, max: number, lines: number) => { g.font = font; const out = ['']; for (const x of text.split(' ')) { const l = out[out.length - 1], n = l ? `${l} ${x}` : x; if (l && g.measureText(n).width > max) out.push(x); else out[out.length - 1] = n } if (out.length > lines) { out.length = lines; let l = out[lines - 1]; while (g.measureText(`${l}…`).width > max && l.includes(' ')) l = l.slice(0, l.lastIndexOf(' ')); out[lines - 1] = `${l}…` } return out }
    let y = PIC + 84; const put = (text: string, font: string, colour: string, step: number, lines = 2) => { for (const l of wrap(text, font, W - 128, lines)) { g.fillStyle = colour; g.fillText(l, b.from(64, W), y); y += step } }
    put(title, `400 60px ${cut}`, '#f3ece0', 64); y -= 8
    const facts = p ? [p.place, p.date].filter(Boolean).join(', ') : w.room(s.zone).line; if (facts) put(facts, `400 32px ${readFace}`, '#c9bca9', 42, 1)
    if (p) {
      const line = creditLine(p), room = H - 84 - y; let size = 26; while (size > 12 && wrap(line, `400 ${size}px ${readFace}`, W - 128, 99).length * size * 1.3 > room) size--
      put(line, `400 ${size}px ${readFace}`, '#c9bca9', size * 1.3, 99)
    }
    g.font = `400 34px ${cut}`; g.fillStyle = '#f2ac5c'; g.fillText(SITE.shortName, b.from(64, W), H - 44); g.font = `400 26px ${readFace}`; g.fillStyle = '#c9bca9'; g.textAlign = 'end'; g.fillText(location.host, b.from(W - 64, W), H - 44)
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92)); if (!blob) throw new Error('no picture')
    setPage({ sheet: null, card: { blob, url: URL.createObjectURL(blob), title, link, name: `${SITE.fileStem}-${p?.id ?? s.zone}-card.jpg` } })
  } catch (x) { console.warn('card', x); toast(w.t('card.failed')) }
}
const close = () => { const { card } = getPage(); if (card) URL.revokeObjectURL(card.url); setPage({ card: null }) }

export function CardSheet() {
  const { card } = usePage(), { t } = useT(), [can, setCan] = useState(false)
  useEffect(() => { if (!card) return; const f = new File([card.blob], card.name, { type: 'image/jpeg' }); setCan(!!navigator.canShare?.({ files: [f] })) }, [card])
  if (!card) return null
  const share = async () => { try { await navigator.share({ title: `${card.title}, ${SITE.shortName}`, url: card.link, files: [new File([card.blob], card.name, { type: 'image/jpeg' })] }) } catch { } }
  return (
    <SheetFrame title={t('card.title')} onClose={close}>
      <img className="st-card" src={card.url} alt={t('card.alt', { title: card.title })} width={W} height={H} />
      <p className="st-row">{can && <button type="button" className="st-btn st-btn--lit" onClick={() => void share()}>{t('card.share')}</button>}<button type="button" className={`st-btn${can ? '' : ' st-btn--lit'}`} onClick={() => save(card.blob, card.name)}>{t('sheet.download')}</button><button type="button" className="st-btn" onClick={() => void copyLink(card.link)}>{t('card.link')}</button></p>
    </SheetFrame>
  )
}
