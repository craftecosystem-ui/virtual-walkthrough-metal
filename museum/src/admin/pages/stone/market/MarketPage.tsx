import { useCallback, useEffect, useState } from 'react'
import { AVAILABILITY, CATEGORIES, labelOf, priceText, type Listing } from '../../../../metal/market/types'
import { Badge, Button, EmptyState, PageHeader, SearchInput, Segmented, Skeleton, Tabs, errMsg, formatRelative, useConfirmLeave, useToast } from '../../../ui'
import { marketApi, type Market, type Row } from './api'
import { Enquiries } from './Enquiries'
import { ListingEditor } from './ListingEditor'
import './market.css'

type Tab = 'listings' | 'enquiries'
const readHash = (): { tab: Tab; id: string | null } => { const [, a, b] = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/'); return { tab: a === 'enquiries' ? 'enquiries' : 'listings', id: b ? decodeURIComponent(b) : null } }
const blank = (): Listing => ({ id: '', title: '', description: '', category: 'sculpture', photos: [], material: '', size: '', confirmed: false, availability: 'ask', leadTime: '' })

export function MarketPage() {
  const [m, setM] = useState<Market | null>(null), [error, setError] = useState(''), [{ tab, id }, setAt] = useState(readHash), [fresh, setFresh] = useState(false), [version, setVersion] = useState(0), leave = useConfirmLeave()
  const read = useCallback(async () => { try { setM(await marketApi.read()); setError('') } catch (e) { setError(errMsg(e)) } }, [])
  useEffect(() => { void read() }, [read])
  const go = useCallback((t: Tab, item: string | null = null) => { setAt({ tab: t, id: item }); setFresh(false); window.history.replaceState(null, '', `#/market/${t}${item ? `/${encodeURIComponent(item)}` : ''}`) }, [])
  if (!m) return error ? <EmptyState title="The bazaar could not open" icon="alert">{error}</EmptyState> : <Skeleton kind="page" />
  const row = id ? m.listings.find((r) => r.listing.id === id) : undefined, back = async () => { if (await leave()) go('listings') }
  return (
    <div className="market">
      <PageHeader title="The Bazaar" icon="archive" description="What the workshop offers, and what visitors ask. No payment is taken on this site: you answer with price and delivery yourself." actions={<><Button href="/bazaar" icon="external" target="_blank">See it as a visitor</Button>{tab === 'listings' && !row && !fresh ? <Button variant="primary" icon="plus" onClick={() => setFresh(true)}>Add a listing</Button> : null}</>} />
      <Tabs label="The Bazaar" value={tab} onChange={async (t) => { if (t !== tab && (await leave())) go(t) }} tabs={[{ id: 'listings', label: 'Listings', count: m.listings.filter((r) => !r.archived).length }, { id: 'enquiries', label: 'Enquiries', count: m.newEnquiries, countLabel: 'new' }]} />
      <div className="market-body">
        {tab === 'enquiries' ? <Enquiries open={id} onOpen={(e) => go('enquiries', e)} onChanged={read} />
          : fresh || row ? <ListingEditor key={fresh ? 'new' : `${row!.listing.id}:${version}`} row={fresh ? null : row!} start={fresh ? blank() : row!.listing} market={m} onBack={back} onSaved={async (saved) => { await read(); setVersion((v) => v + 1); go('listings', saved) }} />
          : <List m={m} onOpen={(l) => go('listings', l)} onOrder={async (ids) => { await marketApi.order(ids); await read() }} />}
      </div>
    </div>
  )
}

const State = ({ r }: { r: Row }) => r.archived ? <Badge>Archived</Badge> : r.refused ? <Badge tone="danger" title={r.refused}>Not shown</Badge> : r.live ? <>{<Badge tone="ok">On show</Badge>}{r.changed ? <Badge tone="warn" title="Visitors still see the version published before">Unpublished changes</Badge> : null}</> : <Badge>Draft</Badge>

function List({ m, onOpen, onOrder }: { m: Market; onOpen: (id: string) => void; onOrder: (ids: string[]) => Promise<void> }) {
  const [q, setQ] = useState(''), [show, setShow] = useState<'current' | 'draft' | 'archived'>('current'), [busy, setBusy] = useState(false), toast = useToast()
  const rows = m.listings.filter((r) => (show === 'archived' ? r.archived : !r.archived && (show === 'current' || !r.live || r.changed)) && `${r.listing.title} ${labelOf(CATEGORIES, r.listing.category)}`.toLowerCase().includes(q.trim().toLowerCase())), whole = show === 'current' && !q.trim()
  const move = async (i: number, d: -1 | 1) => {
    const ids = rows.map((r) => r.listing.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]
    setBusy(true); try { await onOrder(ids) } catch (e) { toast(errMsg(e), 'error') } finally { setBusy(false) }
  }
  return (
    <>
      <div className="market-tools"><SearchInput value={q} onChange={setQ} placeholder="Search listings" label="Search listings" /><Segmented label="Show" value={show} onChange={setShow} options={[{ value: 'current', label: 'All' }, { value: 'draft', label: 'Drafts' }, { value: 'archived', label: 'Archived' }]} /></div>
      {!rows.length ? <EmptyState title="Nothing here" icon="search">{show === 'archived' ? 'No listing is archived.' : 'Try another word.'}</EmptyState> : (
        <ol className="market-list card">
          {rows.map((r, i) => (
            <li key={r.listing.id}>
              {whole ? <span className="market-move"><Button size="sm" variant="ghost" icon="chevronUp" aria-label={`Move ${r.listing.title} up`} disabled={busy || i === 0} onClick={() => void move(i, -1)} /><Button size="sm" variant="ghost" icon="chevronDown" aria-label={`Move ${r.listing.title} down`} disabled={busy || i === rows.length - 1} onClick={() => void move(i, 1)} /></span> : null}
              <button type="button" className="market-open" onClick={() => onOpen(r.listing.id)}><strong>{r.listing.title}</strong><small className="muted">{labelOf(CATEGORIES, r.listing.category)} · {priceText(r.listing.price)} · {labelOf(AVAILABILITY, r.listing.availability)}</small></button>
              <span className="market-state"><State r={r} /><small className="muted">{r.updatedBy ? `${formatRelative(r.updatedAt)} by ${r.updatedBy}` : 'From the collection'}</small></span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
