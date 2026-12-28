/**
 * The founders' marks: twelve small signs hidden over the storeys of the Great Bell, for whoever goes looking. They were invented for
 * this museum and are no founder's own. Clues are in the words files as `mark.<id>`. No three.js in here.
 */
import { groundY, type ZoneId } from './plan'

type V3 = [x: number, y: number, z: number]
/** `room`: the room of the plan it belongs to. `n`: away from the floor or wall it lies on. `up`: the upper side of the sign. `lines` are strokes [x0, y0, x1, y1] in a square from -1 to 1, y up, at most six. `reach`: from how near it is found, where the wall leans away from whoever stands at its foot. */
export interface Mark { id: string; room: string; zone: ZoneId; at: V3; n: V3; up: V3; lines: number[][]; reach?: number }
/** The usual height of a sign on a wall over its floor, in metres, and half the width of a sign with its ring. */
export const HIGH = 1.35, WIDE = 0.28
/** From how near one has found it, measured on the floor. */
export const REACH = 1.5

const way = (deg: number): V3 => [Math.sin((deg * Math.PI) / 180), 0, -Math.cos((deg * Math.PI) / 180)]
/** Flat on the floor near `y`; `up` is the direction, clockwise from north, one looks in when one comes to it. */
const floor = (x: number, z: number, y: number, up: number): Pick<Mark, 'at' | 'n' | 'up'> => ({ at: [x, groundY(x, z, y), z], n: [0, 1, 0], up: way(up) })
/** On the wall, which looks towards `n` (clockwise from north) and leans back by `lean` degrees, as the side of a bowl does. */
const wall = (x: number, z: number, y: number, n: number, high = HIGH, lean = 0): Pick<Mark, 'at' | 'n' | 'up'> => { const w = way(n), c = Math.cos((lean * Math.PI) / 180), s = Math.sin((lean * Math.PI) / 180); return { at: [x, y + high, z], n: [w[0] * c, s, w[2] * c], up: [-w[0] * s, c, -w[2] * s] } }

export const MARKS: readonly Mark[] = [
  { id: 'start', room: 'start', zone: 'link', ...floor(0, 154.4, 0, 180), lines: [[-0.6, -0.1, 0, 0.5], [0, 0.5, 0.6, -0.1], [-0.6, -0.6, 0, 0], [0, 0, 0.6, -0.6]] },
  { id: 'hold', room: 'hold-west', zone: 'hold', ...floor(-54.3, -32, 0, 300), lines: [[-0.7, 0.2, -0.35, -0.5], [-0.35, -0.5, 0.35, -0.5], [0.35, -0.5, 0.7, 0.2], [-0.7, 0.2, 0.7, 0.2], [0, 0.2, 0, 0.7]] },
  { id: 'fire', room: 'fire-east', zone: 'fire', ...wall(17.64, -13.34, -9, 233, 1.5), lines: [[-0.6, -0.6, -0.2, 0.1], [-0.2, 0.1, 0.2, -0.3], [0.2, -0.3, 0.6, 0.6]] },
  { id: 'house', room: 'house-west', zone: 'house', ...wall(-21.38, -1.86, 8.6, 116), lines: [[-0.6, -0.6, -0.6, 0.1], [0.6, -0.6, 0.6, 0.1], [-0.6, 0.1, 0, 0.65], [0, 0.65, 0.6, 0.1]] },
  { id: 'market', room: 'market-west', zone: 'scales', ...floor(-12.65, -1.95, 15.4, 81), lines: [[-0.7, 0.4, 0.7, 0.4], [0, 0.4, 0, -0.6], [-0.7, 0.4, -0.7, -0.1], [0.7, 0.4, 0.7, -0.1], [-0.35, -0.6, 0.35, -0.6]] },
  { id: 'field', room: 'field-south', zone: 'treasury', ...wall(1.95, 29.24, 20.8, 356), lines: [[-0.7, -0.5, -0.2, 0.5], [-0.2, 0.5, 0.7, 0.5], [0.7, 0.5, 0.2, -0.5], [0.2, -0.5, -0.7, -0.5]] },
  { id: 'voice', room: 'voice-east', zone: 'struck', ...wall(16.94, 16.44, 29.8, 343), lines: [[-0.25, 0.5, 0.25, 0.5], [-0.45, 0.05, 0.45, 0.05], [-0.65, -0.4, 0.65, -0.4]] },
  { id: 'body', room: 'body-west', zone: 'mirror', ...floor(-6.6, -23.3, 40.4, 0), lines: [[-0.65, 0.5, -0.1, 0], [-0.1, 0, -0.65, -0.5], [0.65, 0.5, 0.1, 0], [0.1, 0, 0.65, -0.5]] },
  { id: 'sky', room: 'sky-east', zone: 'heavens', ...floor(11.4, 19.3, 46.4, 150), lines: [[0, 0.7, 0.45, 0.1], [0.45, 0.1, 0, -0.5], [0, -0.5, -0.45, 0.1], [-0.45, 0.1, 0, 0.7], [-0.6, -0.75, 0.6, -0.75]] },
  { id: 'lamp', room: 'lamp-east', zone: 'lamps', ...wall(19.45, -2.89, 56, 261, 0.72, 34), reach: 2.1, lines: [[0, -0.7, 0, 0.1], [-0.6, 0.1, 0.6, 0.1], [-0.35, 0.1, 0, 0.7], [0, 0.7, 0.35, 0.1]] },
  { id: 'crown', room: 'crown-north', zone: 'steps', ...floor(0, -14.9, 64.82, 180), lines: [[-0.7, -0.5, -0.25, -0.5], [-0.25, -0.5, -0.25, 0], [-0.25, 0, 0.25, 0], [0.25, 0, 0.25, 0.5], [0.25, 0.5, 0.7, 0.5]] },
  { id: 'bazaar', room: 'lip-west', zone: 'bazaar', ...floor(-2, -62.2, 15.4, 90), lines: [[-0.55, -0.55, 0.55, -0.55], [0.55, -0.55, 0.55, 0.55], [0.55, 0.55, -0.55, 0.55], [-0.55, 0.55, -0.55, -0.55], [-0.55, 0, 0.55, 0]] },
]
