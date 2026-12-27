'use client'
import './WorkLabel.css'
import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { bcp47, ENGLISH, tongue, type Lang, type Tongue } from '../i18n/core'
import { bookIn, type Book } from '../i18n/labels'
import { languageOf } from '../i18n/languages'
import type { Piece } from '../world/collection'
import type { Machine } from '../world/machines'
import { LabelText, OursLabel } from './LabelText'

const books = new Map<Lang, Promise<Book>>(), read = new Map<Lang, Book>()
export function openBook(l: Lang): Promise<Book> {
  let b = books.get(l)
  if (!b) { b = bookIn(l); books.set(l, b); b.then((k) => read.set(l, k), () => books.delete(l)) }
  return b
}
function useBook(l: Lang): Book | null {
  const [, turn] = useState(0)
  useEffect(() => { let on = true; if (!read.has(l)) openBook(l).then(() => { if (on) turn((n) => n + 1) }, () => { }); return () => { on = false } }, [l])
  return read.get(l) ?? null
}
const HOME = tongue('en', ENGLISH)
/** Whether a label owes the visitor the line that its words are a first translation: the language is marked so, and some of this label is in it. */
export const isRough = (w: Tongue, book: Book | null, id: string) => !!languageOf(w.lang).rough && w.draft && Object.values(book?.work(id) ?? {}).some((s) => s.lang === w.lang)
/** The label in the visitor's language; where that is a first translation, with a line that says so and the English one press away. */
function Label({ id, children }: { id: string; children: (book: Book | null, w: Tongue) => ReactNode }) {
  const w = useT(), book = useBook(w.lang), en = useBook('en'), [plain, setPlain] = useState(false)
  if (!isRough(w, book, id)) return children(book, w)
  return (
    <>
      <p className="st-hint st-rough">{w.t('lang.draft')} <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" lang="en" aria-pressed={plain} onClick={() => setPlain(!plain)}>{languageOf('en').native}</button></p>
      {plain && en ? <div className="st-plain" lang={bcp47('en')} dir="ltr">{children(en, HOME)}</div> : children(book, w)}
    </>
  )
}
export const WorkLabel = ({ piece }: { piece: Piece }) => <Label id={piece.id}>{(book, w) => <LabelText piece={piece} book={book} w={w} />}</Label>
export const OursText = ({ m }: { m: Machine }) => <Label id={m.id}>{(book, w) => <OursLabel m={m} book={book} w={w} />}</Label>
