/** The dark cover over a room that is still coming. It stays until the room is whole, however long that takes: nobody sees unfinished walls. */
export const SAY = 600
/** After this long the cover also tells how much is here, and offers the way back. */
export const SLOW = 25000
export const coverOf = (whole: boolean, waited: number) => ({ stays: !whole, says: !whole && waited > SAY, tells: !whole && waited >= SLOW })
/** What is here of what is needed, in whole per cent. A room that is not whole is never said to be all here. */
export const percent = (share: number) => Math.min(99, Math.max(0, Math.floor(share * 100)))
