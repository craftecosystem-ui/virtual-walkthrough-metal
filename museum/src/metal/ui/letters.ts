import { useLayoutEffect, useState, type RefObject } from 'react'

/** After so long the page shows itself in whatever letters the machine has, ms from the first wait for that language. */
export const LATEST = 3000
const since = new Map<string, number>()
/** How long is still waited for the letters of a language. */
export const waitsFor = (lang: string, now: number, first = since) => { if (!first.has(lang)) first.set(lang, now); return Math.max(0, first.get(lang)! + LATEST - now) }
/**
 * Whether the letters of the visitor's language are here. The opening page fits its lines to the window, and in the letters of the machine they are of another height: when the true ones came after
 * half a minute on a busy line, the title moved by 78 pixels under the visitor's eyes. So its words stay unseen until their letters are here, for three seconds at the latest, while the mark, the logos and the bar are there from the first moment. The head of the page has asked for the letters long before (i18n/ahead.ts).
 * English shows at once: it is in the page as the server sends it, in letters measured to those it stands in for.
 */
export function useLetters(lang: string, inner: RefObject<HTMLElement | null>): boolean {
  const [here, set] = useState('en')
  useLayoutEffect(() => {
    if (lang === 'en') return
    let on = true; const done = () => { if (on) set(lang) }, k = setTimeout(done, waitsFor(lang, performance.now()))
    inner.current?.getBoundingClientRect(); void document.fonts.ready.then(done, done)
    return () => { on = false; clearTimeout(k) }
  }, [lang, inner])
  return lang === 'en' || here === lang
}
