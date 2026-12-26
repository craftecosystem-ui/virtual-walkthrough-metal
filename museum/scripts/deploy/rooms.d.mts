export interface Part { id: string; room: object; skins: Record<string, unknown> }
export function files(v: unknown, out?: Set<string>): Set<string>
export function broken(urls: Iterable<string>, folder: string): string[]
export function joined(parts: readonly Part[]): { index: { rooms: Record<string, object>; skins: Record<string, unknown> }; wrong: string[] }
