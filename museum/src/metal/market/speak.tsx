'use client'
/** Which language the bazaar speaks: English on its own pages, the visitor's inside the museum. */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useT, type Lang } from '../i18n'
import { SAID } from './said'
import { ENGLISH, sayIn, type MarketKey, type Say } from './words'

const Ctx = createContext<Say>(ENGLISH)
export const useWords = () => ({ w: useT(), g: useContext(Ctx) })
/** Nothing is shown until the words are there, so that no English flashes by; without them it speaks English. */
export function Speaks({ wait, children }: { wait: ReactNode; children: ReactNode }) {
  const { lang } = useT(), [own, setOwn] = useState<{ lang: Lang; say: Say } | null>(null)
  useEffect(() => {
    let on = true; const f = SAID[lang]; if (!f) return
    f().then((m) => sayIn(lang, m as Partial<Record<MarketKey, string>>), () => ENGLISH).then((say) => { if (on) setOwn({ lang, say }) })
    return () => { on = false }
  }, [lang])
  if (SAID[lang] && own?.lang !== lang) return wait
  return <Ctx value={SAID[lang] ? own!.say : ENGLISH}>{children}</Ctx>
}
