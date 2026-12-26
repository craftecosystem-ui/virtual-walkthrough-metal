export interface Part { z: number; x: number; y: number }
export const NEAREST = 16
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const within = (p: Part): Part => { const z = clamp(p.z, 1, NEAREST), k = 0.25 * (1 - 1 / z) + 0.5 / z; return { z, x: clamp(p.x, Math.min(0.5, k - 0.25), Math.max(0.5, 1.25 - k)), y: clamp(p.y, Math.min(0.5, k - 0.25), Math.max(0.5, 1.25 - k)) } }
export const about = (p: Part, f: number, u = 0.5, v = 0.5): Part => { const z = clamp(p.z * f, 1, NEAREST); return within({ z, x: p.x + (u - 0.5) * (1 / p.z - 1 / z), y: p.y + (v - 0.5) * (1 / p.z - 1 / z) }) }
export const slid = (p: Part, du: number, dv: number): Part => within({ z: p.z, x: p.x - du / p.z, y: p.y - dv / p.z })
export const offset = (p: Part, w: number, h: number): [number, number, number, number, number, number] => [w, h, (p.x - 0.5 / p.z) * w, (p.y - 0.5 / p.z) * h, w / p.z, h / p.z]

export function perCentimetre(a: { fov: number; tall: number; z: number; depth: number; height: number; real?: number }): number | null {
  if (!a.real || !(a.depth > 0) || !(a.height > 0)) return null
  return ((a.tall * a.z) / 2 / Math.tan((a.fov * Math.PI) / 360) / a.depth) * (a.height / a.real) * 0.01
}
const NICE = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]
export function bar(perCm: number, room: number): { cm: number; px: number } | null {
  let cm = 0; for (const c of NICE) if (c * perCm <= room) cm = c
  return cm ? { cm, px: cm * perCm } : null
}
export const written = (cm: number, tag: string) => { const [v, unit] = cm < 1 ? [cm * 10, 'millimeter'] : cm < 100 ? [cm, 'centimeter'] : [cm / 100, 'meter']; return v.toLocaleString(tag, { style: 'unit', unit, maximumFractionDigits: 1 }) }
