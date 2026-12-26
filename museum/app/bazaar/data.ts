import 'server-only'
import { cache } from 'react'
import { services } from '../../src/server/services'
import { publicListings } from '../../src/server/handlers/market'
import type { PublicListing } from '../../src/metal/market/types'

export const shelves = cache(async (): Promise<PublicListing[] | null> => {
  try { return await publicListings((await services()).db) } catch (e) { console.warn('[bazaar] the listings could not be read:', (e as Error).message); return null }
})
