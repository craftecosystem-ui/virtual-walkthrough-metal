'use client'
import { useEffect, useRef, useState } from 'react'
import { PROVIDERS, type Provider, type PublicOrder } from '../../../../src/metal/market/pay'
import { priceText } from '../../../../src/metal/market/types'

const HEAD = { open: 'Your bill', paid: 'Paid. Thank you.', refunded: 'The money was returned', cancelled: 'This bill was cancelled' }
export function PayView({ token, start, back }: { token: string; start: PublicOrder; back: boolean }) {
  const [o, setO] = useState(start), [busy, setBusy] = useState<Provider | null>(null), [err, setErr] = useState(''), [asking, setAsking] = useState(back && start.state === 'open'), tries = useRef(0), sum = (minor: number) => priceText({ minor, currency: o.currency })
  useEffect(() => {
    if (!asking) return
    const t = setTimeout(async () => {
      const r = await fetch(`/api/market/orders/${token}`).catch(() => null), n = r?.ok ? ((await r.json()) as PublicOrder) : null
      if (n) setO(n)
      if (++tries.current >= 5 || (n && n.state !== 'open')) setAsking(false)
      again((k) => k + 1)
    }, 2500)
    return () => clearTimeout(t)
  })
  const [, again] = useState(0)
  async function pay(provider: Provider) {
    if (busy) return
    setBusy(provider); setErr('')
    try {
      const r = await fetch(`/api/market/orders/${token}/pay`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider }) }), b = (await r.json().catch(() => null)) as { url?: string; error?: string } | null
      if (r.ok && b?.url) { location.assign(b.url); return }
      setErr(b?.error ?? 'Something went wrong. Nothing was paid. Please try again.')
      if (r.status === 409) { const n = await fetch(`/api/market/orders/${token}`); if (n.ok) setO((await n.json()) as PublicOrder) }
    } catch { setErr('The museum could not be reached. Nothing was paid. Please try again.') }
    setBusy(null)
  }
  return (
    <section className="mk-thanks mk-bill">
      <h1>{HEAD[o.state]}</h1>
      <p className="mk-soft">Number {o.ref}</p>
      <table><tbody>{o.lines.map((l, i) => <tr key={i}><th scope="row">{l.qty > 1 ? `${l.qty} × ` : ''}{l.title}</th><td>{sum(l.qty * l.minor)}</td></tr>)}</tbody><tfoot><tr><th scope="row">Together</th><td>{sum(o.amount)}</td></tr></tfoot></table>
      {o.state === 'paid' && <p className="mk-lead">The payment company has confirmed it. The workshop writes to you about delivery. Please keep your number.</p>}
      {o.state === 'refunded' && <p className="mk-lead">The payment company sends it back the way it came, usually within a few days.</p>}
      {o.state === 'cancelled' && <p className="mk-lead">Nothing can be paid on it. If you did not expect this, please write to the workshop.</p>}
      {o.state === 'open' && <>
        {asking ? <p className="mk-note" role="status">Asking the payment company whether it has been paid…</p> : back && <p className="mk-note" role="status">No payment has arrived. If you have paid, open this page again in a few minutes; do not pay twice.</p>}
        {o.test && <p className="mk-note"><strong>This is a trial.</strong> No real money moves, and nothing is sold.</p>}
        {o.providers.length ? <><p className="mk-lead">Choose how to pay. You are taken to that company’s own page, and this museum never sees a card number.</p>
          <ul className="mk-ways">{PROVIDERS.filter((p) => o.providers.includes(p.id)).map((p) => <li key={p.id}><button type="button" className="mk-way" disabled={asking} aria-disabled={!!busy} onClick={() => void pay(p.id)}><b>{busy === p.id ? 'Opening…' : p.label}</b><span>{p.line}</span></button></li>)}</ul></> : <p className="mk-lead">Paying is not possible here at the moment. Please write to the workshop and give your number.</p>}
      </>}
      {err && <p className="mk-err" role="alert">{err}</p>}
      <p className="mk-row"><a className="mk-btn" href="/bazaar">Back to the bazaar</a></p>
    </section>
  )
}
