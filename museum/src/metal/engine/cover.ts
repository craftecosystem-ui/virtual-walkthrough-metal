/** The dark cover over a room that is still coming. It stays until the room is whole, for nobody sees unfinished walls; but once nothing more comes (`Patience`) the visitor goes on without the rest. */
export const SAY = 600
/** After this long the cover also offers the way back. How much is here it tells from the first word on. */
export const SLOW = 25000
/** After this long one may go in without waiting for the works. */
export const OFFER = 9000
export const coverOf = (whole: boolean, waited: number, ended = false) => { const stays = !whole && !ended; return { stays, says: stays && waited > SAY, offers: stays && waited >= OFFER, tells: stays && waited >= SLOW } }
/** Whether the picture on the screen stays while the next one is not whole. Only a whole one does, on foot, and only on a screen of the same size: a changed one is empty. */
export const staysOn = (foot: boolean, { shut, fade }: { shut: number; fade: number }, stood: number, size: number) => foot && shut <= 0 && fade >= 1 && stood > 0 && stood === size
/** What stands on the screen, from picture to picture. Behind the dark the museum is drawn only now and then (`Pause`), and in the pictures between the screen was cleared: the picture that stays has to outlast them all. */
export class Shown {
  /** The last whole picture is kept, and nothing is drawn over it. */
  stays = false
  private lit = 0
  /** Before a picture. `dark`: nothing of it will be seen; `due`: it is drawn all the same, now and then. */
  next(foot: boolean, post: { shut: number; fade: number }, size: number, dark: boolean, due: boolean): 'draw' | 'keep' | 'clear' {
    this.stays = staysOn(foot, post, this.lit, size); if (!dark || due) return 'draw'; if (this.stays) return 'keep'; this.lit = 0; return 'clear'
  }
  /** After one was drawn, so light, 0 to 1. */
  drew(light: number, size: number) { if (!this.stays) this.lit = light > 0.99 ? size : 0 }
}
/** What is here of what is needed, in whole per cent. A room that is not whole is never said to be all here. */
export const percent = (share: number, was: number | null = 0) => Math.max(was ?? 0, Math.min(99, Math.max(0, Math.floor(share * 100))))
