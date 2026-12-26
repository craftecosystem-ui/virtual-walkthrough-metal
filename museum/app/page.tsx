import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { isLang, langsOffered, load } from '../src/metal/i18n/core'
import '../src/metal/i18n/fonts.css'
import { onView } from '../src/metal/ui/content'
import { SITE } from '../src/site'
import { pageValues } from '../src/server/sutradhar'
import { homeFor, marksFor, roomsFor } from '../src/metal/sutradhar/pages'
import { Fragment } from 'react'
import index from '../public/rooms/index.json'
import { found } from './found'
import { standing } from './built'
import { publishedContent } from './content'
import { cardsFor, doingFor } from './landing/cards'
import './landing/landing.css'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { lang: q } = await searchParams; return { ...(await found({ title: SITE.name, description: SITE.description, siteName: SITE.name, page: { absolute: SITE.name } }, isLang(q) ? q : 'en')), alternates: { languages: { en: '/', hi: '/?lang=hi', bn: '/?lang=bn' } } } }
export const dynamic = 'force-dynamic'

export default async function LandingPage({ searchParams }: Props) {
  const q = await searchParams
  if ('autostart' in q || 'object' in q || 'zone' in q || 'guided' in q || 'tour' in q) redirect(`/gallery?${new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x): [string, string] => [k, x]) : [[k, v ?? ''] as [string, string]])))}`)
  const lang = isLang(q.lang) ? q.lang : 'en', rows = await pageValues(), tongue = await load(lang, rows), { t } = tongue, is = homeFor(rows, lang), marks = marksFor(rows), { pieces, texts } = await publishedContent(), n = standing(onView(pieces)).length, to = (path: string, more = '') => `${path}${lang === 'en' && !more ? '' : '?'}${[lang === 'en' ? '' : `lang=${lang}`, more].filter(Boolean).join('&')}`
  const { room } = tongue, open = new Set<string>(roomsFor(rows).map((z) => z.id)), cards = cardsFor(index.rooms as never, open), doing = doingFor(open)
  const part = {
    kicker: <p className="lp-kicker">{t('entry.kicker')}</p>,
    text: <p className="lp-text">{(lang === 'en' && texts?.intro) || t('land.text')}</p>,
    go: <p className="lp-go"><a className="lp-enter" href={to('/gallery')}>{t('door.enter')}</a>{is.walk && <a className="lp-tour" href={to('/gallery', 'autostart&guided')}>{t('walk.start')}</a>}</p>,
    facts: <ul className="lp-facts"><li>{t('land.works', { n })}</li><li>{t('land.free')}</li><li>{t('land.part')}</li></ul>,
  }
  return (
    <div className="lp st-tongue" lang={lang}>
      {is.news && <p className="lp-news" role="note">{is.news.link ? <a href={is.news.link}>{is.news.text}</a> : is.news.text}</p>}
      <div className="lp-first">
      <img className="lp-sky" src={is.picture || '/brand/landing/bell.svg'} alt={t('land.picture')} width={1600} height={1000} fetchPriority="high" />
      <header className="lp-top"><span className="lp-logos" role="group" aria-label={t('entry.presentedBy')}><img src={marks.one || '/brand/dc-handicrafts.png'} width={642} height={240} alt="DC Handicrafts" /><img src={marks.two || '/brand/iit-kharagpur.svg'} width={268} height={300} alt={t('entry.logoIit')} /></span>
        <nav className="lp-langs" aria-label="Language">{langsOffered(rows).map((l) => <a key={l.id} href={l.id === 'en' ? '/' : `/?lang=${l.id}`} lang={l.id} hrefLang={l.id} className="st-native" aria-current={l.id === lang ? 'true' : undefined}>{l.native}</a>)}</nav></header>
      <main className="lp-main">
        <h1>{(lang === 'en' && texts?.title) || t('entry.name')}</h1>
        {is.parts.map((k) => <Fragment key={k}>{part[k]}</Fragment>)}
        {!is.parts.includes('go') && <p className="lp-go"><a className="lp-enter" href={to('/gallery')}>{t('door.enter')}</a></p>}
      </main>
      </div>
      {cards.length > 0 && <section className="lp-part" aria-labelledby="lp-rooms"><h2 id="lp-rooms">{t('land.rooms')}</h2><p className="lp-sub">{t('land.roomsLine')}</p>
        <ul className="lp-cards">{cards.map((c) => <li key={c.room} className={c.wide ? 'is-wide' : undefined}><a href={`${to('/gallery')}#zone=${c.zone}`}><img src={`/brand/landing/${c.room}.webp`} alt="" width={1280} height={720} loading="lazy" decoding="async" /><strong>{c.name ? t(c.name) : room(c.zone).name}</strong><span>{t(c.line)}</span></a></li>)}</ul></section>}
      {doing.length > 0 && <section className="lp-part" aria-labelledby="lp-doing"><h2 id="lp-doing">{t('land.todo')}</h2>
        <ul className="lp-cards lp-doing">{doing.map((d) => <li key={d.id}><img src={`/brand/landing/${d.id}.webp`} alt="" width={1280} height={720} loading="lazy" decoding="async" /><strong>{t(d.name)}</strong><span>{t(d.line)}</span></li>)}</ul></section>}
      <footer className="lp-foot"><nav aria-label="Footer"><a href={to('/guide')}>{t('trouble.read')}</a><a href={to('/about')}>{t('land.about')}</a><a href={to('/credits')}>{t('credits.title')}</a><a href="/privacy">{t('land.keeps')}</a></nav></footer>
    </div>
  )
}
