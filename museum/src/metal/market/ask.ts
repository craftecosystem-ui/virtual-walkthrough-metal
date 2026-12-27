import { openStation } from '../ui/session'
import type { Ware } from './wares'

let asked: string | null = null
/** One of the wares on the tables was chosen: the panel opens with that one. */
export function openWare(w: Ware) { asked = `drawn-${w}`; openStation('market') }
/** The listing the panel is to open with, told once. */
export const takeAsked = () => { const id = asked; asked = null; return id }
