import { ENGLISH, tongue, type Tongue } from '../src/metal/i18n/core'

const EN = tongue('en', ENGLISH)
const to = (path: string, w: Tongue) => (w.lang === 'en' ? path : `${path}?lang=${w.lang}`)

export function Head({ w = EN }: { w?: Tongue }) {
  return (
    <>
      <a className="pg-skip" href="#main" lang="en">Skip to the page</a>
      <header className="pg-head"><a className="pg-name" href={to('/', w)}>{w.t('entry.name')}</a><nav aria-label="Site"><a href={to('/guide', w)}>{w.t('guide.title')}</a><a href={to('/about', w)}>{w.t('land.about')}</a><a href={to('/credits', w)}>{w.t('credits.title')}</a><a className="pg-enter" href={to('/gallery', w)}>{w.t('door.enter')}</a></nav></header>
    </>
  )
}
export function Foot({ w = EN }: { w?: Tongue }) {
  return <footer className="pg-foot"><p>{w.t('entry.full')}{w.draft && <small className="pg-draft">{w.t('lang.draft')}</small>}</p><nav aria-label="Footer"><a href={to('/gallery', w)}>{w.t('door.enter')}</a><a href={to('/guide', w)}>{w.t('trouble.read')}</a><a href={to('/about', w)}>{w.t('land.about')}</a><a href={to('/credits', w)}>{w.t('credits.title')}</a><a href="/privacy">{w.t('land.keeps')}</a><a href="/admin" lang="en">For curators</a></nav></footer>
}
