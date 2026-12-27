/**
 * What the bazaar opens with: everyday vessels and tools in shapes drawn by the museum itself (forms.ts). None is a copy
 * of a work on show, and no maker is named, because there is none yet. Whether the workshop can make one, of which metal
 * and how large, it says when it is asked.
 */
import type { Category, Listing } from './types'

/**
 * Rupees. Only where like things were found on sale in India in December 2026, handmade and of ordinary size: brass lotas
 * 500 to 1,700; hammered pots 2,000 to 11,500; plates of bell metal with bowls 1,460 to 7,600; hammered tumblers of copper
 * about 690; bells of Kutch 400 to 1,100; jugs with a spout 1,300 to 9,600. The others have no price.
 */
export const WARES = {
  lota: { category: 'vessel', price: 1200 }, pot: { category: 'vessel', price: 4500 }, jug: { category: 'vessel', price: 2800 }, plate: { category: 'vessel', price: 5000 },
  tumbler: { category: 'vessel', price: 650 }, mortar: { category: 'vessel', price: 0 }, box: { category: 'gift', price: 0 }, lamp: { category: 'gift', price: 0 },
  bell: { category: 'gift', price: 700 }, weights: { category: 'gift', price: 0 }, ladle: { category: 'gift', price: 0 }, hook: { category: 'gift', price: 0 },
} as const satisfies Record<string, { category: Category; price: number }>
export type Ware = keyof typeof WARES
export const WARE_IDS = Object.keys(WARES) as Ware[]
/** A listing of a drawn shape is known by its id: `drawn-lota`. */
export const wareOf = (id: string): Ware | null => { const w = id.replace(/^drawn-/, ''); return w !== id && Object.hasOwn(WARES, w) ? (w as Ware) : null }
export const modelOf = (w: Ware) => ({ src: `drawn:${w}` })
export const drawnIn = (src: string): Ware | null => (src.startsWith('drawn:') ? wareOf(src.replace(':', '-')) : null)
export const listingOf = (w: Ware, title: string, description: string): Listing => ({
  id: `drawn-${w}`, title, description, category: WARES[w].category, photos: [], material: '', size: '', confirmed: false, availability: 'ask', leadTime: '', ...(WARES[w].price ? { price: { minor: WARES[w].price * 100, currency: 'INR' as const }, guide: true } : {}),
})
