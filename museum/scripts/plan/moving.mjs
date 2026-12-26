import fs from 'node:fs'

/** Rooms whose works get new places: what a plan says of their stands is out of date until the room's own new list is here. Take a room off `moving.json` when that list has been taken in. */
export const MOVING = JSON.parse(fs.readFileSync(new URL('moving.json', import.meta.url), 'utf8'))
/** A room of the list is a bell by its name, or a whole storey by its level. */
export const oldPlaces = (stands, moving = MOVING) => moving.map((r) => [r, stands.filter((s) => s.room === r || s.level === r).length]).filter(([, n]) => n).map(([r, n]) => `OLD PLACES: ${n} stands of ${r} come from a plan that is out of date for this room`)
