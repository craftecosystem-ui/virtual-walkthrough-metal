import type { Metadata } from 'next'
import { bcp47, dirOf, langsOffered, type Key } from '../../src/metal/i18n/core'
import { alternates, spoken, titled, type Search } from '../../src/metal/i18n/page'
import { marksFor } from '../../src/metal/sutradhar/pages'
import { Foot, Head } from '../Frame'

type Props = { searchParams: Search }
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { w, rows } = await spoken(searchParams); return { title: titled(w, w.t('about.title')), description: w.t('about.form'), alternates: alternates('/about', rows) } }

const PARTS: Key[] = ['about.idea', 'about.works', 'about.unknown', 'about.sacred', 'about.sound']

export default async function AboutPage({ searchParams }: Props) {
  const s = await spoken(searchParams), { w, lang, rows } = s, { t } = w, marks = marksFor(rows)
  return (
    <div className="pg st-tongue" lang={bcp47(lang)} dir={dirOf(lang)}>
      <Head s={s} />
      <main id="main" className="pg-doc">
        <header><p className="pg-of">{t('entry.full')}</p><h1>{t('about.title')}</h1><p className="pg-lead">{t('about.form')}</p>
          <p className="pg-row pg-noprint">{langsOffered(rows).filter((l) => l.id !== lang).map((l) => <a key={l.id} href={l.id === 'en' ? '/about' : `/about?lang=${l.id}`} lang={l.id} hrefLang={l.id} className="st-native">{l.native}</a>)}</p></header>
        <div className="pg-text">{PARTS.map((k) => <p key={k}>{t(k)}</p>)}</div>
        <footer className="pg-by"><p>{t('about.by')}</p><div className="pg-logos"><img src={marks.one || '/brand/dc-handicrafts.png'} width={642} height={240} alt="DC Handicrafts" /><img src={marks.two || '/brand/iit-kharagpur.svg'} width={268} height={300} alt={t('entry.logoIit')} /></div></footer>
      </main>
      <Foot s={s} />
    </div>
  )
}
