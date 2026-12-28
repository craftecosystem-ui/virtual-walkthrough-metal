import type { Tongue } from '../src/metal/i18n/core'
import '../src/metal/i18n/fonts.css'
import '../src/metal/ui/rtl.css'
import type { PageWords } from '../src/metal/i18n/pages'

/** What the head and foot shared by the pages that are read rather than walked need of `spoken`. */
export interface Framed { w: Tongue; p: PageWords; to: (href: string) => string }
export function Head({ s: { w, p, to } }: { s: Framed }) {
  return (
    <>
      <a className="pg-skip" href="#main">{p('page.skip')}</a>
      <header className="pg-head"><a className="pg-name" href={to('/')}>{w.t('entry.name')}</a><nav aria-label={p('page.site')}><a href={to('/guide')}>{w.t('guide.title')}</a><a href={to('/about')}>{w.t('land.about')}</a><a href={to('/credits')}>{w.t('credits.title')}</a><a className="pg-enter" href={to('/gallery')}>{w.t('door.enter')}</a></nav></header>
    </>
  )
}
export function Foot({ s: { w, p, to } }: { s: Framed }) {
  return <footer className="pg-foot"><p>{w.t('entry.full')}{w.draft && <small className="pg-draft">{w.t('lang.draft')}</small>}</p><nav aria-label={p('page.footer')}><a href={to('/gallery')}>{w.t('door.enter')}</a><a href={to('/guide')}>{w.t('trouble.read')}</a><a href={to('/about')}>{w.t('land.about')}</a><a href={to('/credits')}>{w.t('credits.title')}</a><a href={to('/privacy')}>{w.t('land.keeps')}</a><a href="/admin">{p('page.curators')}</a></nav></footer>
}
