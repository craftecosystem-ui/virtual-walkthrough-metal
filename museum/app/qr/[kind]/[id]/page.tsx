import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { bcp47 } from '../../../../src/metal/i18n/core'
import '../../../../src/metal/i18n/fonts.css'
import { spoken, titled, type Search, type Spoken } from '../../../../src/metal/i18n/page'
import { ZONES, type ZoneId } from '../../../../src/metal/world/plan'
import { deepLinkUrl, type LinkKind } from '../../../../src/museum/share/deepLink'
import { encodeQR, qrSvgPath } from '../../../../src/museum/share/qr'
import { publishedContent } from '../../../content'
import { PrintButton } from '../../../guide/PrintButton'
import '../../qr.css'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ kind: string; id: string }>; searchParams: Search }

async function origin(): Promise<string> {
  const env = process.env.NEXT_PUBLIC_SITE_URL
  if (env) return env.replace(/\/+$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (/^(localhost|127\.|\[::1\])/.test(host) ? 'http' : 'https')
  return `${proto}://${host}`
}

async function resolve(kindRaw: string, idRaw: string) {
  if (kindRaw !== 'zone' && kindRaw !== 'object') return null
  const kind: LinkKind = kindRaw, id = decodeURIComponent(idRaw)
  if (kind === 'zone') return ZONES.some((z) => z.id === id) ? { kind, id, title: (w: Spoken['w']) => w.room(id as ZoneId).name } : null
  const piece = (await publishedContent()).pieces.find((p) => p.id === id)
  return piece?.title ? { kind, id, title: (w: Spoken['w']) => w.work(piece).title } : null
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { w, p } = await spoken(searchParams)
  const { kind, id } = await params
  const it = await resolve(kind, id)
  return { title: titled(w, it ? p('label.page', { title: it.title(w) }) : p('label.none')), robots: { index: false, follow: false } }
}

export default async function QrLabelPage({ params, searchParams }: Props) {
  const { kind, id } = await params
  const it = await resolve(kind, id)
  if (!it) notFound()
  const sp = await searchParams, { w, p, chosen } = await spoken(searchParams), title = it.title(w)
  const size = sp.size === 'large' ? 'large' : 'small'
  const url = deepLinkUrl(it.kind, it.id, await origin()), lang = chosen ? `&lang=${chosen}` : ''
  const qr = encodeQR(url)
  const n = qr.size + 8
  return (
    <main className={`qr-page qr-page--${size} st-tongue`} lang={bcp47(w.lang)} dir={w.dir}>
      <div className="qr-tools">
        <PrintButton label={p('label.print')} />
        <a className="qr-tool" href={`?size=${size === 'large' ? 'small' : 'large'}${lang}`}>
          {size === 'large' ? p('label.small') : p('label.large')}
        </a>
        <a className="qr-tool" href={url}>
          {p('label.open')}
        </a>
      </div>
      <article className="qr-label" aria-label={p('label.of', { title })}>
        <svg className="qr-label__code" viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label={p('label.code', { title })}>
          <rect width={n} height={n} fill="#fff" />
          <path d={qrSvgPath(qr)} fill="#1f1b17" />
        </svg>
        <div className="qr-label__text">
          <div className="qr-label__kicker">{p(it.kind === 'zone' ? 'label.room' : 'label.work')} · {w.t('entry.name')}</div>
          <h1 className="qr-label__title">{title}</h1>
          <p className="qr-label__cta">{p('label.scan')}</p>
          <p className="qr-label__url">{url.replace(/^https?:\/\//, '')}</p>
        </div>
      </article>
    </main>
  )
}
