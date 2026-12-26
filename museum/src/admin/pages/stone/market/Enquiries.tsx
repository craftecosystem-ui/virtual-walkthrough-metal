import { useCallback, useEffect, useState } from 'react'
import { ENQUIRY_STATES, labelOf, LIMITS, priceText, PURPOSES, wishText, type Enquiry, type EnquiryState } from '../../../../metal/market/types'
import { Badge, Button, ButtonRow, EmptyState, Field, SearchInput, Segmented, Skeleton, Textarea, buttonClass, errMsg, formatDate, formatRelative, useConfirm, useConfirmLeave, useToast, useUnsavedGuard, type BadgeTone } from '../../../ui'
import { marketApi } from './api'
import { Payment } from './Payment'

const STATE: Record<EnquiryState, { label: string; tone: BadgeTone }> = { new: { label: 'New', tone: 'warn' }, answered: { label: 'Answered', tone: 'ok' }, closed: { label: 'Closed', tone: 'neutral' } }

export function Enquiries({ open, onOpen, onChanged }: { open: string | null; onOpen: (id: string | null) => void; onChanged: () => Promise<void> }) {
  const [list, setList] = useState<Enquiry[] | null>(null), [error, setError] = useState(''), [q, setQ] = useState(''), [state, setState] = useState<EnquiryState | 'all'>('all'), leave = useConfirmLeave()
  const load = useCallback(async () => { try { setList((await marketApi.enquiries()).enquiries); setError('') } catch (e) { setError(errMsg(e)) } }, [])
  useEffect(() => { void load() }, [load])
  if (!list) return error ? <EmptyState title="The enquiries could not be read" icon="alert">{error}</EmptyState> : <Skeleton kind="list" />
  const k = q.trim().toLowerCase(), rows = list.filter((e) => (state === 'all' || e.state === state) && (!k || `${e.ref} ${e.name} ${e.email} ${e.phone} ${e.message} ${e.items.map((i) => i.title).join(' ')}`.toLowerCase().includes(k))), one = list.find((e) => e.id === open)
  const pick = async (id: string | null) => { if (await leave()) onOpen(id) }
  return (
    <>
      <p className="market-mail"><strong>No email is sent.</strong> This site has no mail service, so nobody is told when an enquiry arrives: look here regularly, and answer from your own email or phone.</p>
      <div className="market-tools"><SearchInput value={q} onChange={setQ} placeholder="Number, name or words" label="Search enquiries" /><Segmented label="State" value={state} onChange={setState} options={[{ value: 'all', label: 'All' }, ...ENQUIRY_STATES.map((s) => ({ value: s, label: STATE[s].label }))]} /><a className={buttonClass('secondary')} href={marketApi.exportUrl(state === 'all' ? '' : state)} download>Export as CSV</a></div>
      {!list.length ? <EmptyState title="No enquiries yet" icon="comments">They appear here when a visitor sends one from the bazaar.</EmptyState> : !rows.length ? <EmptyState title="Nothing matches" icon="search">Try another word or state.</EmptyState> : (
        <div className="market-inbox" data-open={!!one || undefined}>
          <ul className="card">{rows.map((e) => <li key={e.id}><button type="button" aria-current={e.id === open || undefined} onClick={() => void pick(e.id)}><span><strong>{e.name}</strong><Badge tone={STATE[e.state].tone}>{STATE[e.state].label}</Badge></span><small className="muted">{e.ref} · {labelOf(PURPOSES, e.purpose)} · {formatRelative(e.createdAt)}</small></button></li>)}</ul>
          {one ? <One key={`${one.id}:${one.updatedAt}`} e={one} onBack={() => void pick(null)} onChange={async (n) => { if (n) setList(list.map((x) => (x.id === n.id ? n : x))); else { onOpen(null); await load() } await onChanged() }} onStale={load} /> : <EmptyState title="Choose an enquiry" icon="comments">Its details open here.</EmptyState>}
        </div>
      )}
    </>
  )
}

function One({ e, onBack, onChange, onStale }: { e: Enquiry; onBack: () => void; onChange: (n: Enquiry | null) => Promise<void>; onStale: () => Promise<void> }) {
  const [note, setNote] = useState(e.note), [busy, setBusy] = useState(false), toast = useToast(), confirm = useConfirm()
  useUnsavedGuard(note !== e.note)
  const act = async (f: () => Promise<Enquiry | null>, done: string) => { setBusy(true); try { const n = await f(); toast(done); await onChange(n) } catch (x) { toast(errMsg(x), 'error'); await onStale() } finally { setBusy(false) } }
  const patch = (p: { state?: EnquiryState; note?: string }, done: string) => act(() => marketApi.patch(e, { ...(note !== e.note ? { note } : {}), ...p }), done)
  return (
    <article className="card market-one">
      <header><div><h2>{e.name}</h2><p className="muted">{e.ref} · {formatDate(e.createdAt)}</p></div><Button size="sm" variant="ghost" icon="close" aria-label="Close this enquiry" onClick={onBack} /></header>
      <dl>
        <dt>Wants</dt><dd>{labelOf(PURPOSES, e.purpose)}</dd>
        {e.email ? <><dt>Email</dt><dd><a href={`mailto:${encodeURIComponent(e.email)}?subject=${encodeURIComponent(`Your enquiry ${e.ref}`)}`}>{e.email}</a></dd></> : null}
        {e.phone ? <><dt>Phone</dt><dd><a href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>{e.phone}</a></dd></> : null}
        {e.items.length ? <><dt>Things</dt><dd><ul>{e.items.map((i) => <li key={i.id}>{i.qty} × {i.title} <span className="muted">({priceText(i.price, i.guide)})</span></li>)}</ul></dd></> : null}
        {e.wish ? <><dt>To be made</dt><dd>{wishText(e.wish)}</dd></> : null}
        {e.message ? <><dt>Message</dt><dd className="market-message">{e.message}</dd></> : null}
      </dl>
      <Segmented label="State" value={e.state} onChange={(s) => { if (!busy && s !== e.state) void patch({ state: s }, `Marked as ${STATE[s].label.toLowerCase()}`) }} options={ENQUIRY_STATES.map((s) => ({ value: s, label: STATE[s].label }))} />
      <Payment e={e} />
      <Field label="Note for the workshop" hint="The visitor does not see it."><Textarea rows={3} maxLength={LIMITS.note} value={note} onChange={(x) => setNote(x.target.value)} /></Field>
      <ButtonRow align="start" destructive={<Button variant="danger" disabled={busy} onClick={async () => { if (await confirm({ title: `Delete enquiry ${e.ref}?`, body: 'The visitor’s name, contact details and message are removed for good. They cannot be brought back. Files you exported earlier are not changed.', confirmLabel: 'Delete for good', danger: true })) void act(async () => { await marketApi.remove(e.id); return null }, 'Deleted') }}>Delete</Button>}>
        <Button variant="primary" disabled={busy || note === e.note} onClick={() => void patch({ note }, 'Note saved')}>Save note</Button>
      </ButtonRow>
    </article>
  )
}
