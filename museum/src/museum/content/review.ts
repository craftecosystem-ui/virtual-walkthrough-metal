import { SITE } from '../../site'

export const CRAFTS_CONFIRMED = false

export function reviewMode(): boolean {
  if ((SITE.id as string) !== 'clay' || typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).has('review')
  } catch {
    return false
  }
}

export function traditionsVisible(): boolean {
  return CRAFTS_CONFIRMED || reviewMode()
}
