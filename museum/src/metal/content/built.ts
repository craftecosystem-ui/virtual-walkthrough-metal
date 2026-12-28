import { PIECES, type Piece } from '../world/collection'

const BUILT = new Map(PIECES.map((p) => [p.id, p]))
type Stood = Pick<Piece, 'id' | 'slot' | 'model' | 'height' | 'turn' | 'own'>
const own = (o: Piece['own']) => JSON.stringify([o?.turn ?? [0, 0, 0], o?.shift ?? [0, 0, 0], o?.centre ?? null, !!o?.points])
/** Whether a work stands exactly as the building was made with it. The workshop looked at every one there, so its place is no fault. One that was moved, turned, enlarged or added is checked. */
export const asBuilt = (p: Stood) => { const b = BUILT.get(p.id); return !!b && b.slot === p.slot && b.model === p.model && b.height === p.height && (b.turn ?? 0) === (p.turn ?? 0) && own(b.own) === own(p.own) }
/** The work as it was made with the building, if it still stands at the same place; perhaps turned or of another size. */
export const atHome = (p: Pick<Piece, 'id' | 'slot'>) => { const b = BUILT.get(p.id); return b?.slot === p.slot ? b : undefined }
export const sameMetal = (p: Pick<Piece, 'id' | 'material' | 'model'>) => { const b = BUILT.get(p.id); return !!b && b.material.trim() === p.material && b.model === p.model }
