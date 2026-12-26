import type { Facts } from '../i18n/labels'

/** The one place that says whether a work may appear in a game. Sacred works, arms and armour and things from graves never do, nor what is marked `game: false`. What is not told counts as no. */
export const mayPlay = (piece: { sacred?: boolean }, facts: Pick<Facts, 'sacred' | 'weapon' | 'grave' | 'game'> | null | undefined) => !piece.sacred && !!facts && facts.sacred === false && facts.weapon === false && facts.grave === false && facts.game !== false
