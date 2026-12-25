import type { Zone } from './steps.ts'

export type From = 'recording' | 'measured' | 'computed'
export type Key =
  | 'stroke' | 'wind' | 'links' | 'small' | 'hum' | 'wall' | 'bell' | 'cymbals' | 'rise' | 'fall' | 'flame' | 'steps' | 'still' | 'great' | 'land' | 'find'
  | 'bare' | 'loam' | 'hammers' | 'near' | 'furnace' | 'edge' | 'play' | 'two' | 'far'
export interface Part { id: string; from: From; says: Key | null; level: number }
export interface Place { bed: Part[]; now: Part[]; touch: Part[]; fadeIn: number; fadeOut: number; quiet: number }

const P = (id: string, from: From, says: Key | null, level: number): Part => ({ id, from, says, level })
const wind = (l: number) => P('wind', 'computed', 'wind', l), hum = (l: number, says: Key | null = 'hum') => P('hum', 'measured', says, l), small = P('small', 'measured', 'small', -38), far = P('hammers-far', 'computed', 'far', -44)
const bell = P('bell', 'measured', 'bell', -21), links = P('links', 'measured', 'links', -33), gongs = [P('gong-up', 'measured', 'rise', -22), P('gong-down', 'measured', 'fall', -22)]
const at = (bed: Part[], now: Part[] = [], touch: Part[] = [], quiet = 0.5, fadeIn = 1.4, fadeOut = 1.4): Place => ({ bed, now, touch, fadeIn, fadeOut, quiet })
const ring = (l = -46) => at([hum(l, 'steps')], [], [], 0.8), room = () => at([hum(-42, null)], [small], [bell], 0.6)

export const SCORE: Record<Zone, Place> = {
  link: at([wind(-34)], [P('great', 'measured', 'stroke', -27)], [], 0.5, 2.5, 2.5),
  chain: at([wind(-35)], [links, small], [], 0.4, 2.5, 2.5),
  cymbals: at([wind(-44)], [small], [P('cymbals', 'measured', 'cymbals', -24)], 0.6),
  round: at([hum(-32)], [far], gongs, 0.5),
  copper: room(), bronze: at([hum(-42, null)], [small], [bell, P('bell-side', 'measured', 'two', -21)], 0.6), brass: room(), thread: at([hum(-40, null), wind(-50)], [small], [bell], 0.6), iron: room(), bidri: room(), silver: room(), gold: room(),
  gong: at([hum(-34)], [], gongs, 0.4),
  treasury: at([hum(-38, 'wall')], [], [], 0.6), drawers: at([hum(-38, 'wall')], [], [], 0.6),
  table: ring(), house: ring(), counter: ring(), scales: ring(), blade: ring(-52), shield: ring(-52), struck: ring(), blown: ring(), necklace: ring(-50), mirror: ring(-50), heavens: ring(-50), hours: ring(-50),
  lamps: at([P('flames', 'computed', 'flame', -48)], [P('one-small-bell', 'measured', 'flame', -46)], [], 0.85, 3, 3),
  images: at([P('flames', 'computed', 'flame', -48)], [P('one-small-bell', 'measured', 'flame', -46)], [], 0.85, 3, 3),
  steps: at([], [], [], 0.95, 3, 3),
  dancer: at([], [], [P('great', 'measured', 'great', -21)], 0.95, 3, 3),
  fire: at([P('furnace', 'computed', 'furnace', -34)], [P('hammers', 'computed', 'hammers', -26)], [], 0.55),
  ironworks: at([P('furnace', 'computed', 'furnace', -36)], [P('hammers', 'computed', 'hammers', -28)], [], 0.55),
  carillon: at([P('wind-lip', 'computed', 'edge', -33)], [], [P('carillon', 'computed', 'play', -23)], 0.5, 2.5, 2.5),
  bazaar: at([P('wind-lip', 'computed', 'edge', -33)], [], [], 0.5, 2.5, 2.5),
}
export const UNDERFOOT: Part = P('step', 'computed', 'steps', -40)
export const HUSHED: readonly Zone[] = ['lamps', 'images', 'steps', 'dancer']

export interface Fault { zone: string; what: string }
export const LOUDEST = -20, MOST_BEDS = 2
export function faults(score: Partial<Record<Zone, Place>>, zones: readonly Zone[], words: Readonly<Record<string, string>>): Fault[] {
  const out: Fault[] = [], bad = (zone: string, what: string) => out.push({ zone, what })
  for (const z of zones) {
    const p = score[z]; if (!p) { bad(z, 'no line in the plan'); continue }
    const all = [...p.bed, ...p.now, ...p.touch]
    if (p.bed.length > MOST_BEDS) bad(z, 'more than two beds at once')
    if (p.fadeIn < 0.25 || p.fadeOut < 0.25) bad(z, 'a fade shorter than a quarter of a second')
    for (const q of all) { if (q.level > LOUDEST) bad(z, `${q.id} is too loud`); if (q.says && !words[`heard.${q.says}`]) bad(z, `${q.id} has no words`) }
    for (const q of [...p.now, ...p.touch]) if (!q.says) bad(z, `${q.id} means something and is not told in words`)
    if (HUSHED.includes(z)) { if (p.quiet < 0.8) bad(z, 'not quiet enough'); if (all.some((q) => q.from === 'recording')) bad(z, 'a recording among the sacred works'); for (const q of p.touch) if (q.id !== 'great') bad(z, `${q.id} may not be struck here`) }
  }
  return out
}
