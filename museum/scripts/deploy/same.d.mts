export interface Kept { index: { rooms: Record<string, unknown> }; works: { files: Record<string, string> } }
export function differ(a: Kept, b: Kept): Record<string, string[]>
