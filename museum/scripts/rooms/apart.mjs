/** Whether each lamp of a room has a highlight of its own on metal. Every room whose bake tells its lamps (`beams`) has it, unless its room.json says `"apart": false`: added up to one gleam the metal looks flat, less than half as bright as its maker drew it. */
export const isApart = (room) => room.apart !== false && !!room.beams?.length
