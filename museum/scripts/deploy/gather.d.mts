export interface Archive { from: string; zip: string; sha256: string; /** Files of it that are not taken, each with the reason. */ without?: Record<string, string> }
export function kept(a: Pick<Archive, 'zip' | 'without'>, files: string[]): string[]
export function called(file: string, names?: Record<string, string>): string
export interface List { rooms: Record<string, { bake: string; expose: number; hullFrom?: number; hullTo?: number; form?: string; zip: string; hours?: string; skins?: string; skinsOf?: string; places?: boolean }>; works: Archive[]; refused: Record<string, string>; far?: Far; names?: Record<string, string>; /** The sum of an archive of the other hours, and the sum of the room it was made from. */ pairs?: Record<string, string> }
/** How many triangles a far file may have, and the works that may have more. */
export interface Far { most: number; named?: Record<string, number> }
export interface Asset { name: string; digest: string; updated_at: string; size?: number }
export interface Missing { id: string; title: string; slot: string; no: string[] }
export function list(): List
export function archives(l: Pick<List, 'rooms' | 'works'>): Archive[]
export function faults(l: Omit<List, 'far'>): string[]
/** What makers laid beside the archives: the names of the files, by kind. */
export type Beside = Partial<Record<'stands' | 'beams' | 'skins', string[]>>
export function beside(): Beside
export function unclaimed(l: Pick<List, 'rooms'>, there: Beside): string[]
export function compared(l: Omit<List, 'far'>, there: Record<string, Asset[]>): { wrong: string[]; notes: string[] }
export function nearOnly(files: readonly string[]): string[]
export function trianglesOf(glb: Buffer): number
export function heavyFar(counts: Record<string, number>, far: Far): { id: string; triangles: number; most: number }[]
export function wanted(pieces: readonly { id: string; title: string; slot: string; model: string }[], dims: Record<string, { alone?: boolean }>, have: ReadonlySet<string> | ReadonlyMap<string, string>): { files: string[]; missing: Missing[] }
export function room(id: string, to: string): Promise<string>
/** A work that is shown by permission and lies in no archive. */
export interface Own { id: string; files: Record<string, { sha256: string; bytes: number }> }
export function unpublished(): Own[]
export function wrongOwn(l: readonly Own[]): string[]
export function works(to: string): Promise<{ files: string[]; unsent: Record<string, { sha256: string; bytes: number }>; missing: Missing[]; odd: string[]; heavy: { id: string; triangles: number; most: number }[] }>
export function sorted(id: string, to: string): void
export interface Proven { id: string; stand: string; from: string; zip: string; sha256: string; files: Record<string, string>; run: number; looked: true; later?: Later[] }
/** Files of a proven work that were mended or made lighter since it was drawn, with the reason. */
export interface Later { from: string; zip: string; sha256: string; files: Record<string, string>; why: string }
export function partsOf(proven: readonly Proven[]): Pick<Proven, 'id' | 'from' | 'zip' | 'sha256' | 'files'>[]
export function provenList(): Proven[]
export function things(): { id: string; slot: string; height: number; model: string }[]
export function unproven(proven: readonly Proven[], pieces: readonly { id: string; slot: string }[], held?: readonly string[]): string[]
export function drawn(p: Pick<Proven, 'zip' | 'files'>, there: Record<string, string>): [string, string][]
