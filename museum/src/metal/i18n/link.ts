import { isLang } from './core'
/** The way to a place of this site in the language the address asked for. Where it asked for none a link stays as it is, and the museum opens in the language it remembers. */
export const linkIn = (q: unknown) => (href: string) => { if (!isLang(q) || !href.startsWith('/')) return href; const [path, hash] = href.split('#'); return `${path}${path.includes('?') ? '&' : '?'}lang=${q}${hash ? `#${hash}` : ''}` }
