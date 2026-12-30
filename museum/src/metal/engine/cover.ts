/** The dark cover over a room that is still coming. It stays until the room is whole, for nobody sees unfinished walls; but once nothing more comes (`Patience`) the visitor goes on without the rest. */
export const SAY = 600
/** After this long the cover also offers the way back. How much is here it tells from the first word on. */
export const SLOW = 25000
export const coverOf = (whole: boolean, waited: number, ended = false) => { const stays = !whole && !ended; return { stays, says: stays && waited > SAY, tells: stays && waited >= SLOW } }
/** Whether the picture on the screen stays while the next one is not whole. Only a whole one does, on foot, and only on a screen of the same size: a changed one is empty. */
export const staysOn = (foot: boolean, { shut, fade }: { shut: number; fade: number }, stood: number, size: number) => foot && shut <= 0 && fade >= 1 && stood > 0 && stood === size
/** What is here of what is needed, in whole per cent. A room that is not whole is never said to be all here. */
export const percent = (share: number, was: number | null = 0) => Math.max(was ?? 0, Math.min(99, Math.max(0, Math.floor(share * 100))))
