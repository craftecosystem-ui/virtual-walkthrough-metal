import type { Facts } from '../i18n/labels'

type Marks = Pick<Facts, 'sacred' | 'weapon' | 'grave' | 'game'>
/** The one place that says whether a work may appear in a game. Sacred works, arms and armour and things from graves never do, nor what is marked `game: false`. What is not told counts as no. */
export const mayPlay = (piece: { sacred?: boolean }, facts: Marks | null | undefined) => !piece.sacred && !!facts && facts.sacred === false && facts.weapon === false && facts.grave === false && facts.game !== false
/** The works a game may choose from. Every game takes its works from here, never from the collection itself. */
export const playable = <T extends { id: string; sacred?: boolean }>(pieces: readonly T[], factsOf: (id: string) => Marks | null | undefined): T[] => pieces.filter((p) => mayPlay(p, factsOf(p.id)))
