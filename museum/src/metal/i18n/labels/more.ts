/** The languages that have labels of the works, each in a file of its own. Written by scripts/languages/works.mts. */
import type { AltLang } from '../languages'
import type { Written } from '../labels'

export interface Own { words?: Record<string, string>; works: Record<string, Written> }
export const WORKS: Partial<Record<AltLang, () => Promise<Own>>> = {
  as: () => import('./as.json').then((m) => m.default as Own),
  bn: () => import('./bn.json').then((m) => m.default as Own),
  brx: () => import('./brx.json').then((m) => m.default as Own),
  doi: () => import('./doi.json').then((m) => m.default as Own),
  gu: () => import('./gu.json').then((m) => m.default as Own),
  hi: () => import('./hi.json').then((m) => m.default as Own),
  kn: () => import('./kn.json').then((m) => m.default as Own),
  kok: () => import('./kok.json').then((m) => m.default as Own),
  ks: () => import('./ks.json').then((m) => m.default as Own),
  mai: () => import('./mai.json').then((m) => m.default as Own),
  ml: () => import('./ml.json').then((m) => m.default as Own),
  mni: () => import('./mni.json').then((m) => m.default as Own),
  mr: () => import('./mr.json').then((m) => m.default as Own),
  ne: () => import('./ne.json').then((m) => m.default as Own),
  or: () => import('./or.json').then((m) => m.default as Own),
  pa: () => import('./pa.json').then((m) => m.default as Own),
  sa: () => import('./sa.json').then((m) => m.default as Own),
  sat: () => import('./sat.json').then((m) => m.default as Own),
  sd: () => import('./sd.json').then((m) => m.default as Own),
  ta: () => import('./ta.json').then((m) => m.default as Own),
  te: () => import('./te.json').then((m) => m.default as Own),
  ur: () => import('./ur.json').then((m) => m.default as Own),
}
