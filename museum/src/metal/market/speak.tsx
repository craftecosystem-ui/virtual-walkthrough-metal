'use client'
/** Which language the bazaar speaks: that of the address on its own pages, the visitor's inside the museum. */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useT, type Lang, type Tongue } from '../i18n'
import { ENGLISH as MUSEUM, tongue } from '../i18n/core'
import { SAID } from './said'
import { ENGLISH, sayIn, type MarketKey, type Say } from './words'

const Ctx = createContext<Say>(ENGLISH)
const Lent = createContext<Tongue | null>(null)
export const useWords = () => { const w = useT(); return { w: useContext(Lent) ?? w, g: useContext(Ctx) } }
export interface Speech { lang: Lang; own: Partial<Record<MarketKey, string>> | null; /** of the museum's words the few that the parts use */ lent: Record<string, string> }
/** The words come with the page, so that it is in the right language from the first letter. */
export function Spoken({ lang, own, lent, children }: Speech & { children: ReactNode }) {
  const w = useMemo(() => tongue(lang, { ...MUSEUM, text: { ...MUSEUM.text, ...lent } }), [lang, lent]), g = useMemo(() => sayIn(lang, own), [lang, own])
  return <Lent value={w}><Ctx value={g}>{children}</Ctx></Lent>
}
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
