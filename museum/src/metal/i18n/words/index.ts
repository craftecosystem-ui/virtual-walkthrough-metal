/** The languages whose words are all here, each in a file of its own. Written by scripts/languages/take.mts. */
import type { AltLang } from '../languages'
import type { Words } from '../core'

export interface Given { text: Words['text']; rooms: Words['rooms']; stations: Words['stations']; film: Words['film']; /** the fixed words of the labels */ words: Record<string, string> }
export const MORE: Partial<Record<AltLang, () => Promise<Given>>> = {
}
