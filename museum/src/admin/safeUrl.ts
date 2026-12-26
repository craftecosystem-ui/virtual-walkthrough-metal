export type UrlUse = 'image' | 'video' | 'audio' | 'link'

const DATA_IMAGE = /^data:image\/(?:png|jpeg|gif|webp|avif)(?:;[a-z0-9=._+-]+)*,/i

function base(): string {
  return typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? location.href : 'http://localhost/'
}

export function safeUrl(raw: unknown, use: UrlUse, baseUrl: string = base()): string | undefined {
  if (typeof raw !== 'string') return undefined
  const value = raw.trim()
  if (!value) return undefined
  let url: URL
  try {
    url = new URL(value, baseUrl)
  } catch {
    return undefined
  }
  const href = url.href
  switch (url.protocol) {
    case 'http:':
    case 'https:':
      return href
    case 'blob:':
      return use === 'link' ? undefined : href
    case 'data:':
      return use === 'image' && DATA_IMAGE.test(href) ? href : undefined
    default:
      return undefined
  }
}
