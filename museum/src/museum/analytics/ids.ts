export function secureRandomId(c: Partial<Crypto> | undefined = globalThis.crypto): string | null {
  try {
    if (typeof c?.randomUUID === 'function') return c.randomUUID()
    if (typeof c?.getRandomValues !== 'function') return null
    const bytes = new Uint8Array(16)
    c.getRandomValues(bytes)
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  } catch {
    return null
  }
}

let fallbackSeq = 0

export function newSessionId(c: Partial<Crypto> | undefined = globalThis.crypto): string {
  const id = secureRandomId(c)
  if (id) return id
  const micros = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000) : 0
  return `s-${Date.now().toString(36)}-${micros.toString(36)}-${(fallbackSeq++).toString(36)}`
}
