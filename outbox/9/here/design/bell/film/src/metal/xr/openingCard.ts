import type { Tongue } from '../i18n/core'
import { CARD } from './card'

export async function drawLine(english: string, w: Tongue): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, css = getComputedStyle(document.querySelector('.st')!), cut = css.getPropertyValue('--cut'), read = css.getPropertyValue('--read'), M = 72, text = w.say(english), foot = w.t('vr.film.leave'); c.width = CARD.w; c.height = CARD.h
  await Promise.all([document.fonts.load(`62px ${cut}`, text), document.fonts.load(`36px ${read}`, foot)]).catch(() => {})
  g.fillStyle = '#3a322a'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#8a7862'; g.lineWidth = 3; g.strokeRect(16, 16, c.width - 32, c.height - 32)
  g.font = `400 62px ${cut}`; g.fillStyle = '#f3ece0'; let line = '', y = 260
  for (const x of text.split(' ')) { const n = line ? `${line} ${x}` : x; if (g.measureText(n).width > c.width - 2 * M) { g.fillText(line, M, y); y += 82; line = x } else line = n }
  g.fillText(line, M, y); g.font = `400 36px ${read}`; g.fillStyle = '#f2ac5c'; g.fillText(foot, M, c.height - 90)
  return c
}
