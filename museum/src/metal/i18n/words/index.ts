/** The languages whose words are all here, each in a file of its own. Written by scripts/languages/take.mts. */
import type { AltLang } from '../languages'
import type { Words } from '../core'

export interface Given { text: Words['text']; rooms: Words['rooms']; stations: Words['stations']; film: Words['film']; /** the fixed words of the labels */ words: Record<string, string> }
export const MORE: Partial<Record<AltLang, () => Promise<Given>>> = {
  as: () => import('./as.json').then((m) => m.default as Given),
  brx: () => import('./brx.json').then((m) => m.default as Given),
  doi: () => import('./doi.json').then((m) => m.default as Given),
  gu: () => import('./gu.json').then((m) => m.default as Given),
  kn: () => import('./kn.json').then((m) => m.default as Given),
  kok: () => import('./kok.json').then((m) => m.default as Given),
  ks: () => import('./ks.json').then((m) => m.default as Given),
  mai: () => import('./mai.json').then((m) => m.default as Given),
  ml: () => import('./ml.json').then((m) => m.default as Given),
  mni: () => import('./mni.json').then((m) => m.default as Given),
  mr: () => import('./mr.json').then((m) => m.default as Given),
  ne: () => import('./ne.json').then((m) => m.default as Given),
  or: () => import('./or.json').then((m) => m.default as Given),
  pa: () => import('./pa.json').then((m) => m.default as Given),
  sa: () => import('./sa.json').then((m) => m.default as Given),
  sat: () => import('./sat.json').then((m) => m.default as Given),
  sd: () => import('./sd.json').then((m) => m.default as Given),
  ta: () => import('./ta.json').then((m) => m.default as Given),
  te: () => import('./te.json').then((m) => m.default as Given),
  ur: () => import('./ur.json').then((m) => m.default as Given),
}
