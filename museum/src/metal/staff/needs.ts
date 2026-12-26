import { written, type Pose } from '../world/before'
import type { Piece } from '../world/collection'

export const STAFF = ['curator', 'admin', 'master'] as const
export const isStaff = (role: string | null | undefined) => (STAFF as readonly string[]).includes(role ?? '')
export const LACKS = ['confirmed', 'text', 'material', 'real'] as const
export type Lack = (typeof LACKS)[number]
export function lacking(p: Piece): Lack[] { return LACKS.filter((k) => (k === 'confirmed' ? !p.confirmed : k === 'real' ? !p.real && p.license !== 'Workshop' : !p[k])) }
export const studioLink = (id: string) => `/admin#/stone/pieces/${encodeURIComponent(id)}`
export const viewLink = (origin: string, path: string, at: Readonly<Pose>, hour: string) => `${origin}${path}?at=${written(at).map((v) => +v.toFixed(1)).join(',')}&hour=${hour}`
