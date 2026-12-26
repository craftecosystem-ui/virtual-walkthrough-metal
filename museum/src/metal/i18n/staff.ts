/** Words only staff see. A language without them shows English. */
import type { Lang } from './core'

const OPEN: Partial<Record<Lang, string>> & { en: string } = { en: 'Open in Sutradhar', hi: 'सूत्रधार में खोलें', bn: 'সূত্রধারে খুলুন' }
export const openInSutradhar = (l: Lang) => OPEN[l] ?? OPEN.en
