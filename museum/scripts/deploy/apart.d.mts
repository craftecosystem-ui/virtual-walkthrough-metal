export interface Part { id: string; room: { skins: Record<string, string> }; skins: Record<string, unknown> }
export function apart(parts: Part[]): { parts: Part[]; told: string[] }
