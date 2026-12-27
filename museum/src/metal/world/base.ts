export type Vec3 = [number, number, number]
export type ZoneId =
  | 'link' | 'chain' | 'cymbals' | 'round' | 'copper' | 'bronze' | 'brass' | 'thread' | 'iron' | 'bidri' | 'silver' | 'gold' | 'gong' | 'treasury' | 'drawers' | 'lamps' | 'images' | 'steps' | 'dancer'
  | 'table' | 'house' | 'counter' | 'scales' | 'blade' | 'shield' | 'struck' | 'blown' | 'necklace' | 'mirror' | 'heavens' | 'hours' | 'fire' | 'ironworks' | 'carillon' | 'bazaar' | 'hold'

export const NAMES: Record<ZoneId, string> = {
  link: 'The Last Link', chain: 'The Chain', cymbals: 'The Cymbals', round: 'The Round', copper: 'The Copper Bell', bronze: 'The Bronze Bell', brass: 'The Brass Bell', thread: 'The Thread Bell', iron: 'The Iron Bell', bidri: 'The Bidri Bell', silver: 'The Silver Bell', gold: 'The Gold Bell',
  gong: 'The Gong', treasury: 'The Treasury', drawers: 'The Drawers', lamps: 'The Lamps', images: 'The Images', steps: 'The Last Steps', dancer: 'The Dancer',
  table: 'The Table', house: 'The House', counter: 'The Counter', scales: 'The Scales', blade: 'The Blade', shield: 'The Shield', struck: 'The Struck', blown: 'The Blown', necklace: 'The Necklace', mirror: 'The Mirror', heavens: 'The Heavens', hours: 'The Hours', fire: 'The Fire', ironworks: 'The Ironworks', carillon: 'The Carillon', bazaar: 'The Bazaar', hold: 'The Hold',
}
const BY_NAME = new Map(Object.entries(NAMES).map(([id, name]) => [name, id as ZoneId]))
export const zoneNamed = (name: string): ZoneId => { const z = BY_NAME.get(name); if (!z) throw new Error(`The plan has a room called “${name}”, which base.ts does not know`); return z }
