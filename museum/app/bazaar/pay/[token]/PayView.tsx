'use client'
import { useEffect, useRef, useState } from 'react'
import { PROVIDERS, type Provider, type PublicOrder } from '../../../../src/metal/market/pay'
import { useTo } from '../../../../src/metal/market/parts'
import { useWords } from '../../../../src/metal/market/speak'
import { priceIn, titleIn, toldIn, type Told } from '../../../../src/metal/market/words'

export function PayView({ token, start, back }: { token: string; start: PublicOrder; back: boolean }) {
  const { w, g } = useWords(), to = useTo()
  const [o, setO] = useState(start), [busy, setBusy] = useState<Provider | null>(null), [err, setErr] = useState<Told | null>(null), [asking, setAsking] = useState(back && start.state === 'open'), tries = useRef(0), sum = (minor: number) => priceIn(g, { minor, currency: o.currency })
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
    setBusy(provider); setErr(null)
    try {
      const r = await fetch(`/api/market/orders/${token}/pay`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ provider, lang: g.lang }) }), b = (await r.json().catch(() => null)) as { url?: string; error?: string; key?: string; vars?: Told['vars'] } | null
      if (r.ok && b?.url) { location.assign(b.url); return }
      setErr(b?.error ? { message: b.error, key: b.key, vars: b.vars } : { message: '', key: 'pay.no.wrong' })
      if (r.status === 409) { const n = await fetch(`/api/market/orders/${token}`); if (n.ok) setO((await n.json()) as PublicOrder) }
    } catch { setErr({ message: '', key: 'pay.no.reached' }) }
    setBusy(null)
  }
  return (
    <section className="mk-thanks mk-bill">
      <h1>{g(`pay.${o.state}`)}</h1>
      <p className="mk-soft">{g('pay.number', { ref: o.ref })}</p>
      <table><tbody>{o.lines.map((l, i) => <tr key={i}><th scope="row">{l.qty > 1 ? `${w.num(l.qty)} × ` : ''}{titleIn(g, l.title)}</th><td>{sum(l.qty * l.minor)}</td></tr>)}</tbody><tfoot><tr><th scope="row">{g('pay.sum')}</th><td>{sum(o.amount)}</td></tr></tfoot></table>
      {o.state === 'paid' && <p className="mk-lead">{g('pay.paid.text')}</p>}
      {o.state === 'refunded' && <p className="mk-lead">{g('pay.refunded.text')}</p>}
      {o.state === 'cancelled' && <p className="mk-lead">{g('pay.cancelled.text')}</p>}
      {o.state === 'open' && <>
        {asking ? <p className="mk-note" role="status">{g('pay.asking')}</p> : back && <p className="mk-note" role="status">{g('pay.notyet')}</p>}
        {o.test && <p className="mk-note"><strong>{g('pay.trial')}</strong> {g('pay.trial.text')}</p>}
        {o.providers.length ? <><p className="mk-lead">{g('pay.choose')}</p>
          <ul className="mk-ways">{PROVIDERS.filter((p) => o.providers.includes(p.id)).map((p) => <li key={p.id}><button type="button" className="mk-way" disabled={asking} aria-disabled={!!busy} onClick={() => void pay(p.id)}><b>{busy === p.id ? g('pay.opening') : p.label}</b><span>{g(p.key)}</span></button></li>)}</ul></> : <p className="mk-lead">{g('pay.none')}</p>}
      </>}
      {err && <p className="mk-err" role="alert">{toldIn(g, err)}</p>}
      <p className="mk-row"><a className="mk-btn" href={to('/bazaar')}>{g('market.back')}</a></p>
    </section>
  )
}
