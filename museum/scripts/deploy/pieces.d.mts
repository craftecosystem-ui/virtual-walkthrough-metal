export interface Works { files: Record<string, string>; missing?: { id: string }[]; /** Works that lie in no archive, with the size of each file. */ unpublished?: Record<string, number> }
export function ownCopy(dir: string, name: string, bucket: string, set: string): [string, string, string[]]
export function ownFaults(dir: string, works: Works): string[]
export interface Release { rooms: string[]; works: string[]; set: string; name: string; count: number }
export function release(index: { rooms: object; skins: object }, works: Works): Release
export function unbaked(index: { rooms: object }, entered: object): string[]
export function waiting(works: { files?: Record<string, string>; missing?: { id: string; slot: string; no: string[] }[] }): string[]
export function refused(command: readonly string[]): string
export function unseen(dir: string, base: string, r: Release, works: Works): Promise<string[]>
export function placeOf(file: string, set: string): string
export function faults(dir: string, r: Release, works: Works): string[]
export const WORK_FILE: RegExp
