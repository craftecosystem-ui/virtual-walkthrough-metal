import { EYE, FIRST, SHAFT, type Part } from '../world/plan'
interface Shown<T> { at: number; lists: readonly (readonly T[])[] }
/** Whether a piece that stands in for another room is shown: only while that room is not, and then only if the step it belongs to is the one shown. `cell` is null where the steps change as a whole. */
export const standsIn = <T>(node: T, there: boolean, cell: Shown<T> | null) => !there && (!cell || !!cell.lists[cell.at]?.includes(node))

/** The small bells whose plain shell stands for an eye in the open air, in the film and on foot, never for one inside it: each until a form of its own is drawn, its light one or the true one, whatever else is here already. The railings of the bridges come with the great Bell, and hung round nothing where a bell was still on its way. `forms`: what is drawn, or stands behind the core. */
export const shellsOf = (bells: readonly string[], forms: readonly { covers: readonly string[]; drawn: boolean }[]) => new Set(bells.filter((b) => !forms.some((f) => f.drawn && f.covers.includes(b))))

/** The rooms a visitor may see. One that waits is packed and listed, but nobody has looked at it yet; until then its plain walls stand. */
export const seen = <T extends { waits?: boolean }>(rooms: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(rooms).filter(([, r]) => !r.waits))

/** Which rooms hold a piece that stands in for another room: by the other room's name. */
export function awaitedIn(rooms: Readonly<Record<string, { moves?: Readonly<Record<string, unknown>> }>>) {
  const out = new Map<string, Set<string>>()
  for (const [id, r] of Object.entries(rooms)) for (const how of Object.values(r.moves ?? {})) if (typeof how === 'string' && how.startsWith('until:')) { const k = how.slice(6); out.set(k, (out.get(k) ?? new Set()).add(id)) }
  return out
}

/** A piece that stands in for a room is made to be seen from above. Who is down in the room gets its plain walls instead. */
export const under = (above: number | undefined, y: number) => above !== undefined && y <= above

/** A picture is good enough to take the place of a stand-in when it is there and at most one step coarser than the eye asks from where it is: two points of the screen to one of the picture. Where the eye asks for nothing, any step will do. */
export const usable = (p: { top: number; want: number; brief?: boolean; first?: number; aim(k: number): number }) => p.top <= 90 && (p.want > 90 || p.top <= (p.brief ? p.first! : p.aim(p.want + 1)))

/** The room to fetch next, from a list with the nearest first. A room that others stand in for lets them go first, unless the visitor is already in it. A holder that is not in the list, because it is here or failed just now, holds up nobody. */
export function standFirst<T extends { k: number; s: { id: string } }>(list: readonly T[], awaited: ReadonlyMap<string, ReadonlySet<string>>): T | undefined {
  const a = list[0], by = a && a.k >= 0 ? awaited.get(a.s.id) : undefined; return (by && list.find((x) => by.has(x.s.id))) ?? a
}

/** The pieces whose skin stands in no nearer step: from the first other step that has the skin. Without them nobody would ask for their pictures, and they would be drawn in plain grey. */
export function onlyFarther<T>(steps: readonly (readonly T[])[], near: number, skin: (piece: T) => string): T[] {
  const had = new Set((steps[near] ?? []).map(skin)), out: T[] = []
  for (const [i, l] of steps.entries()) { if (i === near) continue; const mine = l.filter((x) => !had.has(skin(x))); for (const x of mine) had.add(skin(x)); out.push(...mine) }
  return out
}

/** How much of a room is here, 0 to 1. Its shapes come first and tell which pictures it needs, so they count for a third. `coming`, `drawing`: what is here already of the files, and of the pictures, that are still on their way, each 0 to 1 and added up. */
export const shareOf = (r: { files: number; got: number; coming?: number; pictures: number; held: number; drawing?: number }) => (r.files ? Math.min(1, (r.got + (r.coming ?? 0)) / r.files) : 1) / 3 + (r.pictures ? (Math.min(1, (r.held + (r.drawing ?? 0)) / r.pictures) * 2) / 3 : 0)
/** The same with the work that comes after the files, for a room on its way: its lamps, its dress, and its shapes made ready for the card one by one. On a slow computer that takes longer than the files, and whoever waits has to see that it goes on. `made`: how much of that work is done, 0 to 1. */
export const comingOf = (files: number, made: number) => files * 0.8 + Math.min(1, made) * 0.2
/** How much of that work is done: what is ready before the pictures are here, then the programs, then the first drawing of each shape. */
export const MADE = { lamps: 0.1, dressed: 0.2, programs: 0.5 }

/** The open air holds a bed of embers and tall flames under the great bell, for whoever looks from outside. Within the core they give way to the true Fire as soon as it is shown, and in the shaft below the Round always: there they would lie over the plate of the gong, even if the Fire never came. */
export const bedGoes = (eye: { x: number; y?: number; z: number }, shown: boolean) => { const r = Math.hypot(eye.x, eye.z); return (shown && r < 26) || (eye.y !== undefined && eye.y < 0 && r < SHAFT.r + SHAFT.wall) }

/** The petals of the Round end at 8.4 m; as soon as the plate is below them, whoever stands on it looks into the Round. */
const PETALS = 8.4
/** Whether the shaft has no wall towards a room at the height of this eye: a storey of columns or petals, behind which there is only the open air until that room is here. A room under the shaft tells how high it is open to it (`pit`); the other one is the Round. */
export const wallless = (r: { covers: readonly string[]; pit?: number }, y: number) => (r.pit !== undefined ? y < r.pit : r.covers.includes('round') && y > 0 && y < PETALS + EYE)

/** The same for a whole ride, between the heights of the eye at its two ends. */
export const opensTo = (r: { covers: readonly string[]; pit?: number }, low: number, high: number) => (r.pit !== undefined ? low < r.pit : r.covers.includes('round') && high > 0 && low < PETALS + EYE)

/** The hall behind a gate, by the storey and the side in the name of the piece that closes it; none where visitors may not enter. The Lamp is open without being named among the finished rings, so the hall itself is asked: by that list the Lamp's gate stayed shut for good. */
export const hallOf = (storey: string, piece: string, open: Part = FIRST) => { const side = /-(north|south)$/.exec(piece), hall = side && `${storey}-hall-${side[1]}`; return hall && open(hall) ? hall : null }
/** Whether a place takes a room from the one that has it. The open air also covers the Lip, whatever the order of the list: the works there belong to the one that covers less, and have its lamps and its reflections. */
export const belongs = (covers: readonly string[], was: readonly string[]) => covers.length <= was.length
