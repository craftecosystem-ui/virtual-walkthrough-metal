import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import { SITE } from '../site'

export interface SiteInfo {
  id: string
  defaultExhibitionId: string
  defaultExhibitionTitle: string
  defaultExhibitionSubtitle: string
  liveRoom: string
  metaPrefix: string
}

const store = new AsyncLocalStorage<SiteInfo>()

export const currentSite = (): SiteInfo => store.getStore() ?? SITE

export const siteId = (): string => currentSite().id

export const metaKey = (key: string): string => currentSite().metaPrefix + key

export function runAsSite<T>(site: SiteInfo, fn: () => T): T {
  return store.run(site, fn)
}
