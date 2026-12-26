'use client'
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Next } from './checkout'
import { normalizeEnquiry } from './form'
import { ALL, type Offer } from './offer'
import { add, BLANK, drop, emptyBasket, getTyped, send, SendError, setQty, setTyped, setWish, useBasket } from './store'
import { Turn } from './Turn'
import { AVAILABILITY, canBuy, CATEGORIES, GUIDE, labelOf, LIMITS, PAYABLE, priceText, PURPOSES, wishText, type Category, type PublicListing, type Purpose } from './types'

export type View = { at: 'browse' } | { at: 'item'; id: string } | { at: 'basket' } | { at: 'commission' }
export interface Host { href: (v: View) => string; go?: (v: View) => void; see?: (piece: string) => void }
const PAGES: Host = { href: (v) => (v.at === 'item' ? `/bazaar/${v.id}` : v.at === 'browse' ? '/bazaar' : `/bazaar/${v.at}`) }
const HostCtx = createContext<Host>(PAGES)
export const HostProvider = HostCtx.Provider
const OfferCtx = createContext<Offer>(ALL)
/** What there is to choose from, said once for all the parts under it. */
export function Offers({ is, children }: { is: Offer; children: ReactNode }) { return <OfferCtx.Provider value={is}>{children}</OfferCtx.Provider> }
export const useOffer = () => useContext(OfferCtx)
export const useHost = () => useContext(HostCtx)
export function Go({ to, className, children, label }: { to: View; className?: string; children: ReactNode; label?: string }) {
  const h = useHost()
  return h.go ? <button type="button" className={className} aria-label={label} onClick={() => h.go!(to)}>{children}</button> : <a className={className} aria-label={label} href={h.href(to)}>{children}</a>
}

