/** The dark cover over a room that is still coming. It stays until the room is whole, for nobody sees unfinished walls; but once nothing more comes (`Patience`) the visitor goes on without the rest. */
export const SAY = 600
/** After this long the cover also offers the way back. How much is here it tells from the first word on. */
export const SLOW = 25000
export const coverOf = (whole: boolean, waited: number, ended = false) => { const stays = !whole && !ended; return { stays, says: stays && waited > SAY, tells: stays && waited >= SLOW } }
/** What is here of what is needed, in whole per cent. A room that is not whole is never said to be all here. */
export const percent = (share: number, was: number | null = 0) => Math.max(was ?? 0, Math.min(99, Math.max(0, Math.floor(share * 100))))
