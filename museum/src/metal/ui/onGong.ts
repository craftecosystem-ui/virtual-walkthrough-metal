import { FLOORS, THE_GONG } from '../world/plan'

/** Whether somebody rides on the gong or could. Docked under the Crown it lies a good metre below the closed floor there: who stands on that floor is near it, but struck from there it would leave without him. */
export const onGong = (p: { x: number; y: number; z: number }) => p.y < FLOORS.crown - 0.3 && THE_GONG.aboard(p)
