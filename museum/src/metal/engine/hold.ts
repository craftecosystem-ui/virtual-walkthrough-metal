const ROOM = 0.95

/** What a room is reckoned at that has not been here yet, bytes. */
const FIRST = 48 * 1048576
/** The same with the size of its first pictures in hand, bytes in the files: on the card they take about twice as much. */
export const likely = (first?: number) => Math.max(FIRST, (first ?? 0) * 2)
/** Whether a room may be fetched. `freed`: the bytes it gave back when it was cleared for want of memory, 0 if it never was. Fetched only ahead of the visitor, it waits until it fits with a margin; as soon as it is seen or entered it comes at once. */
export const mayFetch = (freed: number, ahead: boolean, held: number, most: number) => !ahead || held + (freed || FIRST) < most * ROOM
/** Whether room has to be made now: before a further one comes, not only once nothing more is on its way. */
export const tight = (held: number, most: number) => held + FIRST >= most * ROOM
/** Metres one has to go from where something was given up for want of memory before it is asked for again. From the same place it would only be thrown out anew, and so on for ever. */
export const ANEW = 5
/** A room farther off than this may go again when room is made, metres; if the museum is over its limit sooner than else. */
export const PASSED = { hard: 20, soft: 34 }
/** Whether a room so far off may be fetched ahead: only if afterwards no room has to be made, or it would be the first to go. */
export const settles = (need: number, held: number, most: number) => !tight(held + need, most * 0.98)
/** How many flights of stairs are fetched before anybody looks into them. */
export const FLIGHTS = 2
const FLIGHT = /-up-(?:east|west)/, LANDING = /^[a-z]+-(?:north|south)$/
/** An archive with a flight of stairs, and with nothing but it and the landings at its ends. */
const isFlight = (covers: readonly string[]) => covers.some((c) => FLIGHT.test(c)) && covers.every((c) => FLIGHT.test(c) || LANDING.test(c))
/** The flights of stairs that are not fetched yet: a storey has up to four beside it, and one walks towards one of them. The two nearest come ahead of time, and every one that can be seen comes in any case, so nobody ever sees one missing. */
export function later<T>(all: readonly T[], covers: (q: T) => readonly string[], away: (q: T) => number, seen: (q: T) => boolean): Set<T> {
  return new Set(all.filter((q) => isFlight(covers(q))).map((q) => [away(q), q] as const).sort((a, b) => a[0] - b[0]).slice(FLIGHTS).map(([, q]) => q).filter((q) => !seen(q)))
}
/** How soon a room that the visitor walks towards is entered, seconds; never, when one stands or goes elsewhere. `speed` in metres a second, `toward`: how much of it leads to the room, -1 to 1. */
export const entersIn = (away: number, speed: number, toward: number) => (speed > 0.3 && speed < 12 && toward > 0.5 ? away / (speed * toward) : Infinity)
/** The room ahead begins beside others that are still on their way when it is entered sooner than `begins`; its first pictures go before finer sizes of what is here when it is entered sooner than `first`. One that has taken the turn for longer than `long` ms no longer holds up the next. */
export const SOON = { begins: 10, first: 5, long: 4000, /** So long a room one is about to step on has the line for itself, ms. */ steps: 20000 }
