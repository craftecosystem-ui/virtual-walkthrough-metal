import { METALS, primeOf, type Metal } from '../src/metals.ts'
const RATIO: Record<Metal, number> = { copper: 1, bronze: 9 / 8, brass: 5 / 4, thread: 4 / 3, iron: 3 / 2, bidri: 5 / 3, silver: 15 / 8, gold: 2 }, FROM: Record<Metal, number> = { copper: 1661, bronze: 1870, brass: 1691, thread: 2744, iron: 1855, bidri: 2004, silver: 2596, gold: 3655 }
console.log('| Bell | Tone now | Main tone of the source | Slowed | Prime of a bell 23.4 m wide in this metal | Its hum |\n|---|---|---|---|---|---|')
for (const m of Object.keys(METALS) as Metal[]) console.log(`| ${m} | ${(132 * RATIO[m]).toFixed(1)} Hz | ${FROM[m]} Hz | ${(FROM[m] / 132 / RATIO[m]).toFixed(1)} times | ${primeOf(23.4, m).toFixed(1)} Hz | ${(primeOf(23.4, m) / 2).toFixed(1)} Hz |`)
