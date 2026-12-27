import type { Piece } from './collection'

export type Gathering = 'workshop' | 'india' | 'world'
/** The lands of the subcontinent and its mountains, as they are named in the places of the works. */
const NEAR = /\b(India|Indian|Nepal|Tibet|Tibetan|Pakistan|Bangladesh|Sri Lanka|Bhutan|Gujarat|Jaipur|Jammu|Kashmir|Chhatarpur|Taxila|Gandhara|Kapisa|Kabul|Kushan|Pushkalavati|Bactria)\b/
/** Where a work comes from, for the colour of its dot on the map: from our own workshop, from India and its neighbours, from elsewhere. One whose place nobody knows is not said to be from elsewhere. */
export const gatheringOf = (p: Pick<Piece, 'place' | 'license'>): Gathering => (p.license === 'Workshop' ? 'workshop' : !p.place || NEAR.test(p.place) ? 'india' : 'world')
