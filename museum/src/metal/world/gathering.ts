import type { Piece } from './collection'

export type Gathering = 'workshop' | 'india' | 'world' | 'untold'
/** The lands of the subcontinent and its mountains, as they are named in the places of the works. */
const NEAR = /\b(India|Indian|Nepal|Tibet|Tibetan|Pakistan|Bangladesh|Sri Lanka|Bhutan|Gujarat|Jaipur|Jammu|Kashmir|Chhatarpur|Taxila|Gandhara|Kapisa|Kabul|Kushan|Indo-Greek|Pushkalavati|Bactria)\b/
/** Where a work comes from, for the colour of its dot on the map: from our own workshop, from India and its neighbours, from elsewhere. Of one whose entry names no place nothing is said. */
export const gatheringOf = (p: Pick<Piece, 'place' | 'license'>): Gathering => (p.license === 'Workshop' ? 'workshop' : !p.place ? 'untold' : NEAR.test(p.place) ? 'india' : 'world')
/** The parts of the list of works; together they are all. One whose entry names no place has a part of its own, and is not guessed into another. */
export const PARTS = ['india', 'world', 'untold'] as const
export type Part = (typeof PARTS)[number]
export const partOf = (p: Pick<Piece, 'place' | 'license'>): Part | null => { const g = gatheringOf(p); return g === 'workshop' ? null : g }
