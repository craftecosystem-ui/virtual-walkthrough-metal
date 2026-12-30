/**
 * Where rooms, skins and works lie, asked for by their full address. The site's own address for them only sends the browser on to the same store (next.config.ts), and that way costs every file one more question to a host
 * that is slower for many visitors. The first question goes straight to the store; every further one goes by the site (again.ts, public/helpers/skin.js), so that a wrong address here costs one question and no picture.
 * The address is written into the build beside the redirects and from the same file, assets.json. Without it nothing changes.
 */
let told = ''; try { told = process.env.NEXT_PUBLIC_STORE ?? '' } catch { /* a page that no build has written into */ }

export interface Store { files: string; works: string }
/** The same names as the redirects: a room's file and a skin carry a hash, works lie all under one folder. /rooms/index.json is the site's own. */
const FILE = /^\/(rooms\/[^/]+|skins)\/[^/]+\.[0-9a-f]{8}\.[^./]+$/, WORK = /^\/pieces\/(.+)$/
export const straight = (at: Partial<Store>, here = '') => (url: string): string => {
  const p = here && url.startsWith(`${here}/`) ? url.slice(here.length) : url, work = WORK.exec(p)
  return work ? (at.works ? `${at.works}/${work[1]}` : url) : at.files && FILE.test(p) ? at.files + p : url
}
let at: Partial<Store> = {}; try { at = JSON.parse(told || '{}') as Partial<Store> } catch { /* as if there were none */ }
export const direct = straight(at, typeof location === 'undefined' ? '' : location.origin)
/** The store's host, for the page to join before it asks for anything. */
export const host = /^https?:\/\/[^/]+/.exec(at.files ?? '')?.[0]