const OUTLINE: Record<Category, string> = {
  sculpture: 'M50 14c7 0 11 6 11 12 0 5-2 8-4 11 9 3 14 10 15 20l9 14c2 4 0 8-4 9H23c-4-1-6-5-4-9l9-14c1-10 6-17 15-20-2-3-4-6-4-11 0-6 4-12 11-12ZM18 86h64v9H18Z',
  vessel: 'M22 34h56c0 26-10 40-20 45v8h9v6H33v-6h9v-8C32 74 22 60 22 34Zm-4-8h64v6H18Z',
  architecture: 'M16 92V44C16 22 32 10 50 6c18 4 34 16 34 38v48H68V46c0-12-8-19-18-22-10 3-18 10-18 22v46Z',
  inlay: 'M50 8 60 34 86 24 74 50 92 66 66 68 60 94 50 72 40 94 34 68 8 66 26 50 14 24 40 34Z',
  gift: 'M30 56c-10-14 4-30 20-22 16-8 30 8 20 22-4 6-12 8-20 8s-16-2-20-8ZM26 70h48v18H26Z',
  commission: 'M18 40 48 24l34 14v40L52 94 18 78Zm4 4v32l28 13V56Z',
}
export function Picture({ l, photo, eager }: { l: PublicListing; photo?: PublicListing['photos'][number]; eager?: boolean }) {
  const [bad, setBad] = useState(false), p = photo ?? l.photos[0]
  if (!bad && p) return <img className="mk-photo" src={p.src} alt={p.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setBad(true)} />
  return <svg className="mk-outline" viewBox="0 0 100 100" role="img" aria-label="No picture yet"><path d={OUTLINE[l.category]} fillRule="evenodd" /></svg>
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function BasketLink() {
  const b = useBasket(), n = b.items.length + (b.wish ? 1 : 0), { asks } = useOffer()
  if (!asks) return null
  return <Go to={{ at: 'basket' }} className="mk-btn" label={`Basket, ${n === 1 ? '1 thing' : `${n} things`}`}>Basket{n > 0 && <b className="mk-count">{n}</b>}</Go>
}
export function Browse({ listings }: { listings: PublicListing[] }) {
  const [q, setQ] = useState(''), [cat, setCat] = useState<Category | ''>(''), id = useId(), { categories, asks, kinds } = useOffer(), here = categories.filter((c) => listings.some((l) => l.category === c.id))
  const list = useMemo(() => { const k = plain(q.trim()); return listings.filter((l) => (!cat || l.category === cat) && (!k || plain(`${l.title} ${l.description} ${l.material} ${labelOf(CATEGORIES, l.category)}`).includes(k))) }, [listings, q, cat])
  return (
    <div className="mk-browse">
      <div className="mk-tools" role="search">
        <label className="mk-find" htmlFor={id}><span>Find a piece</span><input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></label>
        {here.length > 1 && <div className="mk-chips" role="group" aria-label="Kind"><button type="button" className="mk-btn" aria-pressed={!cat} onClick={() => setCat('')}>Everything</button>{here.map((c) => <button key={c.id} type="button" className="mk-btn" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>)}</div>}
      </div>
      <p className="mk-vh" role="status">{list.length === 1 ? '1 piece' : `${list.length} pieces`}</p>
      {list.length === 0 && <p className="mk-none">{listings.length ? <>Nothing here matches{q ? ` “${q}”` : ''}. Try another word, or ask the workshop to make it.</> : 'The shelves are empty at the moment. You can still ask the workshop to make something for you.'}</p>}
      <ul className="mk-grid">
        {list.map((l, i) => (
          <li key={l.id} className="mk-card" data-off={!canBuy(l.availability) || undefined}>
            <Go to={{ at: 'item', id: l.id }}><span className="mk-niche"><Picture l={l} eager={i < 4} /></span><span className="mk-card__name">{l.title}</span><span className="mk-card__line">{priceText(l.price, l.guide)}{l.availability !== 'ask' && <> · {labelOf(AVAILABILITY, l.availability)}</>}</span></Go>
          </li>
        ))}
        {asks && kinds.length > 0 && <li className="mk-card mk-card--make"><Go to={{ at: 'commission' }}><span className="mk-niche"><svg className="mk-outline" viewBox="0 0 100 100" aria-hidden="true"><path d={OUTLINE.commission} fillRule="evenodd" /></svg></span><span className="mk-card__name">Have something made</span><span className="mk-card__line">Choose a kind, a metal and a size</span></Go></li>}
      </ul>
    </div>
  )
}

export function ItemView({ l, heading: H = 'h1' }: { l: PublicListing; heading?: 'h1' | 'h2' | 'h3' }) {
  const host = useHost(), { asks, promise } = useOffer(), b = useBasket(), inside = b.items.some((i) => i.id === l.id), buy = canBuy(l.availability), [full, setFull] = useState(false), [at, setAt] = useState(0)
  const facts: [string, ReactNode][] = [['Price', priceText(l.price, l.guide)], ['Availability', labelOf(AVAILABILITY, l.availability)], ['Lead time', l.leadTime], ['Metal', l.material], ['Size', l.size], ['Maker', l.maker && (host.go ? l.maker.name : <a href={`/makers/${encodeURIComponent(l.maker.id)}`}>{l.maker.name}</a>)]]
  const photo = l.photos[at], main = <Picture key={photo?.src ?? 'still'} l={l} photo={photo} eager />
  return (
    <article className="mk-item">
      <div className="mk-item__see">
        {l.model && !l.photos.length ? <Turn key={l.id} model={l.model} title={l.title}>{main}</Turn> : <div className="mk-niche">{main}</div>}
        {l.photos.length > 1 && <ul className="mk-thumbs">{l.photos.map((p, i) => <li key={p.src}><button type="button" aria-pressed={i === at} aria-label={`Photograph ${i + 1}: ${p.alt}`} onClick={() => setAt(i)}><img src={p.src} alt="" loading="lazy" /></button></li>)}</ul>}
        {l.model && l.photos.length > 0 && <Turn key={`t-${l.id}`} model={l.model} title={l.title}>{null}</Turn>}
      </div>
      <div className="mk-item__say">
        <H tabIndex={-1} data-head>{l.title}</H>
        {l.description.split(/\n+/).map((p, i) => <p key={i} className="mk-lead">{p}</p>)}
        <dl className="mk-facts">{facts.filter((f) => f[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {l.piece && !l.material && !l.size && <p className="mk-soft">Its metal, size and maker are not stated here because the workshop has not confirmed them yet.</p>}
        <p className="mk-row">
          {!asks ? null : inside ? <Go to={{ at: 'basket' }} className="mk-go">In your basket: go and ask</Go> : <button type="button" className="mk-go" onClick={() => setFull(!add(l.id))}>{buy ? 'Add to basket' : 'Ask about this piece'}</button>}
          {l.piece && l.model && (host.see ? <button type="button" className="mk-btn" onClick={() => host.see!(l.piece!)}>See it in the museum</button> : <a className="mk-btn" href={`/gallery#object=${encodeURIComponent(l.piece)}`}>See it in the museum</a>)}
        </p>
        <p className="mk-soft" role="status">{full ? `The basket holds ${LIMITS.items} things. Send this one first, or take something out.` : inside ? 'Added.' : ''}</p>
        {l.guide && <p className="mk-soft">{GUIDE}</p>}
        {asks && <p className="mk-soft">{l.payNow ? PAYABLE : promise}</p>}
      </div>
    </article>
  )
}

export function BasketView({ listings, heading: H = 'h1', onSent }: { listings: PublicListing[]; heading?: 'h1' | 'h2' | 'h3'; onSent?: () => void }) {
  const b = useBasket(), [done, setDone] = useState<{ ref: string; next: Next } | null>(null), [lost, setLost] = useState(0)
  const by = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]), rows = b.items.flatMap((i) => { const l = by.get(i.id); return l ? [{ ...i, l }] : [] })
  useEffect(() => { const gone = b.items.filter((i) => !by.has(i.id)).map((i) => i.id); if (gone.length) { drop(gone); setLost((n) => n + gone.length) } }, [b.items, by])
  if (done) return <Thanks number={done.ref} next={done.next} heading={H} />
  return (
    <div className="mk-basket">
      <section aria-labelledby="mk-things">
        <H id="mk-things" tabIndex={-1} data-head>Your basket</H>
        {lost > 0 && <p className="mk-note" role="status">{lost === 1 ? 'One thing is no longer offered and has been taken out.' : `${lost} things are no longer offered and have been taken out.`}</p>}
        {!rows.length && !b.wish && <p className="mk-lead">Nothing yet. You can still ask a question here, or <Go to={{ at: 'browse' }} className="mk-link">look round the bazaar</Go>.</p>}
        <ul className="mk-lines">
          {rows.map(({ id, qty, l }) => (
            <li key={id}>
              <span className="mk-niche"><Picture l={l} /></span>
              <span className="mk-lines__say"><Go to={{ at: 'item', id }} className="mk-link">{l.title}</Go><small>{priceText(l.price, l.guide)}{!canBuy(l.availability) && <> · {labelOf(AVAILABILITY, l.availability)}</>}</small></span>
              <span className="mk-qty" role="group" aria-label={`How many: ${l.title}`}><button type="button" aria-label="One fewer" disabled={qty <= 1} onClick={() => setQty(id, qty - 1)}>−</button><output aria-live="polite">{qty}</output><button type="button" aria-label="One more" disabled={qty >= LIMITS.qty} onClick={() => setQty(id, qty + 1)}>+</button></span>
              <button type="button" className="mk-link" aria-label={`Take out ${l.title}`} onClick={() => drop([id])}>Take out</button>
            </li>
          ))}
          {b.wish && <li><span className="mk-niche"><svg className="mk-outline" viewBox="0 0 100 100" aria-hidden="true"><path d={OUTLINE.commission} fillRule="evenodd" /></svg></span><span className="mk-lines__say"><b>Something made for you</b><small>{wishText(b.wish)}</small></span><Go to={{ at: 'commission' }} className="mk-link">Change</Go><button type="button" className="mk-link" aria-label="Take out the commission" onClick={() => setWish(null)}>Take out</button></li>}
        </ul>
        {!b.wish && <p><Go to={{ at: 'commission' }} className="mk-link">Have something made for you</Go></p>}
      </section>
      <EnquiryForm paying={!b.wish && rows.length > 0 && rows.every((r) => r.l.payNow && r.l.price?.currency === rows[0].l.price?.currency && (r.l.availability === 'order' || r.qty === 1))} heading={H === 'h1' ? 'h2' : 'h3'} usual={b.wish ? 'commission' : rows.length && rows.every((r) => canBuy(r.l.availability)) ? 'buy' : 'ask'} onDone={(d) => { emptyBasket(); setDone(d); onSent?.() }} />
    </div>
  )
}

function EnquiryForm({ usual, paying, heading: H, onDone }: { paying: boolean; usual: Purpose; heading: 'h2' | 'h3'; onDone: (d: { ref: string; next: Next }) => void }) {
  const [v, setV] = useState(getTyped), [picked, setPicked] = useState<Purpose | null>(null), [err, setErr] = useState<{ field: string; message: string } | null>(null), [busy, setBusy] = useState(false), { promise } = useOffer(), b = useBasket(), form = useRef<HTMLFormElement>(null), trap = useRef<HTMLInputElement>(null), purpose = picked ?? usual, id = useId()
  const put = (p: Partial<typeof BLANK>) => { const n = { ...v, ...p }; setV(n); setTyped(n) }
  useEffect(() => { if (!err) return; const el = form.current?.querySelector<HTMLElement>(`[name="${err.field}"]`) ?? form.current?.querySelector<HTMLElement>('[data-error]'); el?.focus() }, [err])
  async function submit() {
    if (busy) return
    setBusy(true); setErr(null)
    try {
      const input = { ...v, purpose, items: b.items, ...(b.wish ? { wish: b.wish } : {}) }
      try { normalizeEnquiry(input) } catch (e) { setErr({ field: (e as { field?: string }).field ?? '', message: (e as Error).message }); return }
      const r = await send({ ...input, website: trap.current?.value ?? '' }); setTyped(BLANK); onDone(r)
    } catch (e) { if (e instanceof SendError && e.gone.length) drop(e.gone); setErr({ field: e instanceof SendError ? e.field : '', message: e instanceof SendError ? e.message : 'The form could not be sent. Please try again.' }) } finally { setBusy(false) }
  }
  const at = (f: string) => ({ name: f, id: `${id}-${f}`, 'aria-invalid': err?.field === f || undefined, 'aria-describedby': err?.field === f ? `${id}-err-${f}` : undefined }), say = (f: string) => err?.field === f && <span className="mk-err" id={`${id}-err-${f}`}>{err.message}</span>
  const own = ['name', 'email', 'phone', 'message', 'consent', 'purpose']
  return (
    <form ref={form} className="mk-form" noValidate aria-labelledby={`${id}-h`} onSubmit={(e) => { e.preventDefault(); void submit() }}>
      <H id={`${id}-h`}>Write to the workshop</H>
      <p className="mk-soft">{paying && purpose === 'buy' ? PAYABLE : promise}</p>
      <fieldset className="mk-choice"><legend className="mk-vh">What you would like</legend>{PURPOSES.map((p) => <label key={p.id}><input type="radio" name="purpose" value={p.id} checked={purpose === p.id} onChange={() => setPicked(p.id)} /><span>{p.label}</span></label>)}{say('purpose')}</fieldset>
      <label className="mk-field"><span>Your name</span><input {...at('name')} autoComplete="name" maxLength={LIMITS.name} required value={v.name} onChange={(e) => put({ name: e.target.value })} />{say('name')}</label>
      <div className="mk-two" role="group" aria-label="How to answer you. One is enough.">
        <label className="mk-field"><span>Email</span><input {...at('email')} type="email" autoComplete="email" maxLength={LIMITS.email} value={v.email} onChange={(e) => put({ email: e.target.value })} />{say('email')}</label>
        <label className="mk-field"><span>or phone</span><input {...at('phone')} type="tel" autoComplete="tel" maxLength={LIMITS.phone} value={v.phone} onChange={(e) => put({ phone: e.target.value })} />{say('phone')}</label>
      </div>
      <label className="mk-field"><span>{purpose === 'ask' ? 'Your question' : 'Anything the workshop should know (you may leave this empty)'}</span><textarea {...at('message')} rows={5} maxLength={LIMITS.message} value={v.message} onChange={(e) => put({ message: e.target.value })} />{say('message')}</label>
      <div className="mk-trap" aria-hidden="true"><label>Leave this empty<input ref={trap} name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="mk-tick"><input {...at('consent')} type="checkbox" checked={v.consent} onChange={(e) => put({ consent: e.target.checked })} /><span>The museum may keep my name, contact details and message so that the workshop can answer me. They are used for nothing else, and are deleted if I ask.{say('consent')}</span></label>
      {err && !own.includes(err.field) && <p className="mk-err" role="alert" data-error tabIndex={-1}>{err.message}</p>}
      <p className="mk-row"><button type="submit" className="mk-go" aria-disabled={busy}>{busy ? 'Sending…' : paying && purpose === 'buy' ? 'Send, then pay' : 'Send to the workshop'}</button></p>
    </form>
  )
}

function Thanks({ number, next, heading: H }: { number: string; next: Next; heading: 'h1' | 'h2' | 'h3' }) {
  const head = useRef<HTMLHeadingElement>(null), host = useHost()
  useEffect(() => { head.current?.focus() }, [])
  return (
    <section className="mk-thanks">
      <H ref={head} tabIndex={-1}>Thank you. The workshop has it.</H>
      <p className="mk-lead">Your number is</p><p className="mk-ref">{number}</p>
      {next.kind === 'reply' && <p className="mk-lead">It is how the workshop finds your enquiry. They will reply with price and delivery, by the email or phone you gave. Nothing has been paid or promised yet. No automatic email is sent, so please note the number.</p>}
      {next.kind === 'pay' && <><p className="mk-lead">You can pay now. Please note the number as well: no automatic email is sent, and the workshop writes to you about delivery.</p><p className="mk-row"><a className="mk-go" href={next.url} target={host.go ? '_blank' : undefined} rel="noreferrer">Go and pay</a></p></>}
      <p className="mk-row"><Go to={{ at: 'browse' }} className="mk-btn">Back to the bazaar</Go></p>
    </section>
  )
}
