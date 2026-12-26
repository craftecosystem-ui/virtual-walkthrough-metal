type Entered = { rooms: Record<string, { bake: string }> }
export function fresh(rooms: string[], now: Entered, runs: { kept: string[]; rooms: Record<string, { bake: string } | undefined> }[]): string[]
export function shared(rooms: string[], n: number): { room: string; share: string; name: string }[]
