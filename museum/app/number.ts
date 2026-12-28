/** The one place where the works are counted: the home page and the guide name these numbers in every language, and scripts/deploy/standing.ts compares them with every packing. Nobody types them. */
import { NATURE } from '../src/metal/world/collection'

export interface Counted { /** works made by people */ works: number; /** ore, native metal and meteorites */ nature: number }
/** Of the works that stand in open rooms. */
export function counted(list: readonly { id: string }[]): Counted { const nature = list.filter((p) => NATURE.includes(p.id)).length; return { works: list.length - nature, nature } }
