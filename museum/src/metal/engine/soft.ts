/** Walls beside whose own small lamps the stored light rises to many times the light of the room. What a rough skin mirrors stops at three times that light, and there the glow ended in flat pale discs with a hard edge; what the lamps show besides is reckoned in cells and drew dark wedges between them. On these walls the glow goes on rising, slower and slower, and their lamps are taken from the stored light alone, which holds them already. The same on every step of quality. */
const SOFT: Readonly<Record<string, readonly string[]>> = { 'sky-up-west': ['stair-sky-wall'], 'sky-up-east': ['stair-sky-wall-east'] }
export const softOf = (room: string, skin: string) => !!SOFT[room]?.includes(skin.split('@')[0])
/** From where on, and how soon, it rises slower. */
export const SLOWS = 1.2

/** The two small lamps on the posts of the gate at the Mouth stand close over strong lamps in the floor and right under their own flames; their brass was so bright of it that it stood there white. Within the first number of metres round a post, and above its cap, the brass gives back less: of the lamps' highlights, of the stored light in what it mirrors, and of the flame upon it. The flame, its glow and its light on the post stay. */
export const POSTS = { room: 'round', skins: ['kansa', 'cast'], x: 1.318, z: 10.886, wide: 0.16, above: 0.9, lamps: 0.25, mirrors: 1.5, flame: 0.3 } as const
export const postOf = (room: string, skin: string) => room.replace(/-far$/, '') === POSTS.room && (POSTS.skins as readonly string[]).includes(skin.split('@')[0])
