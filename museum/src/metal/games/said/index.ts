/** The languages that have the words of the games, each in a file of its own. Written by scripts/languages/take.mts. */
import type { Lang } from '../../i18n/languages'

export const SAID: Partial<Record<Lang, () => Promise<Record<string, string>>>> = {
  bn: () => import('./bn.json').then((m) => m.default),
  hi: () => import('./hi.json').then((m) => m.default),
}
