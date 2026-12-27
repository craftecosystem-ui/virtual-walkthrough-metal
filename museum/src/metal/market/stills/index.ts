/** The wares photographed on the bazaar's own turntable (make.mjs). */
import type { Ware } from '../wares'
import bell from './bell.webp'
import box from './box.webp'
import hook from './hook.webp'
import jug from './jug.webp'
import ladle from './ladle.webp'
import lamp from './lamp.webp'
import lota from './lota.webp'
import mortar from './mortar.webp'
import plate from './plate.webp'
import pot from './pot.webp'
import tumbler from './tumbler.webp'
import weights from './weights.webp'

export const STILLS: Record<Ware, { src: string; width: number; height: number }> = { bell, box, hook, jug, ladle, lamp, lota, mortar, plate, pot, tumbler, weights }
