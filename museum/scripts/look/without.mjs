import fs from 'node:fs'

/** Works that are in no archive yet: known, and no fault of the page. */
const missing = fs.existsSync('scripts/deploy/works.json') ? (JSON.parse(fs.readFileSync('scripts/deploy/works.json', 'utf8')).missing ?? []).map((m) => m.id) : []
/** Of what the visitor goes on without, all that nobody knows of: [address, cause]. A visitor never stands still for a file that is missing; for a check it is a fault. */
export const unknown = (list, known = missing) => list.filter(([what]) => !known.some((id) => what.includes(`/${id}.`)))
/** The same, of a page of the museum. */
export const leftOut = async (page) => unknown(await page.evaluate(() => [...(window.__museum?.engine?.without ?? [])]).catch(() => []))
/** Says each of them once; gives their number. */
export async function told(page, where, say = console.log) { const l = await leftOut(page); for (const [what, why] of l) say(`WRONG ${where}: goes on without ${what} (${why})`); return l.length }
