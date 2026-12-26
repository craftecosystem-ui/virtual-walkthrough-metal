export interface Archive { from: string; zip: string; sha256: string }
export interface List { rooms: Record<string, { bake: string; expose: number; zip: string; skins?: string }>; works: Archive[]; refused: Record<string, string> }
export interface Asset { name: string; digest: string; updated_at: string; size?: number }
export interface Missing { id: string; title: string; slot: string; no: string[] }
export function list(): List
export function archives(l: Pick<List, 'rooms' | 'works'>): Archive[]
export function faults(l: List): string[]
export function compared(l: List, there: Record<string, Asset[]>): { wrong: string[]; notes: string[] }
export function wanted(pieces: readonly { id: string; title: string; slot: string; model: string }[], dims: Record<string, { alone?: boolean }>, have: ReadonlySet<string> | ReadonlyMap<string, string>): { files: string[]; missing: Missing[] }
export function room(id: string, to: string): Promise<string>
export function works(to: string): Promise<{ files: string[]; missing: Missing[] }>
