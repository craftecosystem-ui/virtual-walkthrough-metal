import { useLayoutEffect, useState, type RefObject } from 'react'
import { waitsFor } from '../i18n/ahead'

/**
 * Whether the letters of the visitor's language are here. The opening page fits its lines to the window, and in the letters of the machine they are of another height, so letters that come late move the title
 * under the visitor's eyes. So its words stay unseen until their letters are here, for three seconds at the latest, while the mark, the logos and the bar are there from the first moment. The head of the page has asked for the letters long before (i18n/ahead.ts).
 * English shows at once: it is in the page as the server sends it.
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
