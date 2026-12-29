'use client'
/** The bazaar's pieces of page, shared by the panel in the museum (Panel.tsx) and by /bazaar. Neither the engine nor three.js is imported here. */
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Lang } from '../i18n/core'
import { linkIn } from '../i18n/link'
import { Spoken, useWords, type Speech } from './speak'
import type { Next } from './checkout'
import { normalizeEnquiry, type FieldError } from './form'
import { focusOf } from '../sutradhar/focus'
import { ALL, type Offer } from './offer'
import { STILLS } from './stills'
import { add, BLANK, drop, emptyBasket, getTyped, send, SendError, setQty, setTyped, setWish, useBasket } from './store'
import { Turn } from './Turn'
import { canBuy, LIMITS, PROMISE, PURPOSES, type Category, type PublicListing, type Purpose } from './types'
import { drawnIn } from './wares'
import { listingIn, priceIn, toldIn, wishIn, type Say, type Told } from './words'

export type View = { at: 'browse' } | { at: 'item'; id: string } | { at: 'basket' } | { at: 'commission' }
/** Where the parts are shown: pages have addresses, the panel changes its own view. */
export interface Host { href: (v: View) => string; /** any link of this site, in the language of the page */ to?: (href: string) => string; go?: (v: View) => void; /** in the museum: walk to the piece */ see?: (piece: string) => void }
const pagesOf = (lang: Lang | null): Host => { const to = linkIn(lang); return { to, href: (v) => to(v.at === 'item' ? `/bazaar/${v.id}` : v.at === 'browse' ? '/bazaar' : `/bazaar/${v.at}`) } }
const PAGES = pagesOf(null)
const HostCtx = createContext<Host>(PAGES)
export const HostProvider = HostCtx.Provider
/** The bazaar on its own pages: its words, and links that keep the language the address asked for. */
export function OnPage({ chosen, children, ...speech }: Speech & { chosen: Lang | null; children: ReactNode }) { const host = useMemo(() => pagesOf(chosen), [chosen]); return <Spoken {...speech}><HostCtx value={host}>{children}</HostCtx></Spoken> }
const OfferCtx = createContext<Offer>(ALL)
/** What there is to choose from, said once for all the parts under it. */
export function Offers({ is, children }: { is: Offer; children: ReactNode }) { return <OfferCtx.Provider value={is}>{children}</OfferCtx.Provider> }
export const useOffer = () => useContext(OfferCtx)
export function useHost(): Host { return useContext(HostCtx) }
const as = (href: string) => href
export const useTo = () => useContext(HostCtx).to ?? as
const useListings = (list: PublicListing[]) => { const { g } = useWords(); return useMemo(() => list.map((l) => listingIn(g, l)), [list, g]) }
export function Go({ to, className, children, label }: { to: View; className?: string; children: ReactNode; label?: string }) {
  const h = useHost()
  return h.go ? <button type="button" className={className} aria-label={label} onClick={() => h.go!(to)}>{children}</button> : <a className={className} aria-label={label} href={h.href(to)}>{children}</a>
}


/** Sutradhar's own sentence on delivery is said as it was written; ours is said in the visitor's language. */
const promised = (g: Say, set: string) => (set === PROMISE ? g('market.promise') : set)
const stillOf = (l: PublicListing) => { const w = l.model && drawnIn(l.model.src); return w ? STILLS[w] : undefined }

