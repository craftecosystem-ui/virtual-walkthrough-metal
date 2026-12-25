import { useEffect, useState } from 'react'
import { useT } from '../../i18n'
import { fill, type Lang, type Vars } from '../../i18n/core'
import en from '../games.en.json'
export type Word = keyof typeof en
export type Say = (k: Word, vars?: Vars) => string
type Others = Partial<Record<Lang, () => Promise<{ default: Partial<Record<Word, string>> }>>>
const OTHERS: Others = {}
export const speak = (lang: Lang, words: Partial<Record<Word, string>>): Say => (k, vars) => fill(words[k] ?? en[k], vars, lang)
export function useWords(): { say: Say; lang: Lang } {
  const { lang } = useT(), [got, set] = useState<{ lang: Lang; words: Partial<Record<Word, string>> }>({ lang: 'en', words: en })
  useEffect(() => { let on = true; void OTHERS[lang]?.().then((m) => { if (on) set({ lang, words: m.default }) }).catch(() => {}); return () => { on = false } }, [lang])
  const mine = got.lang === lang ? got : { lang: 'en' as Lang, words: en }
  return { say: speak(mine.lang, mine.words), lang: mine.lang }
}
