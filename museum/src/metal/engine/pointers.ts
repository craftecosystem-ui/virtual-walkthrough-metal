import type { Aim } from './walkto'

/** What the pointer shows: at rest, over what can be clicked, and while the view is turned (ui/pointers.css; after the comma the browser's own). */
export const SIGN = { rest: 'var(--sign-rest, grab)', walk: 'var(--sign-walk, default)', open: 'var(--sign-open, pointer)', act: 'var(--sign-act, pointer)', turn: 'var(--sign-turn, grabbing)' } as const
/** `floor`: whether a click there walks. */
export const signFor = (a: Aim | null, floor: boolean): string => (!a ? SIGN.rest : a.k === 'floor' ? (floor ? SIGN.walk : SIGN.rest) : a.k === 'work' || a.k === 'ware' ? SIGN.open : SIGN.act)
