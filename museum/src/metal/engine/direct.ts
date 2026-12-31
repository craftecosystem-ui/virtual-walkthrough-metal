/**
 * Where the museum's large files are asked for: at its store behind a CDN, by their full address, and not sent on by the site. The site's own host is slower for many visitors, and sending on costs every file one more question to it.
 * Two homes for every file. The first is the store: `near` holds the shapes of the rooms packed for the way, and the clouds, the film, the sounds as the site has them; `files` and `works` hold the rooms, skins and works as they are.
 * The second is the site: its own copy, or, for what does not lie in it, a way through it to the same store (/through, next.config.ts), for a visitor whose line does not reach the CDN.
 * The addresses are written into the build (assets.json, next.config.ts) and name exactly the files of this build. Without them everything is asked for at the site, as ever.
 */
let told = ''; try { told = process.env.NEXT_PUBLIC_STORE ?? '' } catch { /* a page that no build has written into */ }

export interface Store { files: string; works: string; near?: string }
export interface First { url: string; /** Packed for the way, which the browser does not say of another host's file: its length on the line is not its length here. */ packed: boolean }
/** So long nothing is asked of a store that did not answer, in milliseconds. */
export const REST = 300000
/** Without a byte of any download for so long the store is asked for a sign of life; nothing is broken off for it. */
export const PATIENCE = 3000
/** So long that sign may take. Only if it does not come either, and no byte of any file meanwhile, the store counts as gone. */
export const SIGN = 8000
/** A single file of which nothing comes for so long is asked for at the site instead, but only if the store has sent no byte of any other file for as long. On a slow line one may stand behind the others for minutes. */
export const STUCK = 45000
/** The same names as the redirects: a room's file and a skin carry a hash, works lie all under one folder. /rooms/index.json and every other list are the site's own. */
const FILE = /^\/(rooms\/[^/]+|skins)\/[^/]+\.[0-9a-f]{8}\.[^./]+$/, WORK = /^\/pieces\/(.+)$/, SHAPE = /^\/rooms\/.+\.glb$/
/** What of the site's own files lies in `near` as well: scripts/deploy/near.mjs sends exactly these. */
export const OWN = /^\/(world|film|sound)\/.+\.(ktx2|bin|jpg|png|webp|mp3)$/

/** The film of the opening page, and the table of the market, which the build renames. */
const FILMS = /^\/brand\/landing\/hero\.(webm|mp4)$/, TABLE = /^\/_next\/static\/.*\/table\b[^/]*\.bin$/

export class Homes {
  private until = -Infinity
  private alive = -Infinity
  private byte = -Infinity
  /** Told when the store is left alone, for those that wait for it elsewhere. */
  readonly left = new Set<() => void>()
  private asking: Promise<void> | null = null
  constructor(private at: Partial<Store>, private here = typeof location === 'undefined' ? '' : location.origin, private now: () => number = () => performance.now(), private get: (url: string, o: RequestInit) => Promise<Response> = (u, o) => fetch(u, o), private sign = SIGN) {}
  private own(url: string) { return this.here && url.startsWith(`${this.here}/`) ? url.slice(this.here.length) : url }
  /** The store's address of a file, or nothing if it lies only here. `bit`: only a part of it is wanted, and of what is packed there are no parts. */
  of(url: string, bit = false): First | null {
    const p = this.own(url), { files, works, near } = this.at, work = WORK.exec(p)
    if (work) return works ? { url: `${works}/${work[1]}`, packed: false } : null
    if (FILE.test(p)) return near && !bit && SHAPE.test(p) ? { url: near + p, packed: true } : files ? { url: files + p, packed: false } : null
    const bare = p.split('?')[0]; return !near ? null : OWN.test(bare) || FILMS.test(bare) ? { url: near + bare, packed: true } : TABLE.test(bare) ? { url: `${near}/market/table.bin`, packed: true } : null
  }
  /** Where to ask first, unless the store is to be left alone. */
  first(url: string, bit = false): First | null { return this.now() < this.until ? null : this.of(url, bit) }
  /** The site's address of the same file. */
  second(url: string): string {
    const p = this.own(url), work = WORK.exec(p), set = /\/([^/]+)$/.exec(this.at.works ?? '')?.[1]
    return work ? (set ? `/through/works/${set}/${work[1]}` : url) : this.at.files && FILE.test(p) ? `/through/files${p}` : url
  }
  /** Bytes of some file have just come from there. */
  heard() { this.alive = this.byte = this.now() }
  /** Whether a file that has stood still for `still` ms is stuck there. A sign of life is no byte: while the store answers but sends nothing at all, a file may hang. */
  stuck(still: number, most = STUCK) { return Math.min(still, this.now() - this.byte) >= most }
  /** A file could not be had there, or nothing has come for a while. On a slow line one may stand behind the others for long, so this alone proves nothing: the store is gone only if a question for almost nothing is not answered either. */
  doubt(): Promise<void> {
    const t = this.now(); if (t < this.until || t - this.alive < PATIENCE) return Promise.resolve()
    return (this.asking ??= this.answers().then((yes) => { if (yes || this.alive > t) { this.alive = this.now(); return } this.until = this.now() + REST; for (const f of [...this.left]) f() }).finally(() => { this.asking = null }))
  }
  /** Any answer will do, but for one that says the store itself is broken. Only the time counts in which the page could listen. */
  private async answers(): Promise<boolean> {
    const root = this.at.near ?? this.at.files ?? this.at.works; if (!root) return false
    const stop = new AbortController(); let bell: ReturnType<typeof setTimeout> | undefined
    const over = new Promise<boolean>((ok) => { const beat = this.sign / 8; let left = 8; const tick = () => { if (--left <= 0) ok(false); else bell = setTimeout(tick, beat) }; bell = setTimeout(tick, beat) })
    try { return await Promise.race([this.get(`${root}/complete.json`, { method: 'HEAD', cache: 'no-store', ...(this.at.near ? {} : { mode: 'no-cors' as const }), signal: stop.signal, priority: 'high' }).then((r) => r.status < 500, () => false), over]) } finally { clearTimeout(bell); stop.abort() }
  }
}
let at: Partial<Store> = {}; try { at = JSON.parse(told || '{}') as Partial<Store> } catch { /* as if there were none */ }
export const homes = new Homes(at)
/** The store's host, for the page to join before it asks for anything. */
export const host = /^https?:\/\/[^/]+/.exec(at.files ?? '')?.[0]
