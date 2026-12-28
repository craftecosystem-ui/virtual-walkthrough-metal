import type { Piece } from './collection'
import list from './things.json'

/** Vessels, bells and a lamp that were modelled for this museum after everyday forms and stand on places of the plan. They are drawn, lit and fetched as works are, but they are no works: no list, count, card, map or label knows them. What a visitor reads before them is told in ours.ts. */
export const THINGS = list as readonly { id: string; slot: string; height: number; model: string }[]
export const isThing = (id: string) => THINGS.some((t) => t.id === id)
/** A thing in the form the engine places works in. It says nothing of itself. */
export const asPiece = (t: (typeof THINGS)[number]): Piece => ({ ...t, title: '', place: '', date: '', material: '', text: '', credit: '', source: '', license: '' }) as unknown as Piece
