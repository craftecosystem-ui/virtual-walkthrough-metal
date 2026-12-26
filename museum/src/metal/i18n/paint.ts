/** Text painted on a canvas: signs, cards, sheets. The page's own rules for language and direction do not reach a canvas that is not in the page. */
import { languageOf, type Lang } from './languages'

export interface Brush { rtl: boolean; /** where a line begins that stands `x` from the starting edge of a sheet `w` wide */ from: (x: number, w: number) => number }
/** Call it after the canvas has its size, which resets everything. Text aligned `start` and `end` then runs the right way. */
export function brush(g: CanvasRenderingContext2D, lang: Lang): Brush {
  const l = languageOf(lang), rtl = l.dir === 'rtl'
  g.direction = l.dir; if ('lang' in g) (g as { lang: string }).lang = l.tag
  return { rtl, from: (x, w) => (rtl ? w - x : x) }
}

