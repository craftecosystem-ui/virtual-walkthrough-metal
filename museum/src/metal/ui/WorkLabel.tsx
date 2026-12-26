'use client'
import './WorkLabel.css'
import { useEffect, useState } from 'react'
import { useT } from '../i18n'
import type { Lang } from '../i18n/core'
import { bookIn, type Book } from '../i18n/labels'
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
export function WorkLabel({ piece }: { piece: Piece }) {
  const w = useT(), book = useBook(w.lang)
  return <LabelText piece={piece} book={book} w={w} />
}
export function OursText({ m }: { m: Machine }) {
  const w = useT(), book = useBook(w.lang)
  return <OursLabel m={m} book={book} w={w} />
}
