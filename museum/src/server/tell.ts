import 'server-only'
import { inEnglish, type MarketKey, type Vars } from '../metal/market/words'
import { HttpError } from './util'

/** Refused with a sentence the bazaar can say in the visitor's language. */
export const tell = (status: number, key: MarketKey, { vars, ...o }: { field?: string; gone?: string[]; vars?: Vars } = {}): never => { throw new HttpError(status, inEnglish(key, vars), { ...o, key, ...(vars ? { vars } : {}) }) }
