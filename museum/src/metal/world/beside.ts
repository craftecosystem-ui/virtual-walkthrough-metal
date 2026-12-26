import type { Beside } from './cases'
import list from './beside.json'

/** What stands in the cases beside the works: enlargements and low steps. Nothing here is a work. */
export const BESIDE = list as unknown as Beside
export const besideAt = (stand: string, all: Beside = BESIDE): Beside => ({ enlarged: all.enlarged.filter((e) => e.stand === stand), steps: all.steps.filter((s) => s.stand === stand) })
/** The words on the enlargement of a work, if it has one. They are shown as they were written. */
export const enlargedSays = (id: string, all: Beside = BESIDE) => all.enlarged.find((e) => e.of === id)?.label ?? null
