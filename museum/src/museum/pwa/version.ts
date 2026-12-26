const SCRIPT = /<script\b[^>]*?\bsrc="([^"]+)"/g
const nameOf = (src: string) => src.replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '')

export function sameRelease(html: string, scripts: Iterable<string>): boolean {
  const sent = [...html.matchAll(SCRIPT)].map((m) => nameOf(m[1])).filter((n) => n.includes('/_next/static/')), here = new Set([...scripts].map(nameOf))
  return sent.every((n) => here.has(n))
}

export async function pageIsOld(page: string): Promise<boolean> {
  try {
    const res = await fetch(page, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
    return res.ok && !res.redirected && !sameRelease(await res.text(), Array.from(document.scripts, (s) => s.src))
  } catch { return false }
}
