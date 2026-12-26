import { Fragment, type ReactNode } from 'react'
import { fill, type Tongue } from '../i18n/core'
import type { Book, Field, Said } from '../i18n/labels'
import type { Piece } from '../world/collection'
import type { Machine } from '../world/machines'
import { enlargedSays } from '../world/beside'
import { scaleNote } from './content'

const host = (link: string) => { try { return new URL(link).hostname.replace(/^www\./, '') } catch { return '' } }
/** Where a label has no words in the visitor's language yet, one line in that language says that they follow. */
const Follows = ({ of, w }: { of: Said | undefined; w: Tongue }) => (w.lang !== 'en' && of?.lang === 'en' ? <p className="st-hint st-follows">{w.t('lang.follows')}</p> : null)
export const Say = ({ of }: { of: Said }) => <span lang={of.lang}>{of.s}</span>

/** One label for a whole case: its title and words, then a line for each work in it; the one that was chosen is marked. */
function Case({ stand, id, book, H }: { stand: string; id: string; book: Book; H: 'h3' | 'h4' }) {
  const all = book.work(stand); if (!all?.title) return null
  return (
    <section className="st-said st-case"><H lang={all.title.lang}>{all.title.s}</H>
      {all.making && <p lang={all.making.lang}>{all.making.s}</p>}{all.text && <p lang={all.text.lang}>{all.text.s}</p>}
      <ul>{book.inCase(stand).map((k) => { const q = book.work(k)!; return <li key={k} aria-current={k === id || undefined}>{q.title && <b lang={q.title.lang}>{q.title.s}</b>} {q.text && <Say of={q.text} />}</li> })}</ul></section>
  )
}

/** The words that belong to the enlargement behind the work, exactly as they were written. */
const Larger = ({ id }: { id: string }) => { const s = enlargedSays(id); return s ? <p className="st-hint" lang="en">{s}</p> : null }

export function LabelText({ piece: p, book, w, head: H = 'h3' }: { piece: Piece; book: Book | null; w: Tongue; head?: 'h3' | 'h4' }) {
  const { t } = w, own = w.work(p), said = book?.work(p.id), known = book?.facts(p.id)
  if (!book || !said || !known) {
    const facts = ([['work.place', own.place], ['work.date', own.date], ['work.stone', own.material]] as const).filter((f) => f[1])
    return (
      <>
        {p.text && <p className="ui-info__text" lang={w.reads(p.text)}>{own.text}</p>}
        {facts.length > 0 && <dl className="ui-info__facts">{facts.map(([k, v]) => <Fragment key={k}><dt>{t(k)}</dt><dd>{v}</dd></Fragment>)}</dl>}
        <p className="st-hint">{scaleNote(p, w)}</p>
        <Larger id={p.id} />
      </>
    )
  }
  const word = (k: string) => <Say of={book.word(k)} />, ours = p.text === book.body(p.id), shared = ours && known.case && book.work(known.case)?.title ? known.case : null
  const field = (k: 'date' | 'place' | 'material'): ReactNode => (p[k] ? <span lang={w.reads(p[k])}>{own[k]}</span> : word(`none.${k}`))
  const part = (k: Field) => said[k] && <section className="st-said"><H>{word(`head.${k}`)}</H><p lang={said[k].lang}>{said[k].s}</p></section>
  const size = known.size.map(([k, n]) => { const s = book.word(`size.${k}`); return <span key={k} lang={s.lang}>{fill(s.s, { n }, s.lang)}</span> })
  const rows: [string, ReactNode][] = [
    ['maker', said.maker ? <Say of={said.maker} /> : word('none.maker')], ['date', field('date')], ['place', field('place')], ['material', field('material')],
    ...(size.length ? [['size', <span key="size" className="st-size">{size}</span>] as [string, ReactNode]] : []), ['holder', known.holder ? <span lang="und">{known.holder}{known.number ? `, ${known.number}` : ''}</span> : word('none.holder')],
  ]
  return (
    <>
      <Follows of={said.text ?? said.making ?? said.title} w={w} />
      {shared && <Case stand={shared} id={p.id} book={book} H={H} />}
      {ours && said.making ? <section className="st-making"><H>{word('head.making')}</H><p className="ui-info__text" lang={said.making.lang}>{said.making.s}</p></section> : p.text && !shared && <p className="ui-info__text" lang={w.reads(p.text)}>{own.text}</p>}
      {ours && !shared && said.text && <p className="st-text" lang={said.text.lang}>{said.text.s}</p>}
      {part('found')}{part('unknown')}
      <dl className="ui-info__facts">{rows.map(([k, v]) => <Fragment key={k}><dt>{word(`head.${k}`)}</dt><dd>{v}</dd></Fragment>)}</dl>
      {(!p.real || Math.abs(p.height / p.real - 1) >= 0.03) && <p className="st-hint">{scaleNote(p, w)}</p>}
      <Larger id={p.id} />
      <details className="st-notes st-source"><summary>{word('head.changes')}</summary><ul>{known.changes.map((c) => <li key={c}>{word(`change.${c}`)}</li>)}{said.changed && <li lang={said.changed.lang}>{said.changed.s}</li>}</ul></details>
      <details className="st-notes st-source"><summary>{word('head.sources')}</summary><ul>{known.sources.map(([name, link]) => <li key={name + link}><a href={link} target="_blank" rel="noopener noreferrer" lang="en">{name}</a> <small>{host(link)}</small></li>)}</ul></details>
    </>
  )
}

/** The words of a machine of ours. It has no holder, no maker and no licence, and nothing is said of them; where its form comes from is told in plain sight. */
export function OursLabel({ m, book, w }: { m: Machine; book: Book | null; w: Tongue }) {
  const said = book?.work(m.id), known = book?.ours(m.id)
  if (!book || !said || !known) return <p className="ui-info__text" lang={w.reads(m.text)}>{w.work(m).text}</p>
  return (
    <>
      <Follows of={said.text ?? said.making ?? said.title} w={w} />
      {said.making && <section className="st-making"><h3><Say of={book.word('head.making')} /></h3><p className="ui-info__text" lang={said.making.lang}>{said.making.s}</p></section>}
      {said.text && <p className="st-text" lang={said.text.lang}>{said.text.s}</p>}
      {said.unknown && <p className="st-text" lang={said.unknown.lang}>{said.unknown.s}</p>}
      <section className="st-said st-source"><h3><Say of={book.word('head.sources')} /></h3><ul>{known.sources.map(([name, link]) => <li key={name + link}><a href={link} target="_blank" rel="noopener noreferrer" lang="en">{name}</a> <small>{host(link)}</small></li>)}</ul></section>
    </>
  )
}
