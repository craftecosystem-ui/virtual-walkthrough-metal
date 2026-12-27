'use client'
/** The words of this game in the visitor's language; a line that is missing there is shown in English. */
import { useEffect, useMemo, useState } from 'react'
import { useT } from '../../i18n'
import { CHASE_WORDS, type ChaseKey } from './words'

type Said = typeof import('./said').SAID
export function useSay() {
  const { lang } = useT(), [said, set] = useState<Said | null>(null)
  useEffect(() => { let on = true; if (lang !== 'en') import('./said').then((m) => { if (on) set(m.SAID) }, () => {}); return () => { on = false } }, [lang])
  return useMemo(() => { const own = lang === 'en' ? undefined : said?.[lang]; return (k: ChaseKey): string => own?.[k] ?? CHASE_WORDS[k] }, [lang, said])
}
