/**
 * Every line of lines.ts and, beside them, every text of the walk and the pages, each with what it says as made.
 * For the server, the tests and Sutradhar's ledger. The museum's page takes lines.ts: these texts would weigh on its opening.
 */
import { en } from '../i18n/en'
import * as walk from './lines'
import type { Any, Field, Reach } from './lines'
import type { Row } from './reach'

export * from './lines'

const short = (t: string) => (t.length > 70 ? `${t.slice(0, 68)}…` : t)
const text = (t: string): Field<string> => ({ kind: 'text', label: short(t), built: '', most: Math.max(40, Math.ceil(t.length * 2.5)), says: t, ...(t.length > 90 ? { long: true } : {}) })
const said = (texts: readonly (readonly [string, string])[]): Record<string, Field<string>> => Object.fromEntries(texts.map(([k, t]) => [k, t ? text(t) : { ...text(t), label: `Empty as made (${k})`, says: 'nothing' }]))

export const SETTINGS = { ...walk.SETTINGS, words: { ...walk.SETTINGS.words, fields: said(Object.entries(en)) } }
const LANG: readonly Reach[] = ['lang']
export const REACH: Partial<Record<string, readonly Reach[]>> = { ...walk.REACH, ...Object.fromEntries(Object.keys(SETTINGS.words.fields).map((k) => [`words.${k}`, LANG])) }
export const LINES: ReadonlyMap<string, Any> = new Map(Object.entries(SETTINGS).flatMap(([g, { fields }]) => Object.entries(fields as unknown as Record<string, Any>).map(([f, x]) => [`${g}.${f}`, x] as const)))
/** Of the texts too, only those there are. */
export const cleanRows = (raw: unknown): Row[] | undefined => walk.cleanRows(raw, (key) => LINES.get(key))
