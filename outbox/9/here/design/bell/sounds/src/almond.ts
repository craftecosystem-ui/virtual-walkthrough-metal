export const SECOND = 32 / 27
export interface Two { face: number; side: number }
export function twoNotes(degreesFromFace: number): Two {
  const a = (2 * degreesFromFace * Math.PI) / 180, face = Math.cos(a) ** 2
  return { face: Math.sqrt(face), side: Math.sqrt(1 - face) }
}
export const heardAs = (degreesFromFace: number): 're' | 'ma' => { const t = twoNotes(degreesFromFace); return t.face >= t.side ? 're' : 'ma' }
