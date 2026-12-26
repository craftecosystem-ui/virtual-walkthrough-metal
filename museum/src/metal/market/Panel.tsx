'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { stamp } from '../ui/passport'
import { visitPiece } from '../ui/session'
import type { Station } from '../world/plan'
import { Commission } from './Commission'
import { offerOf } from './offer'
import { BasketLink, BasketView, Browse, Go, HostProvider, ItemView, Offers, type Host, type View } from './parts'
import { setting } from '../sutradhar/lines'
import { fetchListings } from './store'
import type { PublicListing } from './types'
import './market.css'

export default function Panel({ station, onClose }: { station: Station; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), [view, setView] = useState<View>({ at: 'browse' }), [listings, setListings] = useState<PublicListing[] | null>(null), [failed, setFailed] = useState(false), scroll = useRef(0), was = useRef<View>(view)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  const load = useCallback(() => { fetchListings().then((l) => { setFailed(false); setListings(l) }, () => setFailed(true)) }, [])
  useEffect(load, [load])
  const go = useCallback((v: View) => { if (was.current.at === 'browse') scroll.current = body.current?.scrollTop ?? 0; setView(v) }, [])
  useEffect(() => {
    if (was.current === view) return
    was.current = view
    const el = body.current; if (!el) return
    el.scrollTop = view.at === 'browse' ? scroll.current : 0
    ;(el.querySelector<HTMLElement>('[data-head]') ?? el).focus({ preventScroll: true })
  }, [view])
  useEffect(() => { if (view.at === 'item') stamp(station.id) }, [view, station.id])
  const host: Host = { href: () => '', go, see: (piece) => { onClose(); visitPiece(piece) } }, item = view.at === 'item' ? listings?.find((l) => l.id === view.id) : undefined
  const [offer] = useState(() => offerOf({ categories: setting('bazaar', 'categories'), orders: setting('bazaar', 'orders'), stones: setting('bazaar', 'stones'), finishes: setting('bazaar', 'finishes'), tallest: setting('bazaar', 'tallest'), promise: setting('bazaar', 'delivery'), asks: setting('visitors', 'enquiries') }))
  return (
    <HostProvider value={host}><Offers is={offer}>
      <dialog ref={ref} data-ui className="st-sheet st-sheet--wide mk mk--dark mk-panel" aria-labelledby="mk-title" onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose() } }} onClose={(e) => { if (e.target === ref.current && !ref.current?.open) onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
        <header className="mk-panel__head"><h2 id="mk-title">{station.name}</h2><p className="mk-row">{view.at !== 'browse' && <Go to={{ at: 'browse' }} className="mk-btn">All pieces</Go>}{view.at !== 'basket' && <BasketLink />}<button type="button" className="mk-btn" onClick={onClose}>Close</button></p></header>
        <div ref={body} className="mk-panel__in" tabIndex={-1}>
          {view.at === 'commission' ? <Commission heading="h3" />
            : failed ? <div className="mk-none"><p role="alert">The bazaar could not be reached.</p><p className="mk-row"><button type="button" className="mk-btn" onClick={load}>Try again</button></p></div>
            : !listings ? <p className="mk-none" role="status">Laying out the pieces…</p>
            : view.at === 'basket' ? <BasketView listings={listings} heading="h3" />
            : item ? <ItemView key={item.id} l={item} heading="h3" />
            : <>{offer.asks && <p className="mk-lead mk-panel__say">{offer.promise}</p>}<Browse listings={listings} /></>}
        </div>
      </dialog>
    </Offers></HostProvider>
  )
}
