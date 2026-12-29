/** Walls beside whose own small lamps the stored light rises to many times the light of the room. What a rough skin mirrors stops at three times that light, and there the glow ended in flat pale discs with a hard edge; what the lamps show besides is reckoned in cells and drew dark wedges between them. On these walls the glow goes on rising, slower and slower, and their lamps are taken from the stored light alone, which holds them already. The same on every step of quality. */
const SOFT: Readonly<Record<string, readonly string[]>> = { 'sky-up-west': ['stair-sky-wall'], 'sky-up-east': ['stair-sky-wall-east'] }
export const softOf = (room: string, skin: string) => !!SOFT[room]?.includes(skin.split('@')[0])
/** From where on, and how soon, it rises slower. */
export const SLOWS = 1.2
