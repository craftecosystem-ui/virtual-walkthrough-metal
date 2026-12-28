export interface Part { id: string; room: object; skins: Record<string, unknown> }
export function files(v: unknown, out?: Set<string>): Set<string>
export function broken(urls: Iterable<string>, folder: string): string[]
export function lampsIn(room: { skins?: Record<string, object> }, all: readonly { gleam?: boolean; works?: boolean | number }[], shadows?: Record<string, object>): { beams: Record<string, unknown>[]; forWorks?: Record<string, unknown>[]; lights: readonly object[]; skins: Record<string, { shadow?: { beams: number[] } }> }
export function raised<R extends { hull?: { profile?: number[][] } | null }>(room: R, from?: number, to?: number): R
export function inward(profile: readonly (readonly number[])[]): { from: number; radius: number }[]
export function astray(room: { beams?: readonly { at: number[] }[]; skins?: Record<string, object> }, all: readonly { at: number[] }[], shadows?: Record<string, object>): string[]
export function mirroredOnly(beams: readonly { gleam?: boolean }[]): Record<string, unknown>[]
export function worksOnly(beams: readonly { gleam?: boolean; works?: boolean | number }[]): Record<string, unknown>[] | undefined
export function lessFor(beams: readonly { gleam?: boolean; works?: boolean | number }[]): Record<string, number> | undefined
export function joined(parts: readonly Part[]): { index: { rooms: Record<string, object>; skins: Record<string, unknown> }; wrong: string[] }
export function replaced<T extends { stands?: object }>(room: T, stands: Record<string, object>): T & { stands: Record<string, object> }
export function passedOver(room: { stands?: Record<string, { top?: number }> }): string[]
export function homeless(room: { id?: string; covers?: readonly string[]; stands?: Record<string, object> }, works: readonly { id: string; slot: string; held?: unknown }[], stands: readonly { id: string; room: string }[], rooms?: readonly string[]): string[]
export function toned<T extends { skins?: Record<string, object> }>(room: T, skins: Record<string, object>): T & { skins: Record<string, object> }
export function shared<T extends object>(skins: T, same: (a: string, b: string) => boolean): { skins: T; to: Map<string, string> }
export function shownOnly<R extends { waits?: boolean; stands?: Record<string, { bare?: boolean; second?: unknown }> }>(rooms: Record<string, R>, pieces: readonly { id: string; slot: string; model: string }[], files: Record<string, string>): { rooms: Record<string, R>; told: string[] }
