import type { ZoneId } from '../world/base'

const row = (n: number, f: (i: number) => string) => [...Array(n)].map((_, i) => f(i)).join('')
const r2 = (v: number) => Math.round(v * 100) / 100
const dot = (x: number, y: number, r: number) => `M${r2(x - r)} ${r2(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const round = (n: number, R: number, f: (x: number, y: number, a: number) => string, turn = 0, x = 32, y = 32) => row(n, (i) => { const a = ((i + turn) * 2 * Math.PI) / n; return f(r2(x + Math.sin(a) * R), r2(y - Math.cos(a) * R), a) })
const petals = (n: number, r0: number, r1: number, w: number, turn = 0, x = 32, y = 32) => row(n, (i) => {
  const a = ((i + turn) * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), at = (r: number, q: number) => `${r2(x + s * r + c * q)} ${r2(y - c * r + s * q)}`, m = (r0 + r1) / 2
  return `M${at(r0, 0)}Q${at(m, w)} ${at(r1, 0)}Q${at(m, -w)} ${at(r0, 0)}Z`
})
const star = (n: number, R: number, r: number, x = 32, y = 32) => `M${[...Array(n * 2)].map((_, i) => { const a = (i * Math.PI) / n, q = i % 2 ? r : R; return `${r2(x + Math.sin(a) * q)} ${r2(y - Math.cos(a) * q)}` }).join('L')}Z`
/** The eight bells share one outline; what is worked into it is the craft of each. */
const BELL = 'M32 11C34 14 35 16 36 17C42 19 43 25 44 32C45 39 48 43 52 47H12C16 43 19 39 20 32C21 25 22 19 28 17C29 16 30 14 32 11Z', TONGUE = dot(32, 51.5, 2.6)

export interface Motif { f: string; s: string }
const ROOMS: Record<ZoneId, Motif> = {
  link: { f: 'M32 9a11 14 0 0 1 11 14v18a11 14 0 0 1-22 0V23A11 14 0 0 1 32 9ZM32 15a5.5 8 0 0 0-5.5 8v18a5.5 8 0 0 0 11 0V23A5.5 8 0 0 0 32 15Z', s: 'M12 50q4-4 8 0M44 50q4-4 8 0M47 40q3-3 6 0M11 40q3-3 6 0' },
  chain: { f: '', s: `${row(3, (i) => `M${12 + i * 14} 32a6 5 0 0 1 6-5h2a6 5 0 0 1 0 10h-2a6 5 0 0 1-6-5Z`)}M23 32h6M37 32h6M10 44Q32 50 54 44M10 20Q32 26 54 20${row(5, (i) => `M${14 + i * 9} ${r2(21.3 + 2.4 * Math.sin((i + 0.4) * 0.72))}v-5`)}` },
  cymbals: { f: `${dot(20, 32, 4)}${dot(44, 32, 4)}`, s: 'M20 14a10 18 0 1 1-.01 0ZM44 14a10 18 0 1 1-.01 0ZM20 22a5.5 10 0 1 1-.01 0ZM44 22a5.5 10 0 1 1-.01 0Z' },
  round: { f: `${dot(32, 32, 5)}${round(8, 18.5, (x, y) => dot(x, y, 3.6))}`, s: 'M32 21.5a10.5 10.5 0 1 1-.01 0Z' },
  copper: { f: TONGUE, s: `${BELL}${[[27, 25], [35, 24], [25, 32], [32, 31], [39, 32], [22, 39.5], [29, 39], [36, 38.5], [43, 40]].map(([x, y]) => `M${x - 2} ${y}a2 2 0 0 1 4 0`).join('')}` },
  bronze: { f: `${BELL}M22.5 32.5h19l.4 2.6H22.1ZM19 41h26l1.4 2.6H17.6Z${TONGUE}`, s: '' },
  brass: { f: `${petals(7, 1.5, 7.5, 4, 0, 32, 32)}${TONGUE}`, s: `${BELL}M18 42q3.5-5 7 0q3.5-5 7 0q3.5-5 7 0q3.5-5 7 0` },
  thread: { f: TONGUE, s: `${BELL}M22 27L42 43M21 34L33 47M26 20L44 34M42 27L22 43M43 34L31 47M38 20L20 34` },
  iron: { f: `${[[27.5, 22], [36.5, 22], [24.5, 29], [39.5, 29], [23.5, 36], [40.5, 36], [18.5, 44], [27.5, 44], [36.5, 44], [45.5, 44]].map(([x, y]) => dot(x, y, 1.5)).join('')}${TONGUE}`, s: `${BELL}M32 17V40M20 32.5H44M16.5 40H47.5` },
  bidri: { f: `${BELL}${star(6, 4.5, 2, 32, 24)}M30.9 30h2.2v13h-2.2ZM31 41C25 42 22 39 22.5 34.5C27 34 30.5 37 31 41ZM33 41C39 42 42 39 41.5 34.5C37 34 33.5 37 33 41Z${TONGUE}`, s: '' },
  silver: { f: `${petals(3, 0, 10, 4.5, 0, 32, 35)}M25 36Q32 41 39 36L36 39H28Z${TONGUE}`, s: `${BELL}M17 43.5H47M26 22Q32 25 38 22` },
  gold: { f: `${row(7, (i) => dot(17 + i * 5, 43.2, 1.6))}${row(4, (i) => dot(24.5 + i * 5, 32, 1.6))}${row(3, (i) => dot(27.5 + i * 4.5, 22.5, 1.4))}${row(5, (i) => `M${16 + i * 8} 49q2 3 0 4.5q-2-1.5 0-4.5Z`)}`, s: `${BELL}M20.5 37.5H43.5M21.5 27.5H42.5` },
  gong: { f: dot(32, 34, 5.5), s: 'M32 18a16 16 0 1 1-.01 0ZM32 23a11 11 0 1 1-.01 0ZM21 22L16 10M43 22L48 10M12 10H52' },
  treasury: { f: row(3, (i) => `M${15 + i * 13} ${43 - i * 11}q2.5 3.5 0 6q-2.5-2.5 0-6Z`), s: 'M12 53V48Q26 47 31 35T52 23M12 40Q22 38 26 28T52 11M52 23V11' },
  drawers: { f: row(3, (i) => `M${49 - i * 13} ${43 - i * 11}q2.5 3.5 0 6q-2.5-2.5 0-6Z`), s: 'M52 53V48Q38 47 33 35T12 23M52 40Q42 38 38 28T12 11M12 23V11' },
  lamps: { f: 'M32 10Q38 18 36 22A4.200 4.200 0 0 1 28 22Q26 18 32 10ZM17 28H47Q45 37 34.5 38V47H42V51H22V47H29.5V38Q19 37 17 28Z', s: 'M14 20q2 3 0 5M50 20q2 3 0 5' },
  images: { f: `${dot(32, 25, 4)}M25 36Q26 30.5 32 30.5T39 36L40 41Q47 42 47 46H17Q17 42 24 41Z`, s: 'M13 52V28A19 17 0 0 1 51 28V52M10 52H54M19 48.5H45' },
  steps: { f: 'M32 9Q36 14.5 34.5 17.5A3 3 0 0 1 29.5 17.5Q28 14.5 32 9Z', s: 'M10 52H18V45H24V38H29V31H35V24M54 52H46V45H40V38H35V31' },
  dancer: { f: `${dot(33, 20, 3)}M31 24h4.5l1 8 6.5 3-1.200 2.600L33.5 35l-1.700 5 5 6-2 1.800-6.5-7.300L31 32ZM31 25L22 22l-3-5-1.5 1 3 6 9 4ZM35.5 25l8-3 2.5-5 2 .8-2.5 6.200-9 4.5ZM24 49h15v2.5H24Z`, s: `M32 11a20.5 20.5 0 1 1-.01 0Z${round(12, 20.5, (x, y, a) => `M${x} ${y}l${r2(Math.sin(a) * 3)} ${r2(-Math.cos(a) * 3)}`)}` },
  table: { f: 'M13 30H51Q50 46 38 48V51H26V48Q14 46 13 30Z', s: 'M11 26.5H53M25 21q-2-3 0-5t0-5M32 21q-2-3 0-5t0-5M39 21q-2-3 0-5t0-5' },
  house: { f: 'M28 11H36V14.5H34.5V18C43 20 47 27 47 34C47 43 41 49 38 50V52H26V50C23 49 17 43 17 34C17 27 21 20 29.5 18V14.5H28ZM21 32H43V34.5H21Z', s: '' },
  counter: { f: `${dot(25, 26, 10)}M20.5 21.5h9v9h-9Z${dot(41, 41, 9)}${star(8, 5, 2.4, 41, 41)}`, s: 'M12 45h12M12 50h16M42 17h10M42 22h10' },
  scales: { f: `M30 48h4l5 4H25ZM11 34h15a7.5 6.5 0 0 1-15 0ZM38 34h15a7.5 6.5 0 0 1-15 0Z${dot(32, 13, 3)}`, s: 'M32 16V48M18.5 20H45.5M18.5 20L12 34M18.5 20L25 34M45.5 20L39 34M45.5 20L52 34' },
  blade: { f: 'M32 8Q37 17 36 38H28Q27 17 32 8ZM30 43H34V50H30Z', s: 'M22 40.5H42M27 53H37M32 14V34' },
  shield: { f: `${dot(32, 32, 4.5)}${round(4, 11, (x, y) => dot(x, y, 2.6), 0.5)}`, s: 'M32 12a20 20 0 1 1-.01 0ZM32 16.5a15.5 15.5 0 1 1-.01 0Z' },
  struck: { f: `${dot(27, 31, 4)}M44.5 13l5 3.5-3 4.5-5-3.5Z`, s: 'M27 16a15 15 0 1 1-.01 0ZM27 22a9 9 0 1 1-.01 0ZM43 20L34 34M46 34q3 3 2 8M50 31q5 6 2 14' },
  blown: { f: 'M12 40L15 37Q27 40 35 30Q41 22 41 12Q52 17 53 28Q44 27 39 34Q30 46 15 43Z', s: 'M45 36q3 3 7 2M42 41q3 5 8 6' },
  necklace: { f: `${row(9, (i) => { const a = Math.PI * (0.04 + i * 0.115); return dot(r2(32 - 18 * Math.cos(a)), r2(20 + 18 * Math.sin(a)), 2.4) })}M32 42L37 48L32 54L27 48Z`, s: 'M14 21Q14 12 21 10M50 21Q50 12 43 10' },
  mirror: { f: 'M29.5 42H34.5L36 53H28ZM32 14a11 12 0 1 0 .01 0Z', s: 'M32 9.5a15.5 16.5 0 1 1-.01 0ZM26 24L31 19M27 31L37 20' },
  heavens: { f: `${star(5, 4, 1.7, 24, 26)}${star(5, 3, 1.3, 41, 22)}${star(5, 3, 1.3, 39, 38)}M26 49H38V52H26Z`, s: 'M32 12a17.5 17.5 0 1 1-.01 0ZM15 34Q32 44 49 25M32 47V49' },
  hours: { f: `M31 34L46 18L34.5 36Z${dot(32, 35, 3)}`, s: `M12 45A20 20 0 1 1 52 45Z${row(7, (i) => { const a = Math.PI * (i / 6), x = Math.cos(a), y = Math.sin(a); return `M${r2(32 - 16.5 * x)} ${r2(41 - 16.5 * y)}L${r2(32 - 13 * x)} ${r2(41 - 13 * y)}` })}M16 51H48` },
  fire: { f: 'M33 10Q46 22 44 34A12 12 0 0 1 20 34Q20 27 25 22Q26 27 29 28Q34 20 33 10ZM32 31Q27 36 28 40A4.300 4.300 0 0 0 36 40Q37 36 32 31Z', s: 'M14 47L18 53H46L50 47' },
  ironworks: { f: 'M11 25H21V22H51V28Q42 30 39 36V42H45V49H21V42H27V36Q24 31 16 30.5Q12 29 11 25Z', s: 'M34 18L47 10M30 14l6 7M15 53H49' },
  carillon: { f: `${[[19, 24, 7], [32, 24, 9.5], [45, 24, 6]].map(([x, y, h]) => `M${x} ${y}q${r2(h * 0.45)} 1 ${r2(h * 0.5)} ${r2(h * 0.9)}q.3 ${r2(h * 0.4)} ${r2(h * 0.3)} ${r2(h * 0.7)}h${r2(-h * 1.6)}q${r2(h * 0.2)} ${r2(-h * 0.3)} ${r2(h * 0.3)} ${r2(-h * 0.7)}q.05 ${r2(-h * 0.8)} ${r2(h * 0.5)} ${r2(-h * 0.9)}Z${dot(x, r2(y + h * 1.95), r2(h * 0.22))}`).join('')}`, s: 'M10 15H54M14 15V52M50 15V52M19 15V24M32 15V24M45 15V24M10 52H54' },
  bazaar: { f: `M12 14h40v7H12Z${row(5, (i) => `M${12 + i * 8} 21h8a4 5 0 0 1-8 0Z`)}M24 40H40Q39 47 34 48V50H30V48Q25 47 24 40Z`, s: 'M15 28V52M49 28V52M12 52H52M19 34.5H45' },
  // a hull turned upside down, with a wheel under it
  hold: { f: `M9 37Q11 14 32 12Q53 14 55 37H50Q48 19 32 17Q16 19 14 37Z${dot(32, 39, 3.2)}${round(8, 9.5, (x, y) => dot(x, y, 1.7), 0, 32, 39)}`, s: 'M32 31.500a7.500 7.500 0 1 1-.01 0ZM10 53H54M22 20V29M42 20V29' },
}

export const MOTIF: Record<string, Motif | undefined> = {
  ...ROOMS,
  // the bazaar: a pair of scales, as in the stone museum
  market: { f: 'M30 48h4l5 4H25ZM11 34h15a7.5 6.5 0 0 1-15 0ZM38 34h15a7.5 6.5 0 0 1-15 0ZM32 10a3 3 0 1 1-.01 0Z', s: 'M32 16V48M18.5 20H45.5M18.5 20L12 34M18.5 20L25 34M45.5 20L39 34M45.5 20L52 34' },
  // the games: a hook under a falling hammer; a ladle over a mould; a bowl on its stake; a leaf between two punches; wax threads round a core; silver let into a dark bowl; a wire out of a plate; a coin between two dies
  'game-strike': { f: 'M35 12L50 17L47.5 24.5L32.5 19.5ZM18 44H26V50H18Z', s: 'M39 21.5L29 47M22 44V33a8.5 8.5 0 0 1 17 0q0 3-2 5M12 50H52M17 26l-4-3M22 20l-2-5M12 33H8' },
  'game-pour': { f: `M14 13H31Q31 25 22.5 26Q14 25 14 13ZM17 36H47V52H17ZM29 36Q29 41 32 42Q35 41 35 36Z`, s: 'M14 15L5 11M31 15Q34 22 32.5 33M12 52.5H52' },
  'game-raise': { f: 'M39 9L52 15L49.5 21L36.5 15ZM28 41H36L39 53H25Z', s: 'M13 27Q15 41 32 41T51 27M17 27Q19 37 32 37T47 27M42 19L30 33M20 53H44' },
  'game-chase': { f: petals(6, 3, 11, 4.5, 0, 32, 36) + dot(32, 36, 2), s: 'M32 18a18 18 0 1 1-.01 0ZM47 8L38 25M51 10L42 26M45 6.5L53 11' },
  'game-thread': { f: 'M27 9H37V15H27ZM22 50H42L45 54H19Z', s: `M32 15C46 18 50 28 46 38Q43 47 38 50M32 15C18 18 14 28 18 38Q21 47 26 50${row(5, (i) => `M${r2(20 - 4 * Math.sin((i + 1) * 0.52))} ${22 + i * 5.5}Q32 ${27 + i * 5.5} ${r2(44 + 4 * Math.sin((i + 1) * 0.52))} ${22 + i * 5.5}`)}` },
  'game-inlay': { f: `${star(8, 8, 4, 32, 34)}${dot(20, 34, 2)}${dot(44, 34, 2)}`, s: 'M24 12H40M27 12Q27 19 21 21Q12 25 12 35Q12 48 25 51H39Q52 48 52 35Q52 25 43 21Q37 19 37 12M15 26H49M15 43H49' },
  'game-wire': { f: `M24 12H32V52H24Z${dot(9, 32, 4.5)}`, s: 'M9 29.5H24M9 34.5H24M32 32H40Q56 32 56 42T45 52T36 44T45 37T51 43T45 47M20 52H36' },
  'game-coin': { f: 'M25 8H39V21H36L35 25H29L28 21H25ZM22 45H28L29 39H35L36 45H42V53H22Z', s: 'M15 32a17 4.5 0 1 0 34 0a17 4.5 0 1 0-34 0ZM15 32V35.5Q17 39.5 27 40M49 32V35.5Q47 39.5 37 40' },
}

export function edge(id: string, round: boolean): string {
  let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973
  const rnd = () => ((h = (h * 137 + 29) % 9973) / 9973 - 0.5) * 1.1, n = 44, p: string[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = (round ? 30 : 29 / Math.pow(Math.abs(c) ** 9 + Math.abs(s) ** 9, 1 / 9)) + rnd()
    p.push(`${r2(32 + c * R)} ${r2(32 + s * R)}`)
  }
  return `M${p.join('L')}Z`
}
