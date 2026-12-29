/** The most important place of a picture, as the curators set it: where a picture is cut to fit, that place stays in sight. */
import { held, settingIn } from './lines'
import type { Row } from './reach'

/** The name under which a file lies in the library: the last part of its address. */
export const fileOf = (url: string): string => { const last = url.split(/[?#]/)[0].split('/').pop() ?? ''; try { return decodeURIComponent(last) } catch { return last } }
/** For the style of a picture; undefined, and nothing is written, where nobody has set one. */
export function focusOf(url: string | null | undefined, rows: readonly Row[] = held()): { objectPosition: string } | undefined {
  if (!url || !rows.length) return undefined
  const at = settingIn(rows, 'pictures', 'focus', { work: { type: 'files', id: fileOf(url) } }); if (at.length !== 2) return undefined
  const part = (x: number) => `${+(x * 100).toFixed(1)}%`; return { objectPosition: `${part(at[0])} ${part(at[1])}` }
}
/** Only the rows this needs, for a page that is handed them. */
export const focusRows = (rows: readonly Row[]): readonly Row[] => rows.filter((r) => r.key === 'pictures.focus')
