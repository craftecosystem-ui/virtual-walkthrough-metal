const row = (n: number, f: (i: number) => string) => [...Array(n)].map((_, i) => f(i)).join('')
const r2 = (v: number) => Math.round(v * 100) / 100
const petals = (n: number, r0: number, r1: number, w: number, turn = 0, x = 32, y = 32) => row(n, (i) => {
  const a = ((i + turn) * 2 * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), at = (r: number, q: number) => `${r2(x + s * r + c * q)} ${r2(y - c * r + s * q)}`, m = (r0 + r1) / 2
  return `M${at(r0, 0)}Q${at(m, w)} ${at(r1, 0)}Q${at(m, -w)} ${at(r0, 0)}Z`
})
const star = (n: number, R: number, r: number) => `M${[...Array(n * 2)].map((_, i) => { const a = (i * Math.PI) / n, q = i % 2 ? r : R; return `${r2(32 + Math.sin(a) * q)} ${r2(32 - Math.cos(a) * q)}` }).join('L')}Z`
const box = (h: number) => `M${32 - h} ${32 - h}h${2 * h}v${2 * h}h${-2 * h}Z`

export interface Motif { f: string; s: string }
export const MOTIF: Record<string, Motif> = {
  cleft: { f: 'M27 51C19 43 37 39 30 30C25 24 34 20 31 12H35C41 20 32 25 38 31C47 40 32 44 42 51Z', s: 'M14 20l5 4-4 7 6 5-5 6M50 15l-4 6 5 5-3 7 4 6' },
  court: { f: 'M30 12h4v4h3v6h3v7h3v8h3v10H18V37h3v-8h3v-7h3v-6h3ZM28.5 47v-6.5a3.5 3.5 0 0 1 7 0V47Z', s: 'M12 51H52M24 29.5H40M21 37.5H43' },
  sanctum: { f: 'M32 11C40 21 43 27 43 33.5A11 11 0 0 1 21 33.5C21 27 27 23 32 11ZM32 26C28.5 30.5 27.5 32.5 27.5 35A4.5 4.5 0 0 0 36.5 35C36.5 32.5 35 30 32 26Z', s: 'M15 47Q32 57 49 47M15 47H49' },
  ring: { f: `${star(8, 9, 6.5)}${row(12, (i) => { const a = (i * Math.PI) / 6, x = 32 + 15.5 * Math.sin(a), y = 32 - 15.5 * Math.cos(a); return `M${r2(x - 1.8)} ${r2(y - 1.8)}h3.6v3.6h-3.6Z` })}`, s: 'M32 12a20 20 0 1 1-.01 0Z' },
  upper: { f: 'M8 29H56V33H8ZM22 33h4v18h-4ZM38 33h4v18h-4Z', s: 'M12 29V22M20 29V22M28 29V22M36 29V22M44 29V22M52 29V22M10 22H54M10 51H54M24 14A9 9 0 0 1 40 14' },
  hall: { f: `M12 13h40v4H12Z${row(4, (i) => `M${13 + i * 10.3} 20h7v2.5h-1.5v21H${20 + i * 10.3}v3h-7v-3h1.5v-21h-1.5Z`)}`, s: 'M12 51H52' },
  nave: { f: 'M25 50a7 7 0 0 1 14 0ZM31 38h2v5h-2Z', s: 'M14 50V32A18 18 0 0 1 50 32V50M20 50V33A12 12 0 0 1 44 33V50M32 14v7M19.5 19.5l4.5 5.5M44.5 19.5L40 25' },
  marble: { f: 'M31 10h2v5h-2ZM17 35C17 22 26 16 32 15C38 16 47 22 47 35Z', s: `M14 38.5H50M14 51H52${row(5, (i) => `M${18 + i * 7} 42v6`)}` },
  workshop: { f: 'M15.5 20.5l9-9 9 9-9 9ZM45.5 12.5l5.5 5.5-6 6-5.5-5.5ZM17 44l10-10 3.5 3.5-10 10L13 51Z', s: 'M30 26L49 45M39 24L30 33' },
  bazaar: { f: `M12 14h40v7H12Z${row(5, (i) => `M${12 + i * 8} 21h8a4 5 0 0 1-8 0Z`)}`, s: 'M15 28V51M49 28V51M12 51H52M23 51V41A9 9 0 0 1 41 41V51' },
  stepwell: { f: box(4), s: `${box(19)}${box(14)}${box(9)}M29 51V41M35 51V41` },
  frieze: { f: 'M20 46V31a4 4 0 0 1 8 0V46ZM24 19a3.6 3.6 0 1 1-.01 0ZM36 46V31a4 4 0 0 1 8 0V46ZM40 19a3.6 3.6 0 1 1-.01 0Z', s: 'M12 12H52V52H12ZM15.5 15.5H48.5V48.5H15.5ZM28 33Q32 29 36 33' },
  colossus: { f: 'M32 11a4.2 4.2 0 1 1-.01 0ZM26 21H38L41 34L38 35L38 52H26L26 35L23 34ZM19 49h2.4v3H19Z', s: 'M12 52V26A20 17 0 0 1 52 26V52M10 52H54' },
  star: { f: star(8, 9, 4), s: 'M32 12a20 20 0 1 1-.01 0ZM32 17.5a14.5 14.5 0 1 1-.01 0ZM32 12V17.5M32 46.5V52M12 32H17.5M46.5 32H52M17.9 17.9l3.8 3.8M42.3 42.3l3.8 3.8M46.1 17.9l-3.8 3.8M21.7 42.3l-3.8 3.8' },
  dawn: { f: 'M40 14A20 20 0 1 0 40 50A15 15 0 1 1 40 14Z', s: 'M44 22l4-3M47 28l5-1M47 36l5 1M44 42l4 3' },
  moon: { f: 'M24 14A20 20 0 1 1 24 50A15 15 0 1 0 24 14Z', s: 'M16 25l1.6 3.4 3.4 1.6-3.4 1.6L16 35l-1.6-3.4L11 30l3.4-1.6Z' },
  quarry: { f: 'M12 38h14v13H12ZM28 28h11v23H28ZM41 43h11v8H41Z', s: 'M10 51H54M12 12h10v9h11v-5h10v9h9M15 42h8M31 32h5' },
  lotus: { f: `${petals(8, 3, 13, 5)}`, s: 'M32 10L38 17.5L47.5 16.5L46.5 26L54 32L46.5 38L47.5 47.5L38 46.5L32 54L26 46.5L16.5 47.5L17.5 38L10 32L17.5 26L16.5 16.5L26 17.5Z' },
  cells: { f: row(9, (i) => `M${14.5 + (i % 3) * 14} ${24 + Math.floor(i / 3) * 13}v-5a3.5 3.5 0 0 1 7 0v5Z`), s: 'M11 11H53V53H11Z' },
  ante: { f: `${star(8, 22, 20.3)}M32 27.5a4.5 4.5 0 1 0 .01 0Z`, s: '' },
  rim: { f: 'M22 30a10 10 0 0 1 20 0Z', s: 'M12 34h9l5 5h9l4-5h13M12 42h13l4 5h23M32 11v4M17 16l3 3M47 16l-3 3' },
  'making-quarry': { f: row(3, (i) => `M${18.5 + i * 10} 12h7l-3.5 11Z`), s: 'M13 26H51V51H13ZM32 26l-3 7 5 6-4 5 2 7' },
  'making-figure': { f: 'M32 17a5 5 0 1 1-.01 0ZM24 30Q32 26 40 30L41 41Q47 43 48 48H16Q17 43 23 41Z', s: 'M13 35V12H51V35M13 51H51' },
  'making-jali': { f: '', s: `${box(16)}M32 16L48 32L32 48L16 32ZM24 16L48 40M40 16L16 40M16 24L40 48M48 24L24 48` },
  'making-lathe': { f: 'M27 17h10l-1.5 5C44 26 46 33 42 40Q39 45 38 48H26Q25 45 22 40C18 33 20 26 28.5 22Z', s: 'M32 10v3M32 51.5v3M12 33h5M47 33h5' },
  'making-inlay': { f: petals(5, 3, 15, 8, 0, 32, 25), s: 'M32 41V52M32 50Q23 50 20 42M32 50Q41 50 44 42' },
  'making-gold': { f: `M17 16H47Q47 34 36 38V44H42V49H22V44H28V38Q17 34 17 16Z`, s: 'M32 20l3 5-3 5-3-5ZM23 22l2 3-2 3-2-3ZM41 22l2 3-2 3-2-3Z' },
  'game-carve': { f: 'M41 11l9 9-15 15-9-9ZM24 28l9 9-6 6-13 6 4-15Z', s: 'M38 46l4 4M43 42l6 2M34 50v3' },
  'game-hunt': { f: 'M32 25a7 7 0 1 1-.01 0ZM32 29.5a2.5 2.5 0 1 0 .01 0Z', s: 'M11 32Q32 11 53 32Q32 53 11 32ZM20 17l-3-4M32 13V9M44 17l3-4' },
  'game-mend': { f: 'M30 12A19 19 0 0 0 27 50L31 42 25 35 32 27 27 20ZM36 14A19 19 0 0 1 34 52L38 43 32 36 39 28 34 21Z', s: '' },
  'game-inlay': { f: `${star(8, 20, 12)}${star(8, 9, 5)}`, s: '' },
  'game-atlas': { f: '', s: 'M32 13a19 19 0 1 1-.01 0ZM32 13C21 22 21 42 32 51C43 42 43 22 32 13M13 32H51M16.5 22H47.5M16.5 42H47.5' },
  'market-desk': { f: 'M30 48h4l5 4H25ZM11 34h15a7.5 6.5 0 0 1-15 0ZM38 34h15a7.5 6.5 0 0 1-15 0ZM32 10a3 3 0 1 1-.01 0Z', s: 'M32 16V48M18.5 20H45.5M18.5 20L12 34M18.5 20L25 34M45.5 20L39 34M45.5 20L52 34' },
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
