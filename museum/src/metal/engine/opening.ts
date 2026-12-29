/** The film of the arrival shows the great Bell from the air at once. Until its true form is here a plain dark one stands there, and that was the first thing a visitor saw. So the home page stays closed over the museum until it is here. `linked`: whoever comes by a link to a place, or wants no movement, sees no film and waits for nothing here. */
export interface Opening { linked: boolean; /** Whether the open air with the great Bell is here, and how much of it, 0 to 1. */ here: () => boolean; share: () => number; /** Whether nothing more comes, or it has taken `LATEST`. */ ended: (share: number) => boolean; /** Whether this museum is still the one on the page. */ alive: () => boolean; tell: (progress: number) => void; open: () => void; next: (f: () => void) => void }
/** So long the home page waits for the great Bell at the most, ms. Then its door opens without the film: it leads to the entrance, under the cover of every arrival. */
export const LATEST = 20000
/** So much of the bar on the home page is full when everything else is here. */
export const REST = 0.9
export function openWhenHere(o: Opening) {
  const look = () => { if (!o.alive()) return; if (o.linked || o.here()) return o.open(); const k = o.share(); if (o.ended(k)) return o.open(); o.tell(REST + (0.99 - REST) * k); o.next(look) }
  look()
}
