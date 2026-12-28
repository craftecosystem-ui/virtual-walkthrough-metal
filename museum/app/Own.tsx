'use client'
/** For the pages that cannot see their address on the server, such as a missing one: they turn to the visitor's language once they are open. */
import { useEffect, useState } from 'react'
import { langInLink, speakIn, useT, type Lang } from '../src/metal/i18n'
import { linkIn } from '../src/metal/i18n/link'
import { IN_ENGLISH, pagesIn, type PageWords } from '../src/metal/i18n/pages'
import { getPrefs } from '../src/metal/ui/prefs'
import type { Framed } from './Frame'

export function useOwn(): Framed {
  const w = useT(), [own, setOwn] = useState<{ lang: Lang; p: PageWords }>({ lang: 'en', p: IN_ENGLISH })
  useEffect(() => { const lang = langInLink() ?? getPrefs().lang; void Promise.all([speakIn(lang), pagesIn(lang)]).then(([ok, p]) => { if (ok) setOwn({ lang, p }) }).catch(() => {}) }, [])
  return { w, p: own.lang === w.lang ? own.p : IN_ENGLISH, to: linkIn(w.lang === 'en' ? null : w.lang) }
}
