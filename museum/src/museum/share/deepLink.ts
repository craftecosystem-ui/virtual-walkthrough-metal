import type { SelectionKind } from '../state/store'

export type LinkKind = SelectionKind | 'zone'
export const LINK_KINDS: LinkKind[] = ['artwork', 'object', 'exhibit', 'zone', 'infographic', 'video']

export interface DeepLink {
  kind: LinkKind
  id: string
}

export const isLinkKind = (k: unknown): k is LinkKind => typeof k === 'string' && (LINK_KINDS as string[]).includes(k)

export function galleryUrl(origin?: string): string {
  const o = origin ?? (typeof location !== 'undefined' ? location.origin : '')
  return `${o}/gallery`
}

export function deepLinkUrl(kind: LinkKind, id: string, origin?: string): string {
  return `${galleryUrl(origin)}#${kind}=${encodeURIComponent(id)}`
}

export function parseDeepLink(hash: string): DeepLink | null {
  const h = hash.replace(/^#\/?/, '')
  if (!h) return null
  for (const part of h.split('&')) {
    const i = part.indexOf('=')
    if (i < 1) continue
    const k = decodeURIComponent(part.slice(0, i))
    const v = decodeURIComponent(part.slice(i + 1)).trim()
    if (isLinkKind(k) && v && v.length <= 200) return { kind: k, id: v }
  }
  return null
}

export const qrLabelPath = (kind: LinkKind, id: string) => `/qr/${kind}/${encodeURIComponent(id)}`

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    ta.style.pointerEvents = 'none'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}
