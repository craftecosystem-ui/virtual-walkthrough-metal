import { SITE } from '../../site'
import type { Piece } from '../world/collection'
import type { Tongue } from '../i18n/core'
import { brush } from '../i18n/paint'
import { creditLine, scaleNote } from '../ui/content'

export const CARD = { w: 1024, h: 1152, metres: 0.86 }
export async function drawCard(work: Piece, w: Tongue): Promise<HTMLCanvasElement> {
  const p = w.work(work)
  const c = document.createElement('canvas'), g = c.getContext('2d')!, css = getComputedStyle(document.querySelector('.st')!), cut = css.getPropertyValue('--cut'), read = css.getPropertyValue('--read'), M = 72; c.width = CARD.w; c.height = CARD.h; const b = brush(g, w.lang), from = b.from(M, c.width)
  await Promise.all([document.fonts.load(`60px ${cut}`, p.title + w.t('vr.close')), document.fonts.load(`38px ${read}`, w.t('vr.close'))]).catch(() => {})
  g.fillStyle = '#3a322a'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#8a7862'; g.lineWidth = 3; g.strokeRect(16, 16, c.width - 32, c.height - 32)
  const credit = creditLine(p) || SITE.shortName, size = 24, owed = ['']; g.font = `400 ${size}px ${read}`
  for (const x of credit.split(' ')) { const l = owed[owed.length - 1], n = l ? `${l} ${x}` : x; if (l && g.measureText(n).width > c.width - 2 * M) owed.push(x); else owed[owed.length - 1] = n }
  let y = 130; const top = c.height - 118 - (owed.length - 1) * 30, foot = top - 60
  const put = (text: string, font: string, colour: string, step: number) => {
    g.font = font; g.fillStyle = colour; let line = ''
    for (const x of `${text} \n`.split(' ')) { const n = line ? `${line} ${x}` : x; if (x === '\n' || g.measureText(n).width > c.width - 2 * M) { if (y > foot) return; g.fillText(y + step > foot && x !== '\n' ? `${line}…` : line, from, y); y += step; line = x } else line = n }
  }
  put(p.title, `400 64px ${cut}`, '#f3ece0', 72); y += 4
  const facts = [p.place, p.date, p.material].filter(Boolean).join(', '); if (facts) put(facts, `400 38px ${read}`, '#f2ac5c', 48)
  y += 18; if (p.text) put(p.text, `400 41px ${read}`, '#f3ece0', 54); else if (!p.confirmed) put(w.t('work.unconfirmed'), `400 41px ${read}`, '#f3ece0', 54)
  y += 12; put(scaleNote(p, w), `400 34px ${read}`, '#c9bca9', 44)
  g.fillStyle = '#c9bca9'; g.font = `400 ${size}px ${read}`; owed.forEach((l, i) => g.fillText(l, from, top + i * 30)); g.fillStyle = '#f2ac5c'; g.font = `500 34px ${read}`; g.fillText(w.t('vr.close'), from, c.height - 60)
  return c
}
