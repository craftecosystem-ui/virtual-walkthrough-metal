import type { Metadata } from 'next'
import { bcp47, dirOf, isLang, langsOffered, load } from '../../src/metal/i18n/core'
import { bookIn } from '../../src/metal/i18n/labels'
import '../../src/metal/i18n/fonts.css'
import { TYPEFACES } from '../../src/metal/i18n/typefaces'
import { pageValues } from '../../src/server/sutradhar'
import { MADE_HERE, SOUND_CREDITS } from '../../src/metal/sound/credits'
import { HOURS_OPEN } from '../../src/metal/sky/sun'
import { creditParts, licenceUrl, onView, sourceLink } from '../../src/metal/ui/content'
import { Say } from '../../src/metal/ui/LabelText'
import { publishedContent } from '../content'
import { Foot, Head } from '../Frame'

export const metadata: Metadata = { title: 'Credits and licences', description: 'Who copied the works in three dimensions, who recorded the bells, and what was changed.', alternates: { languages: { en: '/credits', hi: '/credits?lang=hi', bn: '/credits?lang=bn' } } }
export const dynamic = 'force-dynamic'

const BY = 'https://creativecommons.org/licenses/by/4.0/'
const TOOLS: [title: string, by: string, url: string, licence: string][] = [
  ['Cormorant Garamond', 'Christian Thalmann', 'https://fonts.google.com/specimen/Cormorant+Garamond', 'SIL OFL'], ['Inter', 'Rasmus Andersson', 'https://fonts.google.com/specimen/Inter', 'SIL OFL'], ['Marcellus', 'Brian J. Bonislawsky', 'https://fonts.google.com/specimen/Marcellus', 'SIL OFL'],
  ...TYPEFACES.map(({ name, by, href }): [string, string, string, string] => [name, by, href, 'SIL OFL']),
  ['three.js', 'three.js authors', 'https://threejs.org', 'MIT'], ['meshoptimizer', 'Arseny Kapoulkine', 'https://meshoptimizer.org', 'MIT'],
]

export default async function CreditsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { lang: q } = await searchParams, lang = isLang(q) ? q : 'en', rows = await pageValues(), w = await load(lang, rows), { t } = w, pieces = onView((await publishedContent()).pieces), book = await bookIn(lang)
  return (
    <div className="pg">
      <Head w={w} />
      <main id="main" className="pg-doc st-tongue" lang={bcp47(lang)} dir={dirOf(lang)}>
        <header><p className="pg-of">{t('entry.full')}</p><h1>{t('credits.title')}</h1><p className="pg-lead">{t('credits.lead')}</p>
          <p className="pg-row pg-noprint">{langsOffered(rows).filter((l) => l.id !== lang).map((l) => <a key={l.id} href={l.id === 'en' ? '/credits' : `/credits?lang=${l.id}`} lang={l.id} hrefLang={l.id} className="st-native">{l.native}</a>)}</p></header>
        <section aria-labelledby="c-works"><h2 id="c-works">{t('credits.works')}</h2><p>{t('credits.works.text')}</p>
          <ul className="pg-credits">{pieces.map((q) => { const p = w.work(q), s = sourceLink(p), l = licenceUrl(p.license), owed = creditParts(p), k = book.facts(p.id), more = book.work(p.id)?.changed; return <li key={p.id}>{s ? <a href={s} lang={w.reads(q.title)}>{p.title}</a> : <b lang={w.reads(q.title)}>{p.title}</b>}<div><span lang="en" dir="ltr">{owed[0]}{l && owed[1] ? <a href={l}>{owed[1]}</a> : owed[1]}{owed[2]}</span>{k && <ul className="pg-parts" aria-label={book.word('head.changes').s}>{k.changes.map((c) => <li key={c}><Say of={book.word(`change.${c}`)} /></li>)}{more && <li><Say of={more} /></li>}</ul>}</div><span lang="en">{l ? <a href={l}>{p.license}</a> : p.license}</span></li> })}</ul></section>
        <section aria-labelledby="c-sounds"><h2 id="c-sounds">{t('credits.sounds')}</h2><p>{t('credits.sounds.text')}</p>
          <ul className="pg-credits">{SOUND_CREDITS.map((s) => <li key={s.url}><a href={s.url} lang="en">{s.title}</a><div><p lang="en">{s.by}{s.year ? `, ${s.year}` : ''}. {s.from ?? 'Natural History Museum Vienna, data repository'}.</p><ul className="pg-parts">{s.parts.map((p) => <li key={p.of}><span lang="en">{p.of}</span>, {t('credits.for', { what: p.as.map((q) => ('room' in q ? w.room(q.room).name : t(q.word))).join('; ') })}</li>)}</ul></div><span lang="en">{s.free ? <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a> : <a href={BY}>CC BY 4.0</a>}</span></li>)}</ul>
          <p>{t('credits.sounds.things')}</p>
          <p>{t('credits.sounds.made', { names: MADE_HERE.map((k) => t(k)).join(', ') })}</p></section>
        <section aria-labelledby="c-tools"><h2 id="c-tools">{t('credits.software')}</h2>
          <ul className="pg-credits" lang="en">{TOOLS.map(([title, by, url, licence]) => <li key={title}><a href={url}>{title}</a><span>{by}</span><span>{licence}</span></li>)}<li><a href="https://github.com/datameet/maps/tree/master/Country">Outline of India</a><span>OpenStreetMap contributors, through DataMeet. Simplified.</span><span><a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a></span></li>{HOURS_OPEN && <li><a href="https://svs.gsfc.nasa.gov/4720">CGI Moon Kit, the face of the moon</a><span>NASA's Scientific Visualization Studio. Made smaller.</span><span>Free of rights</span></li>}</ul></section>
      </main>
      <Foot w={w} />
    </div>
  )
}
