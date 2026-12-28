import { PIECES } from '../world/collection'
import { isShown } from './check'
import { FILM_STOPS } from './film'
import { dimsOf } from './fit'
import type { StoneContent, StonePiece } from './types'
import { arrived } from './waiting'

export const bundledPieces = (): StonePiece[] => PIECES.map((p): StonePiece => ({ ...p, kind: 'stone-piece', visible: true })).filter((p) => dimsOf(p))
export const missingModels = (): string[] => PIECES.filter((p) => !dimsOf(p)).map((p) => p.id)

export const bundledContent = (): StoneContent => ({ release: 0, source: 'bundled', publishedAt: null, pieces: bundledPieces().filter((p) => isShown(p) && arrived(p)), film: structuredClone(FILM_STOPS), opening: 'local', texts: null })
