type Index = { rooms: Record<string, { archive: string; skins?: Record<string, string> }>; skins: Record<string, unknown> }
type Works = { files: Record<string, string> }
export function asked(shot: object): string
export function packed(index: Index, room: string): string | null
export function filesOf(works: Works, work: string): string
export function whyStale(note: object | undefined, shot: object, held: { index: Index; works: Works; rooms: string[] }): string[]
