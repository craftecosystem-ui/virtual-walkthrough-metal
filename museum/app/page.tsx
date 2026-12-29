import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Fragment, type ReactNode } from 'react'
import index from '../public/rooms/index.json'
import { bcp47, dirOf, fill, isLang, langsOffered, load, type Vars } from '../src/metal/i18n/core'
import { languageOf } from '../src/metal/i18n/languages'
import '../src/metal/i18n/fonts.css'
import { focusOf } from '../src/metal/sutradhar/focus'
import { frontWords, homeFor, marksFor, NUMBERED, roomsFor, type Section } from '../src/metal/sutradhar/pages'
import { onView } from '../src/metal/ui/content'
import { SLOT_BY_ID } from '../src/metal/world/plan'
import { pageValues } from '../src/server/sutradhar'
import { SITE } from '../src/site'
import { shelves } from './bazaar/data'
import { standing } from './built'
import { counted } from './number'
import { publishedContent } from './content'
import { found } from './found'
import captured from './landing/captured.json'
import { broadFeatures, broadRooms, type Card } from './landing/cards'
import { HeroMedia } from './landing/HeroMedia'
import { LandingNav } from './landing/LandingNav'
import { Letters } from './landing/Letters'
import { moreToCome, openFeatures, openRooms, wayInto, worksIn } from './landing/rooms'
import { Shot } from './landing/Shot'
import { pageWords, relaid } from './landing/words'
import './landing/landing.css'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
/** The language of the address, if the curators offer it. */
async function spoken(q: string | string[] | undefined) { const rows = await pageValues(), langs = langsOffered(rows, SITE.defaultExhibitionId), lang = isLang(q) && langs.some((l) => l.id === q) ? q : 'en'; return { rows, langs, lang, tongue: await load(lang, rows) } }
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { lang, langs, tongue: { t } } = await spoken((await searchParams).lang), title = t('entry.full')
  return { ...(await found({ title, description: lang === 'en' ? SITE.description : t('land.text'), siteName: lang === 'en' ? SITE.name : title, page: { absolute: title } }, lang)), alternates: { canonical: '/', languages: Object.fromEntries(langs.map((l) => [l.bcp47, l.id === 'en' ? '/' : `/?lang=${l.id}`])) } }
}
export const dynamic = 'force-dynamic'

/** Every picture here is a frame of the museum itself, taken by scripts/look/home.mjs, which also writes captured.json. Never another one in its place that would pretend to show it. */
const HAVE = new Set<string>(captured.files), shot = (n: string) => (HAVE.has(`${n}.webp`) ? `/brand/landing/${n}.webp` : null)
/** The large pictures until their own have been taken: others of the same thing, for which the same words are true. */
const HERO = shot('hero-gold') ?? shot('f-bell'), WALK = shot('f-walk') ?? shot('f-sound')
const ROOMS = index.rooms as Parameters<typeof openRooms>[0]
const MORE = moreToCome(ROOMS)
/** Small numbers in English are written out, in a title. */
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one'], spelt = (n: number) => COUNT[n] ?? String(n)
/** Whether the bazaar has anything on its shelves. A page that waits for them would be the worse answer. */
const goods = async () => { let timer: ReturnType<typeof setTimeout> | undefined; try { return !!(await Promise.race([shelves(), new Promise<null>((done) => { timer = setTimeout(() => done(null), 2000) })]))?.length } finally { clearTimeout(timer) } }
const Arrow = ({ c }: { c?: string }) => <svg className={c} viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5" /></svg>
function Head({ num, eyebrow, title, lede, id }: { num: string; eyebrow: string; title: string; lede: string; id: string }) {
  return <header className="lp-head" data-reveal><p className="lp-eyebrow"><span>{num}</span>{eyebrow}</p><div className="lp-head__row"><h2 id={id} className="lp-h2">{title}</h2><p className="lp-lede">{lede}</p></div></header>
}

