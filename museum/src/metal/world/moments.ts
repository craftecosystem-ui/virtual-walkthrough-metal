import type { Pose } from './before'

export type MomentId = 'arrival' | 'whole' | 'up' | 'lamps' | 'dancer'
export interface Moment { id: MomentId; hour: 'day' | 'gold' | 'night'; at?: Pose }
export const MOMENTS: readonly Moment[] = [
  { id: 'arrival', hour: 'gold' },
  { id: 'whole', hour: 'gold', at: [0, 150, 0, 14, 0] },
  { id: 'up', hour: 'gold', at: [0, 7.4, 0, 62, 0.45] },
  { id: 'lamps', hour: 'gold', at: [0, 20.4, 0, 3, 56] },
  { id: 'dancer', hour: 'gold', at: [0, 9.8, 0, 18, 64.82] },
]
