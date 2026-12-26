import type { Metadata } from 'next'
import { bcp47, dirOf, isLang, langsOffered, load, type Key } from '../../src/metal/i18n/core'
import '../../src/metal/i18n/fonts.css'
import { marksFor } from '../../src/metal/sutradhar/pages'
import { pageValues } from '../../src/server/sutradhar'
import { Foot, Head } from '../Frame'

export const metadata: Metadata = { title: 'About this museum', description: 'What the great bell is, what stands in it, who shared the works, and what is not known.', alternates: { languages: { en: '/about', hi: '/about?lang=hi', bn: '/about?lang=bn' } } }

const PARTS: Key[] = ['about.idea', 'about.works', 'about.unknown', 'about.sacred', 'about.sound', 'about.part']

export default async function AboutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { lang: q } = await searchParams, lang = isLang(q) ? q : 'en', rows = await pageValues(), marks = marksFor(rows), w = await load(lang, rows), { t } = w
  return (
    <div className="pg">
      <Head w={w} />
      <main id="main" className="pg-doc st-tongue" lang={bcp47(lang)} dir={dirOf(lang)}>
        <header><p className="pg-of">{t('entry.full')}</p><h1>{t('about.title')}</h1><p className="pg-lead">{t('about.form')}</p>
          <p className="pg-row pg-noprint">{langsOffered(rows).filter((l) => l.id !== lang).map((l) => <a key={l.id} href={l.id === 'en' ? '/about' : `/about?lang=${l.id}`} lang={l.id} hrefLang={l.id} className="st-native">{l.native}</a>)}</p></header>
        <div className="pg-text">{PARTS.map((k) => <p key={k}>{t(k)}</p>)}</div>
        <footer className="pg-by"><p>{t('about.by')}</p><div className="pg-logos"><img src={marks.one || '/brand/dc-handicrafts.png'} width={642} height={240} alt="DC Handicrafts" /><img src={marks.two || '/brand/iit-kharagpur.svg'} width={268} height={300} alt={t('entry.logoIit')} /></div></footer>
      </main>
      <Foot w={w} />
    </div>
  )
}