export default async function LandingPage({ searchParams }: Props) {
  const q = await searchParams // the diagnostics and old links open "/" with the museum's own switches
  if ('autostart' in q || 'object' in q || 'zone' in q || 'guided' in q || 'tour' in q) redirect(`/gallery?${new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x): [string, string] => [k, x]) : [[k, v ?? ''] as [string, string]])))}`)
  const { rows, langs, lang, tongue } = await spoken(q.lang), { t, room, station } = tongue, w = relaid(await pageWords(lang), frontWords(rows, lang)), marks = marksFor(rows)
  const say = (s: string, v?: Vars) => fill(s, v, lang), num = (n: number, two = false) => new Intl.NumberFormat(bcp47(lang), { numberingSystem: languageOf(lang).digits, useGrouping: false, minimumIntegerDigits: two ? 2 : 1 }).format(n)
  const to = (path: string) => { const [at, more] = path.split('?'), all = [lang === 'en' ? '' : `lang=${lang}`, more].filter(Boolean).join('&'); return all ? `${at}?${all}` : at }
  const open = new Set<string>(roomsFor(rows).map((z) => z.id)), places = openRooms(ROOMS, open), home = homeFor(rows, lang, places, openFeatures(ROOMS, open, (n) => shot(n) !== null)), count = home.rooms.reduce((n, g) => n + g.of.length, 0)
  const { pieces, texts } = await publishedContent(), works = worksIn(standing(onView(pieces)), places), all = counted(works), has = (covers: ReadonlySet<string>) => counted(works.filter((p) => covers.has(SLOT_BY_ID[p.slot]!.room))).works
  // a subtitle that nobody has written is the small line above the name over again
  const ours = lang === 'en' ? texts : undefined, sub = ours?.subtitle && ours.subtitle !== SITE.defaultExhibitionSubtitle ? ours.subtitle : t('door.line'), title = ours?.title || t('entry.name'), film = home.film && HAVE.has('hero.webm') ? '/brand/landing/hero' : null, closing = home.own('crown') || (wayInto(ROOMS, open, 'crown') ? shot('crown') : HERO), first = home.sections.find((k) => NUMBERED.includes(k)), bazaar = home.bazaar && (await goods())
  const nameOf = (r: { name?: Parameters<typeof t>[0]; named: Parameters<typeof room>[0] }) => (r.name ? t(r.name) : room(r.named).name)
  const groupName = [w.spaces.groups[0], t('floor.mouth.line'), w.spaces.groups[1], w.spaces.groups[2]]
  const saidOf = (f: Card): readonly [string, string] => { if (f.game) { const s = station(f.game.id); return [s.name, s.line] } const own = (w.features as Record<string, string | readonly [string, string] | undefined>)[f.id]; return own && typeof own !== 'string' ? own : [f.title ? t(f.title) : '', f.text ? t(f.text) : (own ?? '')] }
  const over = {
    kicker: <p className="lp-hero__kicker">{t('entry.kicker')}</p>,
    text: <p className="lp-hero__sub">{sub}</p>,
    go: (
      <div className="lp-cta">
        <a className="lp-btn lp-btn--primary lp-btn--lg" href={to('/gallery')}>{w.enter}<Arrow c="lp-btn__arrow" /></a>
        {home.parts.includes('go') && (home.watch ? <a className="lp-btn lp-btn--glass lp-btn--lg" href={to('/gallery?autostart&tour')}><svg className="lp-btn__play" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.25" /><path d="M8.3 6.9v6.2l5-3.1z" /></svg>{w.watch}</a> : home.walk ? <a className="lp-btn lp-btn--glass lp-btn--lg" href={to('/gallery?autostart&guided')}>{t('walk.start')}</a> : null)}
      </div>
    ),
  }
  /** What stands over the picture, as the curators want it: the small line above the name when it comes first, the rest under it; the facts have a place of their own. */
  const words = home.parts.filter((k) => k !== 'facts'), above = words[0] === 'kicker', under = [...(above ? words.slice(1) : words), ...(words.includes('go') ? [] : ['go' as const])]
  /** The parts of the page under the picture, by name: the curators can leave some out or put them in another order. */
  const PART: Record<Section, ReactNode> = {
    about: (
      <section className="lp-section lp-intro" aria-labelledby="about">
        <div className="lp-wrap lp-intro__grid">
          <div data-reveal><p className="lp-eyebrow"><span>{num(home.number('about'), true)}</span>{w.nav.about}</p><h2 id="about" className="lp-h2 lp-intro__title">{w.about.title}</h2></div>
          <div className="lp-intro__body" data-reveal>
            <p className="lp-intro__lead">{ours?.intro || t('land.text')}</p>
            <p>{w.about.body}</p>
            <ul className="lp-intro__facts"><li><strong>{num(count)}</strong><span>{w.about.places}</span></li><li><strong>{num(all.works)}</strong><span>{w.about.view}</span></li><li><strong>{num(0)}</strong><span>{w.about.none}</span></li></ul>
          </div>
        </div>
      </section>
    ),
    spaces: (
      <section className="lp-section lp-spaces" aria-labelledby="spaces">
        <div className="lp-wrap">
          <Head id="spaces" num={num(home.number('spaces'), true)} eyebrow={w.spaces.eyebrow} title={lang === 'en' ? w.spaces.title.replace('{n}', spelt(count)) : say(w.spaces.title, { n: count })} lede={`${t('land.roomsLine')}${MORE ? ` ${t('land.part')}` : ''}`} />
          {home.rooms.map(({ key, of: group }, g) => (
            <div key={g} className="lp-group">
              {key !== null && <h3 id={`rooms-${g}`} className="lp-group__name" data-reveal>{groupName[key]}</h3>}
              <ul className="lp-spaces__grid lp-rail" aria-labelledby={key === null ? 'spaces' : `rooms-${g}`}>
                {group.map((r, k) => { const c = has(r.covers), i = home.rooms.slice(0, g).flatMap((x) => x.of).length + k, line = r.line ? t(r.line) : w.rooms[r.room as keyof typeof w.rooms]; return (
                  <li key={r.room} className={k < broadRooms(group.length) ? 'is-wide' : undefined} data-reveal>
                    <a className="lp-space" href={`${to('/gallery')}#zone=${r.zone}`}>
                      <Shot src={home.own(r.room) || shot(r.room)} at={focusOf(home.own(r.room) || shot(r.room), rows)} alt="" label={nameOf(r)} className="lp-space__img" />
                      <span className="lp-space__meta"><span className="lp-space__num">{num(i + 1, true)}</span><span className="lp-space__name">{nameOf(r)}</span></span>
                      <span className="lp-space__line">{line}{c > 1 ? ` ${say(w.spaces.works, { n: c })}` : ''}</span>
                    </a>
                  </li>) })}
              </ul>
            </div>))}
        </div>
      </section>
    ),
    experience: (
      <section className="lp-section lp-exp" aria-labelledby="experience">
        <div className="lp-wrap">
          <Head id="experience" num={num(home.number('experience'), true)} eyebrow={w.exp.eyebrow} title={w.exp.title} lede={w.exp.lede} />
          {home.features.map(({ key, of: group }, g) => (
            <div key={g} className="lp-group">
              {key !== null && <h3 id={`features-${g}`} className="lp-group__name" data-reveal>{w.exp.groups[key]}</h3>}
              <ul className="lp-exp__grid lp-rail" aria-labelledby={key === null ? 'experience' : `features-${g}`}>
                {group.map((f, k) => { const [name, about] = saidOf(f); return (
                  <li key={f.id} className={`lp-feature${k < broadFeatures(group.length) ? ' is-large' : ''}`} data-reveal>
                    <Shot src={home.own(f.id) || shot(f.image)} at={focusOf(home.own(f.id) || shot(f.image), rows)} alt="" label={name} className="lp-feature__img" />
                    <div className="lp-feature__text"><h4>{name}</h4><p>{about}</p>{f.link && <a className="lp-link" href={to(f.link.href)}>{w.exp[f.link.say]}<Arrow /></a>}</div>
                  </li>) })}
              </ul>
            </div>))}
        </div>
      </section>
    ),
    visit: (
      <section className="lp-section lp-visit" aria-labelledby="visit">
        <div className="lp-wrap lp-split">
          <div className="lp-split__media" data-reveal><Shot src={WALK} at={focusOf(WALK, rows)} alt={w.visit.alt} label={w.visit.alt} className="lp-split__img" /></div>
          <div className="lp-split__text" data-reveal>
            <p className="lp-eyebrow"><span>{num(home.number('visit'), true)}</span>{w.visit.eyebrow}</p><h2 id="visit" className="lp-h2">{w.visit.title}</h2>
            <ol className="lp-steps">{w.visit.steps.map(([name, about], i) => <li key={name} data-n={num(i + 1, true)}><h3>{name}</h3><p>{about}</p></li>)}</ol>
            <p className="lp-small">{w.visit.best}</p>
          </div>
        </div>
      </section>
    ),
    access: (
      <section className="lp-section lp-access" aria-labelledby="access">
        <div className="lp-wrap lp-split lp-split--flip">
          <div className="lp-split__media" data-reveal><Shot src={shot('f-languages')} at={focusOf(shot('f-languages'), rows)} alt={w.access.alt} label={w.access.alt} className="lp-split__img" /></div>
          <div className="lp-split__text" data-reveal>
            <p className="lp-eyebrow"><span>{num(home.number('access'), true)}</span>{w.access.eyebrow}</p><h2 id="access" className="lp-h2">{w.access.title}</h2>
            <p className="lp-langs" aria-label={w.facts.languages}>{langs.map((l) => <span key={l.id} lang={l.tag} dir={l.dir}>{l.native}</span>)}</p>
            <p className="lp-body">{w.access.body}</p>
            <ul className="lp-checks">{w.access.list.map((a) => <li key={a}>{a}</li>)}</ul>
            <a className="lp-link" href={to('/guide')}>{w.access.read}<Arrow /></a>
            {tongue.draft && <p className="lp-small">{t('lang.draft')}</p>}
          </div>
        </div>
      </section>
    ),
    partners: (
      <section className="lp-partners" aria-labelledby="lp-partners">
        <div className="lp-wrap" data-reveal><h2 id="lp-partners" className="lp-eyebrow lp-eyebrow--center">{w.close.partners}</h2>
          <ul className="lp-partners__logos"><li>{marks.one ? <img src={marks.one} alt="" loading="lazy" /> : <img src="/brand/dc-handicrafts.png" width={642} height={240} alt={w.close.dc} loading="lazy" />}<span>DC Handicrafts</span></li><li aria-hidden="true" className="lp-partners__rule" /><li>{marks.two ? <img src={marks.two} alt="" loading="lazy" /> : <img src="/brand/iit-kharagpur.svg" width={268} height={300} alt={t('entry.logoIit')} loading="lazy" />}<span>{w.close.iit}</span></li></ul></div>
      </section>
    ),
    closing: (
      <section className="lp-closing" aria-labelledby="lp-closing">
        {closing && <img className="lp-closing__img" src={closing} style={focusOf(closing, rows)} alt="" loading="lazy" decoding="async" />}
        <div className="lp-closing__scrim" aria-hidden="true" />
        <div className="lp-wrap lp-closing__inner" data-reveal><p className="lp-hero__kicker">{w.close.kicker}</p><h2 id="lp-closing" className="lp-closing__title">{w.close.title}</h2>
          <div className="lp-cta lp-cta--center"><a className="lp-btn lp-btn--primary lp-btn--lg" href={to('/gallery')}>{w.enter}<Arrow c="lp-btn__arrow" /></a>{bazaar && <a className="lp-btn lp-btn--glass lp-btn--lg" href={to('/bazaar')}>{w.close.shop}</a>}</div></div>
      </section>
    ),
  }
  return (
    <div className="lp st-tongue" id="top" lang={bcp47(lang)} dir={dirOf(lang)}>
      <Letters lang={lang} />
      <a className="lp-skip" href="#main">{w.skip}</a>
      <LandingNav lang={lang} w={w} title={title} gallery={to('/gallery')} tour={home.walk ? to('/gallery?autostart&guided') : null} guide={to('/guide')} sections={home.sections} bazaar={bazaar} langs={langs.map((l) => l.id)} marks={{ ...marks, nameOne: w.close.dc, nameTwo: w.close.iit }} news={home.news} />
      <main id="main">
        <section className="lp-hero" aria-labelledby="lp-title">
          <HeroMedia poster={home.picture || HERO} at={focusOf(home.picture, rows)} tall={home.picture ? null : shot('hero-gold-tall')} video={film} alt={home.picture ? title : t('land.picture')} />
          <div className="lp-hero__scrim" aria-hidden="true" />
          <div className="lp-hero__inner lp-wrap">
            <div className="lp-hero__text">
              {above && over.kicker}
              <h1 id="lp-title" className="lp-hero__title">{title}</h1>
              {under.map((k) => <Fragment key={k}>{over[k]}</Fragment>)}
            </div>
            {home.parts.includes('facts') && <dl className="lp-hero__facts">
              <div><dt>{t('bar.works')}</dt><dd>{say(w.facts.scanned, { n: all.works })}{all.nature > 0 && w.facts.nature && `, ${say(w.facts.nature, { n: all.nature })}`}</dd></div>
              <div><dt>{w.facts.languages}</dt><dd>{langs.length > 4 ? say(w.facts.count, { n: langs.length - 1 }) : langs.map((l, i) => <span key={l.id}>{i > 0 && ' · '}<span lang={l.tag}>{l.native}</span></span>)}</dd></div>
              <div><dt>{w.facts.admission}</dt><dd>{w.facts.free}</dd></div>
            </dl>}
          </div>
          {first && <a className="lp-scroll" href={`#${first}`}><span>{w.scroll}</span><span className="lp-scroll__line" aria-hidden="true" /></a>}
        </section>

        {home.sections.map((k) => <Fragment key={k}>{PART[k]}</Fragment>)}
      </main>
      <footer className="lp-foot">
        <div className="lp-wrap lp-foot__grid">
          <div className="lp-foot__brand"><p className="lp-foot__title">{title}</p><p>{t('entry.footer')}</p></div>
          <nav className="lp-foot__col" aria-label={w.foot.visit}><p className="lp-foot__label">{w.foot.visit}</p><a href={to('/gallery')}>{w.foot.museum}</a>{home.watch && <a href={to('/gallery?autostart&tour')}>{w.foot.film}</a>}<a href={to('/guide')}>{w.access.read}</a>{bazaar && <a href={to('/bazaar')}>{w.nav.bazaar}</a>}</nav>
          <nav className="lp-foot__col" aria-label={w.foot.about}><p className="lp-foot__label">{w.foot.about}</p>{home.sections.includes('about') && <a href="#about">{w.nav.about}</a>}<a href={to('/about')}>{t('land.about')}</a><a href={to('/credits')}>{w.foot.credits}</a><a href={to('/privacy')}>{w.foot.privacy}</a><a href="/admin">{w.foot.curators}</a></nav>
        </div>
        <div className="lp-wrap lp-foot__base"><span>© {num(new Date().getFullYear())} {title}</span><a href="#top">{w.top} ↑</a></div>
      </footer>
    </div>
  )
}
