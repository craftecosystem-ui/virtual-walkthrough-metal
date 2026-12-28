/** Works that are shown in their room and nowhere else: no card of the home page, no picture that is made to be shared, no film, no close stop of a guided walk and no game draws them. The visitor in the room sees them like every other work, and they are in the photographs he takes there: an empty stand would look like a fault. */
export const ROOM_ONLY: readonly string[] = ['5228e610', '7d0cb80a', '861fbe90', '54b83c3d'] // the Vicarello goblet, silver-11; in the Hold a Matisse, a Mapuche mask that is treated as sacred, and a face from a memorial hall
/** Its enlargement and its twin on a second stand count as the work itself. */
export const roomOnly = (id: string) => ROOM_ONLY.includes(id.replace(/[~*]+$/, ''))
