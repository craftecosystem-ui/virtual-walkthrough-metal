/** What the bazaar opens with: the twelve shapes the museum drew itself. The prices are the museum's estimates and say so ("About"); none can be paid before a curator confirms it. */
import { market } from './said/en'
import type { Listing } from './types'
import { listingOf, WARE_IDS } from './wares'

export const seedListings = (): Listing[] => WARE_IDS.map((w) => listingOf(w, market[`ware.${w}`], market[`ware.${w}.line`]))