/* ---- pictures */
const OUTLINE: Record<Category, string> = {
  sculpture: 'M50 14c7 0 11 6 11 12 0 5-2 8-4 11 9 3 14 10 15 20l9 14c2 4 0 8-4 9H23c-4-1-6-5-4-9l9-14c1-10 6-17 15-20-2-3-4-6-4-11 0-6 4-12 11-12ZM18 86h64v9H18Z',
  vessel: 'M22 34h56c0 26-10 40-20 45v8h9v6H33v-6h9v-8C32 74 22 60 22 34Zm-4-8h64v6H18Z',
  architecture: 'M16 92V44C16 22 32 10 50 6c18 4 34 16 34 38v48H68V46c0-12-8-19-18-22-10 3-18 10-18 22v46Z',
  inlay: 'M50 8 60 34 86 24 74 50 92 66 66 68 60 94 50 72 40 94 34 68 8 66 26 50 14 24 40 34Z',
  gift: 'M30 56c-10-14 4-30 20-22 16-8 30 8 20 22-4 6-12 8-20 8s-16-2-20-8ZM26 70h48v18H26Z',
  commission: 'M18 40 48 24l34 14v40L52 94 18 78Zm4 4v32l28 13V56Z',
}
/** A photograph, or the piece's still, or an outline when there is neither (or it does not load). */
export function Picture({ l, photo, eager }: { l: PublicListing; photo?: PublicListing['photos'][number]; eager?: boolean }) {
  const { g } = useWords(), { focus } = useOffer(), [bad, setBad] = useState(false), /* one that failed before the page came to life says nothing more */ look = useCallback((e: HTMLImageElement | null) => { if (e?.complete && !e.naturalWidth) setBad(true) }, []), p = photo ?? l.photos[0], still = stillOf(l)
  if (!bad && p) return <img ref={look} className="mk-photo" src={p.src} style={focusOf(p.src, focus)} alt={p.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />
  if (!bad && still) return <img ref={look} className="mk-still" src={still.src} width={still.width} height={still.height} alt={g('market.front', { title: l.title })} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />
  return <svg className="mk-outline" viewBox="0 0 100 100" role="img" aria-label={g('market.nopicture')}><path d={OUTLINE[l.category]} fillRule="evenodd" /></svg>
}

/* ---- browsing */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function BasketLink() {
  const { w, g } = useWords(), b = useBasket(), n = b.items.length + (b.wish ? 1 : 0), { asks } = useOffer()
  if (!asks) return null
  return <Go to={{ at: 'basket' }} className="mk-btn" label={n === 1 ? g('market.basket.one') : g('market.basket.many', { n })}>{g('market.basket')}{n > 0 && <b className="mk-count">{w.num(n)}</b>}</Go>
}
export function Browse({ listings: all }: { listings: PublicListing[] }) {
  const { g } = useWords(), listings = useListings(all), [q, setQ] = useState(''), [cat, setCat] = useState<Category | ''>(''), id = useId(), { categories, asks, kinds } = useOffer(), here = categories.filter((c) => listings.some((l) => l.category === c.id))
  const list = useMemo(() => { const k = plain(q.trim()); return listings.filter((l) => (!cat || l.category === cat) && (!k || plain(`${l.title} ${l.description} ${l.material} ${g(`market.category.${l.category}`)}`).includes(k))) }, [listings, q, cat, g])
  return (
    <div className="mk-browse">
      <div className="mk-tools" role="search">
        <label className="mk-find" htmlFor={id}><span>{g('market.find')}</span><input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
        {here.length > 1 && <div className="mk-chips" role="group" aria-label={g('market.kinds')}><button type="button" className="mk-btn" aria-pressed={!cat} onClick={() => setCat('')}>{g('market.everything')}</button>{here.map((c) => <button key={c.id} type="button" className="mk-btn" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{g(c.key)}</button>)}</div>}
      </div>
      <p className="mk-vh" role="status">{list.length === 1 ? g('market.piece') : g('market.pieces', { n: list.length })}</p>
      {list.length === 0 && <p className="mk-none">{listings.length ? (q ? g('market.nothing.for', { q }) : g('market.nothing')) : g('market.empty')}</p>}
      <ul className="mk-grid">
        {list.map((l, i) => (
          <li key={l.id} className="mk-card" data-off={!canBuy(l.availability) || undefined}>
            <Go to={{ at: 'item', id: l.id }}><span className="mk-niche"><Picture l={l} eager={i < 4} /></span><span className="mk-card__name">{l.title}</span><span className="mk-card__line">{priceIn(g, l.price, l.guide)}{l.availability !== 'ask' && <> · {g(`market.state.${l.availability}`)}</>}</span></Go>
          </li>
        ))}
        {asks && kinds.length > 0 && <li className="mk-card mk-card--make"><Go to={{ at: 'commission' }}><span className="mk-niche"><svg className="mk-outline" viewBox="0 0 100 100" aria-hidden="true"><path d={OUTLINE.commission} fillRule="evenodd" /></svg></span><span className="mk-card__name">{g('market.make')}</span><span className="mk-card__line">{g('market.make.line')}</span></Go></li>}
      </ul>
    </div>
  )
}

/* ---- one piece */
export function ItemView({ l: given, heading: H = 'h1' }: { l: PublicListing; heading?: 'h1' | 'h2' | 'h3' }) {
  const { w, g } = useWords(), l = useMemo(() => listingIn(g, given), [g, given]), drawn = !!l.model && !!drawnIn(l.model.src)
  const host = useHost(), to = useTo(), { asks, promise, focus } = useOffer(), b = useBasket(), inside = b.items.some((i) => i.id === l.id), buy = canBuy(l.availability), [full, setFull] = useState(false), [at, setAt] = useState(0)
  const facts: [string, ReactNode][] = [[g('market.price'), priceIn(g, l.price, l.guide)], [g('market.availability'), g(`market.state.${l.availability}`)], [g('market.time'), l.leadTime], [w.t('work.stone'), l.material], [g('market.size'), l.size], [g('market.maker'), l.maker && (host.go ? l.maker.name : <a href={to(`/makers/${encodeURIComponent(l.maker.id)}`)}>{l.maker.name}</a>)]]
  const photo = l.photos[at], main = <Picture key={photo?.src ?? 'still'} l={l} photo={photo} eager />
  return (
    <article className="mk-item">
      <div className="mk-item__see">
        {l.model && !l.photos.length ? <Turn key={l.id} model={l.model} title={l.title}>{main}</Turn> : <div className="mk-niche">{main}</div>}
        {l.photos.length > 1 && <ul className="mk-thumbs">{l.photos.map((p, i) => <li key={p.src}><button type="button" aria-pressed={i === at} aria-label={g('market.photo', { n: i + 1, about: p.alt })} onClick={() => setAt(i)}><img src={p.src} style={focusOf(p.src, focus)} alt="" loading="lazy" /></button></li>)}</ul>}
        {l.model && l.photos.length > 0 && <Turn key={`t-${l.id}`} model={l.model} title={l.title}>{stillOf(l) ? <img className="mk-still" src={stillOf(l)!.src} alt="" /> : null}</Turn>}
      </div>
      <div className="mk-item__say">
        <H tabIndex={-1} data-head>{l.title}</H>
        {l.description.split(/\n+/).map((p, i) => <p key={i} className="mk-lead">{p}</p>)}
        <dl className="mk-facts">{facts.filter((f) => f[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {!l.material && !l.size && (drawn ? <p className="mk-soft">{g('market.drawn')}</p> : l.piece && <p className="mk-soft">{g('market.unconfirmed')}</p>)}
        <p className="mk-row">
          {!asks ? null : inside ? <Go to={{ at: 'basket' }} className="mk-go">{g('market.inside')}</Go> : <button type="button" className="mk-go" onClick={() => setFull(!add(l.id))}>{buy ? g('market.add') : g('market.ask')}</button>}
          {l.piece && l.model && (host.see ? <button type="button" className="mk-btn" onClick={() => host.see!(l.piece!)}>{w.t('guide.see')}</button> : <a className="mk-btn" href={to(`/gallery#object=${encodeURIComponent(l.piece)}`)}>{w.t('guide.see')}</a>)}
        </p>
        <p className="mk-soft" role="status">{full ? g('market.full', { n: LIMITS.items }) : inside ? g('market.added') : ''}</p>
        {l.guide && <p className="mk-soft">{g('market.guide')}</p>}
        {asks && <p className="mk-soft">{l.payNow ? g('market.payable') : promised(g, promise)}</p>}
      </div>
    </article>
  )
}

/* ---- the basket and the form */
export function BasketView({ listings: all, heading: H = 'h1', onSent }: { listings: PublicListing[]; heading?: 'h1' | 'h2' | 'h3'; onSent?: () => void }) {
  const { w, g } = useWords(), listings = useListings(all), b = useBasket(), [done, setDone] = useState<{ ref: string; next: Next } | null>(null), [lost, setLost] = useState(0)
  const by = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]), rows = b.items.flatMap((i) => { const l = by.get(i.id); return l ? [{ ...i, l }] : [] })
  useEffect(() => { const gone = b.items.filter((i) => !by.has(i.id)).map((i) => i.id); if (gone.length) { drop(gone); setLost((n) => n + gone.length) } }, [b.items, by])
  if (done) return <Thanks number={done.ref} next={done.next} heading={H} />
  return (
    <div className="mk-basket">
      <section aria-labelledby="mk-things">
        <H id="mk-things" tabIndex={-1} data-head>{g('basket.title')}</H>
        {lost > 0 && <p className="mk-note" role="status">{lost === 1 ? g('basket.lost.one') : g('basket.lost.many', { n: lost })}</p>}
        {!rows.length && !b.wish && <p className="mk-lead">{g('basket.empty')} <Go to={{ at: 'browse' }} className="mk-link">{g('basket.look')}</Go></p>}
        <ul className="mk-lines">
          {rows.map(({ id, qty, l }) => (
            <li key={id}>
              <span className="mk-niche"><Picture l={l} /></span>
              <span className="mk-lines__say"><Go to={{ at: 'item', id }} className="mk-link">{l.title}</Go><small>{priceIn(g, l.price, l.guide)}{!canBuy(l.availability) && <> · {g(`market.state.${l.availability}`)}</>}</small></span>
              <span className="mk-qty" role="group" aria-label={g('basket.count', { title: l.title })}><button type="button" aria-label={g('basket.fewer')} disabled={qty <= 1} onClick={() => setQty(id, qty - 1)}>−</button><output aria-live="polite">{w.num(qty)}</output><button type="button" aria-label={g('basket.more')} disabled={qty >= LIMITS.qty} onClick={() => setQty(id, qty + 1)}>+</button></span>
              <button type="button" className="mk-link" aria-label={g('basket.out.title', { title: l.title })} onClick={() => drop([id])}>{g('basket.out')}</button>
            </li>
          ))}
          {b.wish && <li><span className="mk-niche"><svg className="mk-outline" viewBox="0 0 100 100" aria-hidden="true"><path d={OUTLINE.commission} fillRule="evenodd" /></svg></span><span className="mk-lines__say"><b>{g('basket.wish')}</b><small>{wishIn(g, b.wish)}</small></span><Go to={{ at: 'commission' }} className="mk-link">{g('basket.wish.change')}</Go><button type="button" className="mk-link" aria-label={g('basket.wish.out')} onClick={() => setWish(null)}>{g('basket.out')}</button></li>}
        </ul>
        {!b.wish && <p><Go to={{ at: 'commission' }} className="mk-link">{g('basket.wish.make')}</Go></p>}
      </section>
      <EnquiryForm paying={!b.wish && rows.length > 0 && rows.every((r) => r.l.payNow && r.l.price?.currency === rows[0].l.price?.currency && (r.l.availability === 'order' || r.qty === 1))} heading={H === 'h1' ? 'h2' : 'h3'} usual={b.wish ? 'commission' : rows.length && rows.every((r) => canBuy(r.l.availability)) ? 'buy' : 'ask'} onDone={(d) => { emptyBasket(); setDone(d); onSent?.() }} />
    </div>
  )
}

function EnquiryForm({ usual, paying, heading: H, onDone }: { paying: boolean; usual: Purpose; heading: 'h2' | 'h3'; onDone: (d: { ref: string; next: Next }) => void }) {
  const { w, g } = useWords(), { promise } = useOffer(), [v, setV] = useState(getTyped), [picked, setPicked] = useState<Purpose | null>(null), [err, setErr] = useState<(Told & { field: string }) | null>(null), [busy, setBusy] = useState(false), b = useBasket(), form = useRef<HTMLFormElement>(null), trap = useRef<HTMLInputElement>(null), purpose = picked ?? usual, id = useId()
  const put = (p: Partial<typeof BLANK>) => { const n = { ...v, ...p }; setV(n); setTyped(n) }
  // the first field at fault is brought to the visitor
  useEffect(() => { if (!err) return; const el = form.current?.querySelector<HTMLElement>(`[name="${err.field}"]`) ?? form.current?.querySelector<HTMLElement>('[data-error]'); el?.focus() }, [err])
  async function submit() {
    if (busy) return
    setBusy(true); setErr(null)
    try {
      const input = { ...v, purpose, items: b.items, ...(b.wish ? { wish: b.wish } : {}) }
      try { normalizeEnquiry(input) } catch (e) { const { field = '', message, key, vars } = e as FieldError; setErr({ field, message, key, vars }); return }
      const r = await send({ ...input, website: trap.current?.value ?? '' }); setTyped(BLANK); onDone(r)
    } catch (e) { if (e instanceof SendError && e.gone.length) drop(e.gone); setErr(e instanceof SendError ? { field: e.field, message: e.message, key: e.key, vars: e.vars } : { field: '', message: '', key: 'form.unsent' }) } finally { setBusy(false) }
  }
  const at = (f: string) => ({ name: f, id: `${id}-${f}`, 'aria-invalid': err?.field === f || undefined, 'aria-describedby': err?.field === f ? `${id}-err-${f}` : undefined }), say = (f: string) => err?.field === f && <span className="mk-err" id={`${id}-err-${f}`}>{toldIn(g, err)}</span>
  const own = ['name', 'email', 'phone', 'message', 'consent', 'purpose']
  return (
    <form ref={form} className="mk-form" noValidate aria-labelledby={`${id}-h`} onSubmit={(e) => { e.preventDefault(); void submit() }}>
      <H id={`${id}-h`}>{g('form.title')}</H>
      <p className="mk-soft">{paying && purpose === 'buy' ? g('market.payable') : promised(g, promise)}</p>
      <fieldset className="mk-choice"><legend className="mk-vh">{g('form.purpose')}</legend>{PURPOSES.map((p) => <label key={p.id}><input type="radio" name="purpose" value={p.id} checked={purpose === p.id} onChange={() => setPicked(p.id)} /><span>{g(p.key)}</span></label>)}{say('purpose')}</fieldset>
      <label className="mk-field"><span>{g('form.name')}</span><input {...at('name')} autoComplete="name" maxLength={LIMITS.name} required value={v.name} onChange={(e) => put({ name: e.target.value })} />{say('name')}</label>
      <div className="mk-two" role="group" aria-label={g('form.answer')}>
        <label className="mk-field"><span>{w.t('account.email')}</span><input {...at('email')} type="email" autoComplete="email" maxLength={LIMITS.email} value={v.email} onChange={(e) => put({ email: e.target.value })} />{say('email')}</label>
        <label className="mk-field"><span>{g('form.phone')}</span><input {...at('phone')} type="tel" autoComplete="tel" maxLength={LIMITS.phone} value={v.phone} onChange={(e) => put({ phone: e.target.value })} />{say('phone')}</label>
      </div>
      <label className="mk-field"><span>{purpose === 'ask' ? g('form.question') : g('form.message')}</span><textarea {...at('message')} rows={5} maxLength={LIMITS.message} value={v.message} onChange={(e) => put({ message: e.target.value })} />{say('message')}</label>
      <div className="mk-trap" aria-hidden="true"><label>Leave this empty<input ref={trap} name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="mk-tick"><input {...at('consent')} type="checkbox" checked={v.consent} onChange={(e) => put({ consent: e.target.checked })} /><span>{g('form.consent')}{say('consent')}</span></label>
      {err && !own.includes(err.field) && <p className="mk-err" role="alert" data-error tabIndex={-1}>{toldIn(g, err)}</p>}
      <p className="mk-row"><button type="submit" className="mk-go" aria-disabled={busy}>{busy ? g('form.sending') : paying && purpose === 'buy' ? g('form.pay') : g('form.send')}</button></p>
    </form>
  )
}

function Thanks({ number, next, heading: H }: { number: string; next: Next; heading: 'h1' | 'h2' | 'h3' }) {
  const { g } = useWords()
  const head = useRef<HTMLHeadingElement>(null), host = useHost()
  useEffect(() => { head.current?.focus() }, [])
  return (
    <section className="mk-thanks">
      <H ref={head} tabIndex={-1}>{g('thanks.title')}</H>
      <p className="mk-lead">{g('thanks.number')}</p><p className="mk-ref">{number}</p>
      {next.kind === 'reply' && <p className="mk-lead">{g('thanks.reply')}</p>}
      {next.kind === 'pay' && <><p className="mk-lead">{g('thanks.pay')}</p><p className="mk-row"><a className="mk-go" href={linkIn(g.lang === 'en' ? null : g.lang)(next.url)} target={host.go ? '_blank' : undefined} rel="noreferrer">{g('thanks.go')}</a></p></>}
      <p className="mk-row"><Go to={{ at: 'browse' }} className="mk-btn">{g('market.back')}</Go></p>
    </section>
  )
}
