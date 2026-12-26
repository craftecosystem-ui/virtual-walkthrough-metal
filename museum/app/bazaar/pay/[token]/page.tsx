import type { Metadata } from 'next'
import { orderFor } from '../../../../src/server/handlers/orders'
import { services } from '../../../../src/server/services'
import type { PublicOrder } from '../../../../src/metal/market/pay'
import { Shell } from '../../Shell'
import { PayView } from './PayView'

export const metadata: Metadata = { title: 'Payment', robots: { index: false, follow: false }, referrer: 'no-referrer' }
export const dynamic = 'force-dynamic'
export default async function PayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, unknown>> }) {
  let o: PublicOrder | null = null, down = false
  try { o = await orderFor((await services()).db, (await params).token) } catch (e) { down = true; console.error('[bazaar] an order could not be read:', (e as { code?: string }).code ?? 'unknown') }
  if (!o) return <Shell><h1>{down ? 'Please try again in a minute' : 'This payment link does not exist'}</h1><p className="mk-lead" style={{ marginTop: 18 }}>{down ? 'The bill could not be read. Nothing has been charged by opening this page.' : 'Please check that the whole address was copied, or ask the workshop for a new one.'}</p></Shell>
  return <Shell><PayView token={(await params).token} start={o} back={'back' in (await searchParams)} /></Shell>
}
