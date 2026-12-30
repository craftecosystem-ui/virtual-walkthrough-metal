/** Where a round button stood: its middle and its half width, in points of the window. */
export interface Round { x: number; y: number; r: number }
/** Whether a press at this point meant the button that stood there. */
export const within = (b: Round | null, x: number, y: number) => !!b && Math.hypot(x - b.x, y - b.y) <= b.r
