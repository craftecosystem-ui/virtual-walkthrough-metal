import { useCallback, useEffect, useState } from 'react'
import { PROVIDERS, total, type Line, type OrderState } from '../../../../metal/market/pay'
import { CURRENCIES, labelOf, priceText, type Currency, type Enquiry } from '../../../../metal/market/types'
import { Badge, Button, Field, Input, Select, errMsg, formatDate, useConfirm, useToast, type BadgeTone } from '../../../ui'
import { marketApi, type Orders } from './api'
import { toMajor, toMinor } from './money'

const STATE: Record<OrderState, { label: string; tone: BadgeTone }> = { open: { label: 'Not paid yet', tone: 'warn' }, paid: { label: 'Paid', tone: 'ok' }, refunded: { label: 'Money returned', tone: 'neutral' }, cancelled: { label: 'Cancelled', tone: 'neutral' } }
interface Draft { id?: string; title: string; qty: string; price: string }
const blank: Draft = { title: '', qty: '1', price: '' }

export function Payment({ e }: { e: Enquiry }) {
  const [d, setD] = useState<Orders | null>(null), [bad, setBad] = useState(''), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), first = e.items.find((i) => i.price)?.price?.currency ?? 'INR', [currency, setCurrency] = useState<Currency>(first), toast = useToast(), confirm = useConfirm()
  const [lines, setLines] = useState<Draft[]>(() => [...e.items.map((i) => ({ id: i.id, title: i.title, qty: String(i.qty), price: i.price && i.price.currency === first ? toMajor(i.price.minor, first) : '' })), { ...blank, title: 'Delivery' }])
  const load = useCallback(async () => { try { setD(await marketApi.orders(e.id)); setBad('') } catch (x) { setBad(errMsg(x)) } }, [e.id])
  useEffect(() => { void load() }, [load])
  const put = (k: number, p: Partial<Draft>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...p } : l)))
  const read = lines.filter((l) => l.price.trim()).map((l) => ({ ...(l.id ? { id: l.id } : {}), title: l.title.trim(), qty: Number(l.qty), minor: toMinor(l.price, currency) })), right = read.length > 0 && read.every((l) => l.title && Number.isInteger(l.qty) && l.qty > 0 && l.minor), ways = d?.ways.filter((w) => w.ready && w.currencies.includes(currency)) ?? []
  const act = async (f: () => Promise<unknown>, done: string) => { setBusy(true); try { await f(); toast(done); setOpen(false) } catch (x) { toast(errMsg(x), 'error') } finally { setBusy(false); await load() } }
  const copy = async (token: string) => { try { await navigator.clipboard.writeText(`${location.origin}/bazaar/pay/${token}`); toast('Link copied. Send it from your own email or phone.') } catch { toast('The browser did not allow copying. Open the link and copy its address.', 'error') } }
  return (
    <section className="market-pay" aria-label="Payment">
      <h3>Payment</h3>
      {bad ? <p className="field-error" role="alert">{bad}</p> : null}
      {d?.orders.map((o) => (
        <div key={o.id} className="market-bill">
          <p><strong>{priceText({ minor: o.amount, currency: o.currency })}</strong> <Badge tone={STATE[o.state].tone}>{STATE[o.state].label}</Badge>{o.test && o.attempts.length ? <> <Badge tone="warn">Test: no real money</Badge></> : null}</p>
          <small className="muted">{o.lines.map((l) => `${l.qty} × ${l.title}`).join(', ')} · asked {formatDate(o.createdAt)}{o.paidAt ? ` · paid ${formatDate(o.paidAt)}` : ''}</small>
          {o.attempts.filter((a) => a.state === 'paid').map((a) => <small key={a.ref}>{labelOf(PROVIDERS, a.provider)} {a.payment ?? a.ref}{a.refunded ? `, ${priceText({ minor: a.refunded, currency: o.currency })} returned` : ''}</small>)}
          {o.look ? <p className="field-error">{o.look}</p> : null}
          {o.state === 'open' ? <span className="btn-row"><Button size="sm" onClick={() => void copy(o.token)}>Copy the pay link</Button><a className="btn btn-ghost btn-sm" href={`/bazaar/pay/${o.token}`} target="_blank" rel="noreferrer">Open it</a><Button size="sm" variant="ghost" disabled={busy} onClick={async () => { if (await confirm({ title: 'Cancel this request for payment?', body: 'The link stops working.', confirmLabel: 'Cancel it', danger: true })) void act(() => marketApi.cancel(o.id), 'Cancelled') }}>Cancel it</Button></span> : null}
        </div>
      ))}
      {d && !d.ways.some((w) => w.ready) ? <p className="muted">No payment company is set up yet, so nobody can pay here. The keys of Razorpay, Stripe or PayPal go into the site’s settings: see docs/PAYMENTS.md.</p> : null}
      {!open ? (d?.ways.some((w) => w.ready) ? <div><Button onClick={() => setOpen(true)}>Ask for payment</Button></div> : null) : (
        <form onSubmit={(x) => { x.preventDefault(); if (right && ways.length) void act(() => marketApi.bill({ enquiry: e.id, currency, lines: read as Line[] }), 'Ready. Copy the pay link and send it.') }}>
          <Field label="Currency" group>{(w) => <Select {...w} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>
          {lines.map((l, k) => <div key={k} className="market-line"><Field label="For"><Input maxLength={120} value={l.title} onChange={(x) => put(k, { title: x.target.value })} /></Field><Field label="How many"><Input inputMode="numeric" value={l.qty} onChange={(x) => put(k, { qty: x.target.value })} /></Field><Field label="Price of one"><Input inputMode="decimal" value={l.price} onChange={(x) => put(k, { price: x.target.value })} /></Field></div>)}
          <p className="muted">{right ? <>Together <strong>{priceText({ minor: total(read as Line[]), currency })}</strong>. </> : 'A line without a price is left out. '}{ways.length ? `Can be paid through ${ways.map((w) => labelOf(PROVIDERS, w.id)).join(', ')}.` : `None of the payment companies set up here takes ${currency}.`}</p>
          <span className="btn-row"><Button type="submit" variant="primary" disabled={busy || !right || !ways.length}>Make the pay link</Button><Button variant="ghost" onClick={() => setLines([...lines, blank])}>Add a line</Button><Button variant="ghost" onClick={() => setOpen(false)}>Not now</Button></span>
        </form>
      )}
    </section>
  )
}
