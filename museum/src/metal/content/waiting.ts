import list from './waiting.json'

/** Works of the collection that this release holds no file of. They are not shown, and nobody asks for their files. The list is written before every build, from the works that are packed (scripts/deploy/pieces.mjs). */
export const WAITING: ReadonlySet<string> = new Set(list as string[])
export const arrived = (p: { id: string }, waiting: ReadonlySet<string> = WAITING) => !waiting.has(p.id)
