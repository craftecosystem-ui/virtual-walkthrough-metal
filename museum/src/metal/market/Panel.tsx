'use client'
/** The bazaar inside the museum, at the market desk. It is its own dialog; StationPanel holds the museum still meanwhile. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Speaks, useWords } from './speak'
import { PROMISE } from './types'
import { stamp } from '../ui/passport'
import { takeAsked } from './ask'
import { visitPiece } from '../ui/session'
import type { Station } from '../world/plan'
import { Commission } from './Commission'
import { offerOf } from './offer'
import { BasketLink, BasketView, Browse, Go, HostProvider, ItemView, Offers, type Host, type View } from './parts'
import { focusRows } from '../sutradhar/focus'
import { held, setting } from '../sutradhar/lines'
import { fetchListings } from './store'
import type { PublicListing } from './types'
import './market.css'

export default function Panel(props: { station: Station; onClose: () => void }) {
  const { t } = useWords().w, [asked] = useState(takeAsked)
  return <Speaks wait={<p className="st-station__wait" role="status">{t('station.loading')}</p>}><Shelves {...props} asked={asked} /></Speaks>
}
function Shelves({ station, onClose, asked }: { station: Station; onClose: () => void; asked: string | null }) {
  const { w, g } = useWords(), ref = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), [view, setView] = useState<View>(asked ? { at: 'item', id: asked } : { at: 'browse' }), [listings, setListings] = useState<PublicListing[] | null>(null), [failed, setFailed] = useState(false), scroll = useRef(0), was = useRef<View>(view)
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  const load = useCallback(() => { fetchListings().then((l) => { setFailed(false); setListings(l) }, () => setFailed(true)) }, [])
  useEffect(load, [load])
  const go = useCallback((v: View) => { if (was.current.at === 'browse') scroll.current = body.current?.scrollTop ?? 0; setView(v) }, [])
  // a new view starts at its top with its heading read out; coming back to the shelves returns to the same place
  useEffect(() => {
    if (was.current === view) return
    was.current = view
    const el = body.current; if (!el) return
    el.scrollTop = view.at === 'browse' ? scroll.current : 0
    ;(el.querySelector<HTMLElement>('[data-head]') ?? el).focus({ preventScroll: true })
  }, [view])
  // the seal is for looking, not for sending anything
  useEffect(() => { if (view.at === 'item') stamp(station.id) }, [view, station.id])
  const host: Host = { href: () => '', go, see: (piece) => { onClose(); visitPiece(piece) } }, item = view.at === 'item' ? listings?.find((l) => l.id === view.id) : undefined
  const [offer] = useState(() => offerOf({ categories: setting('bazaar', 'categories'), orders: setting('bazaar', 'orders'), stones: setting('bazaar', 'stones'), finishes: setting('bazaar', 'finishes'), tallest: setting('bazaar', 'tallest'), promise: setting('bazaar', 'delivery'), asks: setting('visitors', 'enquiries'), focus: focusRows(held()) }))
  return (
    <HostProvider value={host}><Offers is={offer}>
      <dialog ref={ref} data-ui lang={g.lang} className="st-sheet st-sheet--wide mk mk--dark mk-panel" aria-labelledby="mk-title" onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose() } }} onClose={(e) => { if (e.target === ref.current && !ref.current?.open) onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
        <header className="mk-panel__head"><h2 id="mk-title">{w.station(station.id).name}</h2><p className="mk-row">{view.at !== 'browse' && <Go to={{ at: 'browse' }} className="mk-btn">{g('market.all')}</Go>}{view.at !== 'basket' && <BasketLink />}<button type="button" className="mk-btn" onClick={onClose}>{w.t('sheet.close')}</button></p></header>
        <div ref={body} className="mk-panel__in" tabIndex={-1}>
          {view.at === 'commission' ? <Commission heading="h3" />
            : failed ? <div className="mk-none"><p role="alert">{g('market.unreached')}</p><p className="mk-row"><button type="button" className="mk-btn" onClick={load}>{g('market.retry')}</button></p></div>
            : !listings ? <p className="mk-none" role="status">{g('market.loading')}</p>
            : view.at === 'basket' ? <BasketView listings={listings} heading="h3" />
            : item ? <ItemView key={item.id} l={item} heading="h3" />
            : <>{offer.asks && <p className="mk-lead mk-panel__say">{offer.promise === PROMISE ? g('market.promise') : offer.promise}</p>}<p className="mk-lead mk-panel__say">{g('market.others')}</p><Browse listings={listings} /></>}
        </div>
      </dialog>
    </Offers></HostProvider>
  )
}
