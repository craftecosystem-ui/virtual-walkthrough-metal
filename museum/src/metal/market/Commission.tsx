'use client'
/** Something made for the visitor: a kind, a metal, a size next to a person, a finish and words. It fills the enquiry; it promises nothing. */
import { useId, useState } from 'react'
import { useWords } from './speak'
import { fitting } from './offer'
import { Go, useHost, useOffer } from './parts'
import { setWish, useBasket } from './store'
import { LIMITS, TALL, type Wish } from './types'
import { tallIn, type MarketKey } from './words'

/** Each drawn 100 high on a base line at y = 100; `w` is its width. */
const SHAPE: Record<Wish['kind'], { w: number; d: string }> = {
  figure: { w: 72, d: 'M36 2c7 0 11 6 11 13 0 5-2 9-5 11 11 2 16 9 17 20l2 16 9 11c3 5 0 10-5 10H7c-5 0-8-5-5-10l9-11 2-16c1-11 6-18 17-20-3-2-5-6-5-11 0-7 4-13 11-13ZM2 86h68v14H2Z' },
  animal: { w: 128, d: 'M12 34c2-12 13-17 23-14 6-9 17-8 20 0 14-4 36-5 50 3 12 7 15 22 14 38l4 22h-6l-4-16-3 17v16H92V78c-12 4-28 4-40 0v22H34V72c-7-5-10-12-10-19-8 2-14-2-13-9 4 3 8 2 10-1-5-1-9-4-9-9Z' },
  vessel: { w: 124, d: 'M4 8h116v11h-6c0 34-17 56-37 63v8h15v10H32V90h15v-8C27 75 10 53 10 19H4Z' },
  screen: { w: 72, d: `M0 0h72v100H0Z${Array.from({ length: 24 }, (_, i) => { const x = 15 + (i % 4) * 14, y = 14 + Math.floor(i / 4) * 14.4; return `M${x} ${y - 5.6}l5.4 5.6-5.4 5.6-5.4-5.6Z` }).join('')}` },
  panel: { w: 74, d: 'M0 0h74v100H0ZM9 92h56V44C65 26 52 16 37 9 22 16 9 26 9 44ZM37 32c6 0 9 5 9 10 0 4-2 7-4 8 8 2 12 8 12 16v18H20V66c0-8 4-14 12-16-2-1-4-4-4-8 0-5 3-10 9-10Z' },
  tablet: { w: 66, d: 'M0 18C10 18 14 4 33 0c19 4 23 18 33 18v82H0ZM12 34h42v3H12ZM12 46h42v3H12ZM12 58h42v3H12ZM12 70h28v3H12Z' },
  other: { w: 82, d: 'M8 30 30 6l34-4 16 26-4 40 4 32H2l8-34Z' },
}
const TINT: Record<Wish['stone'], [string, string]> = { brass: ['#d3a548', '.06'], bronze: ['#9c6b35', '.08'], copper: ['#c87447', '.07'], iron: ['#5d6064', '.4'], silver: ['#d5d8da', '.05'], bidri: ['#2f3034', '.5'], advise: ['#a08f7b', '.09'] }
const ROUGH: Record<Wish['finish'], number> = { tooled: 5, smooth: 1.4, polished: 0.5, advise: 2 }
const PERSON = 170
function Scale({ w }: { w: Wish }) {
  const { g } = useWords()
  const id = useId().replace(/[^\w-]/g, ''), s = SHAPE[w.kind], k = w.height / 100, wide = s.w * k, high = Math.max(PERSON, w.height) * 1.1, span = Math.max(high * 0.95, wide + 130), left = -(span - wide - 88) / 2 - 80, [tint, freq] = TINT[w.stone]
  return (
    <svg className="mk-scale" viewBox={`${left} ${-high} ${span} ${high * 1.06}`} role="img" aria-label={g('wish.scale', { height: tallIn(g, w.height), person: tallIn(g, PERSON) })}>
      <defs>
        <filter id={`s${id}`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves="4" seed="7" result="n" />
          <feDiffuseLighting in="n" surfaceScale={ROUGH[w.finish]} diffuseConstant="1.15" lightingColor="#fff" result="l"><feDistantLight azimuth="225" elevation="58" /></feDiffuseLighting>
          <feBlend in="SourceGraphic" in2="l" mode="multiply" result="b" /><feComposite in="b" in2="SourceAlpha" operator="in" />
        </filter>
        <linearGradient id={`g${id}`} x1="0" x2="1" y2=".35"><stop stopColor="#fff" stopOpacity={w.finish === 'polished' ? 0.5 : 0.2} /><stop offset=".4" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopOpacity=".5" /></linearGradient>
      </defs>
      <path className="mk-scale__floor" d={`M${left} 0H${left + span}`} />
      <g className="mk-scale__person" transform="translate(-48)"><ellipse cy="-157" rx="9" ry="12.5" /><path d="M-6-146c-2 6-15 5-17 13l-4 33-1 21h6l4-20 5-22-1 28 2 44-1 44-5 5h15l1-7 2-53 2 53 1 7h15l-5-5-1-44 2-44-1-28 5 22 4 20h6l-1-21-4-33c-2-8-15-7-17-13Z" /></g>
      <g transform={`translate(0 ${-w.height}) scale(${k})`} fillRule="evenodd"><path d={s.d} fill={tint} filter={`url(#s${id})`} /><path d={s.d} fill={`url(#g${id})`} /></g>
    </svg>
  )
}

const START: Wish = { kind: 'vessel', stone: 'brass', height: 30, finish: 'smooth', inscription: '' }
function Choice<T extends string>({ name, label, list, value, set, note }: { name: string; label: string; list: readonly { id: T; key: MarketKey }[]; value: T; set: (v: T) => void; note?: string }) {
  const { g } = useWords()
  return <fieldset className="mk-choice"><legend>{label}</legend>{list.map((o) => <label key={o.id}><input type="radio" name={name} checked={value === o.id} onChange={() => set(o.id)} /><span>{g(o.key)}</span></label>)}{note && <p className="mk-soft">{note}</p>}</fieldset>
}
export function Commission({ heading: H = 'h1' }: { heading?: 'h1' | 'h2' | 'h3' }) {
  const { w: tongue, g } = useWords(), saved = useBasket().wish, [edit, setEdit] = useState<Wish | null>(null), offer = useOffer(), w = fitting(edit ?? saved ?? START, offer), put = (p: Partial<Wish>) => setEdit({ ...w, ...p }), host = useHost(), id = useId()
  const [tint] = TINT[w.stone]
  return (
    <form className="mk-make" onSubmit={(e) => { e.preventDefault(); setWish({ ...w, inscription: w.inscription.trim() }); if (host.go) host.go({ at: 'basket' }); else location.assign(host.href({ at: 'basket' })) }}>
      <div className="mk-make__see"><div className="mk-niche mk-niche--wide"><Scale w={w} /></div>
        <label className="mk-range" htmlFor={`${id}-h`}><span>{g('wish.height')} <b>{tallIn(g, w.height)}</b></span><input id={`${id}-h`} type="range" min={TALL.min} max={offer.tallest} step={5} value={w.height} aria-valuetext={tallIn(g, w.height)} onChange={(e) => put({ height: +e.target.value })} /></label>
        <p className="mk-soft">{g('wish.person', { person: tallIn(g, PERSON) })}</p>
      </div>
      <div className="mk-make__say">
        <H tabIndex={-1} data-head>{g('market.make')}</H>
        <p className="mk-lead">{g('wish.lead')}</p>
        <Choice name="mk-kind" label={g('wish.what')} list={offer.kinds} value={w.kind} set={(kind) => put({ kind })} />
        <Choice name="mk-stone" label={g('wish.which')} list={offer.stones} value={w.stone} set={(stone) => put({ stone })} note={g('wish.which.note')} />
        <Choice name="mk-finish" label={g('wish.feel')} list={offer.finishes} value={w.finish} set={(finish) => put({ finish })} />
        <label className="mk-field"><span>{g('wish.words')}</span><input maxLength={LIMITS.inscription} value={w.inscription} onChange={(e) => put({ inscription: e.target.value })} /></label>
        {w.inscription.trim() && <p className="mk-cut" style={{ backgroundColor: tint, ...(w.stone === 'iron' || w.stone === 'bidri' ? { color: '#f1eadc', textShadow: '0 -1px 0 rgb(0 0 0 / .6)' } : null) }} aria-hidden="true">{w.inscription}</p>}
        <p className="mk-row"><button type="submit" className="mk-go">{saved ? g('wish.keep') : g('wish.put')}</button><Go to={{ at: 'browse' }} className="mk-btn">{tongue.t('shared.back')}</Go></p>
      </div>
    </form>
  )
}
