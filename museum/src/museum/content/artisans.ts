export interface Artisan {
  id: string
  name: string
  cluster: string
  craft: string
  bio: string
  portrait: string
  contact: string
  website: string
  shopUrl: string
  commissionUrl: string
  verified: boolean
  placeholder: boolean
  sort?: number
}

const placeholder = (id: string, n: number): Artisan => ({
  id,
  name: `Maker profile ${n}`,
  cluster: '',
  craft: 'Clay',
  bio: '',
  portrait: '',
  contact: '',
  website: '',
  shopUrl: '',
  commissionUrl: '',
  verified: false,
  placeholder: true,
  sort: n,
})

export const ARTISANS: Artisan[] = [placeholder('clay-maker-placeholder-a', 1), placeholder('clay-maker-placeholder-b', 2), placeholder('clay-maker-placeholder-c', 3)]

export const SEED_ARTISAN_LINKS: Record<string, Record<string, string>> = {
  artworks: {
    'clay-a-01': 'clay-maker-placeholder-a',
    'clay-a-02': 'clay-maker-placeholder-a',
    'clay-b-01': 'clay-maker-placeholder-b',
    'clay-b-02': 'clay-maker-placeholder-b',
  },
}

export const findArtisan = (id: string | undefined) => (id ? ARTISANS.find((a) => a.id === id) : undefined)

export const findPublicArtisan = (id: string | undefined) => {
  const a = findArtisan(id)
  return a && !a.placeholder ? a : undefined
}

export function resolveHref(label: string, href: string | undefined, artisanId: string | undefined): string | undefined {
  const maker = findPublicArtisan(artisanId)
  if (maker) {
    if (/visit the maker/i.test(label)) return safeUrl(maker.website) ?? href
    if (/^buy/i.test(label)) return safeUrl(maker.shopUrl) ?? href
  }
  if (!href) return undefined
  const makerPage = /^\/makers\/([^/?#]+)/.exec(href)
  if (makerPage && !findPublicArtisan(decodeURIComponent(makerPage[1]))) return undefined
  return href.startsWith('/') && !href.startsWith('//') ? href : safeUrl(href)
}

export const safeUrl = (u: string | undefined) => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined)
