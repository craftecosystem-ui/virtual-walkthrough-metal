import index from '../public/rooms/index.json'
import { bareStands } from '../src/metal/world/bare'
import { SLOT_BY_ID } from '../src/metal/world/plan'

const rooms = Object.values(index.rooms as unknown as Record<string, { covers?: string[]; stands?: Record<string, { work?: string }> }>)
const bare = new Set(rooms.flatMap((r) => bareStands(r.stands, r.covers ?? [])))
/** The works that stand in the open rooms of this version, for the pages without 3D: they promise no work that cannot be seen. The credits name the others too. */
export const standing = <T extends { slot: string }>(pieces: T[], none: ReadonlySet<string> = bare): T[] => pieces.filter((p) => SLOT_BY_ID[p.slot] && !none.has(p.slot))
