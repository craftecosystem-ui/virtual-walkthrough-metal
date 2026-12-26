export function listed(said: unknown): { id: string; [k: string]: unknown }[]
export function sized(w: unknown): [number, number, number]
export function parted(rooms: readonly string[], part?: string, most?: number): { room: string; from: number; to: number; piece: number }[]
export function stays(stand: { work?: string; second?: { work: string } } | undefined, id: string, other: string): boolean
