/** The languages that have the words of the games, each in a file of its own. Written by scripts/languages/take.mts. */
import type { Lang } from '../../i18n/languages'

export const SAID: Partial<Record<Lang, () => Promise<Record<string, string>>>> = {
  as: () => import('./as.json').then((m) => m.default),
  bn: () => import('./bn.json').then((m) => m.default),
  brx: () => import('./brx.json').then((m) => m.default),
  doi: () => import('./doi.json').then((m) => m.default),
  gu: () => import('./gu.json').then((m) => m.default),
  hi: () => import('./hi.json').then((m) => m.default),
  kn: () => import('./kn.json').then((m) => m.default),
  kok: () => import('./kok.json').then((m) => m.default),
  ks: () => import('./ks.json').then((m) => m.default),
  mai: () => import('./mai.json').then((m) => m.default),
  ml: () => import('./ml.json').then((m) => m.default),
  mni: () => import('./mni.json').then((m) => m.default),
  mr: () => import('./mr.json').then((m) => m.default),
  ne: () => import('./ne.json').then((m) => m.default),
  or: () => import('./or.json').then((m) => m.default),
  pa: () => import('./pa.json').then((m) => m.default),
  sa: () => import('./sa.json').then((m) => m.default),
  sat: () => import('./sat.json').then((m) => m.default),
  sd: () => import('./sd.json').then((m) => m.default),
  ta: () => import('./ta.json').then((m) => m.default),
  te: () => import('./te.json').then((m) => m.default),
  ur: () => import('./ur.json').then((m) => m.default),
}
