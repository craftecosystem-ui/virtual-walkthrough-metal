/** Beside the ribs some strips of the coarsest form of the Bell's outer walls are black. The film begins at 253 m from the farthest of them that it sees, so they keep their middle form that far. To be taken out when the hull has a new coarsest form. */
export const WALLS_FROM = 260
export const wallsFrom = (room: string, cell: string, from: number[]): number[] => (room === 'outside' && /^wall-\d+$/.test(cell) && from.length > 1 ? [...from.slice(0, -1), Math.max(WALLS_FROM, from[from.length - 1])] : from)
