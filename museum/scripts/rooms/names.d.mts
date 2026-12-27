import type { Beside } from '../../src/metal/world/cases'
export interface Skin { colour?: unknown; metres?: unknown; [key: string]: unknown }
export function skinOf(dir: string, id: string, name: string, entry: Skin): { skin: Skin; at<T>(v: T): T; key: string; lacks: unknown[] }
export function faultsOf(dir: string, room: { id: string; skins?: object; stands?: object; captures?: object[]; hull?: object | null }, skins?: boolean, works?: Work[], choice?: object, beside?: Beside): string[]
export interface Work { id: string; title: string; slot: string; turn?: number; own?: unknown; size?: number[]; points?: number[][] }
export function worksOf(list: readonly object[], sizes: object): Work[]
export function casesOf(room: { stands?: object }): Record<string, { case: number[]; open?: boolean; pose?: number[][]; shift?: number[] }>
export function chosen(dark?: readonly object[], tries?: readonly string[]): object[]
export function renumbered<S extends { shadow?: { file: string; box: number[]; beams: number[] } }>(skins: Record<string, S> | undefined, place: readonly number[]): Record<string, S>
export function mirrored<T extends object>(beams: readonly T[], dark?: readonly object[]): T[]
export function headOf(file: Buffer): { materials?: { name?: string }[]; meshes?: { name?: string; primitives: { material?: number }[] }[] }
export function unskinned(file: string, head: ReturnType<typeof headOf>, skins?: object): string[]
export function gleamsOf(skins?: Record<string, { gleam?: number }>): Record<string, number> | undefined
export function halfPacked(names: Record<string, string>, skins: Record<string, { files?: object; colour?: string; normal?: string; orm?: string }>): string[]
export function panesIn(beams: readonly object[], what: { count: number; size: number[] }): [number, number]

