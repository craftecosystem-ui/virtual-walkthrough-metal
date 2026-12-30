'use client'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { preconnect } from 'react-dom'
import type { Row } from '../sutradhar/reach'
import { host } from '../engine/direct'
import { dress } from '../i18n'
import { cleanRows, hold, stand } from '../sutradhar/lines'
import { dressPanels } from '../sutradhar/look'
import { Shell } from './Threshold'
import './entry.css'
import './atmosphere.css'
import './stone-ui.css'
import './pointers.css'
import './rtl.css'
import './tongues.css'
import '../i18n/fonts.css'

const App = dynamic(() => import('./StoneApp'), { ssr: false, loading: () => <main className="st"><div className="ui-root"><Shell progress={0} /></div></main> })
/** `values`: what the curators have set, there before anything of the museum asks for it; `id`: the exhibition's own, for what is set for it alone. */
export function StoneClient({ exhibition, id, values }: { exhibition?: string; id: string; values?: readonly Row[] }) {
  useState(() => { if (typeof window !== 'undefined') { hold(cleanRows(values)); stand({ exhibition: id }); dress(id); dressPanels() } return null })
  if (host) preconnect(host, { crossOrigin: 'anonymous' })
  return <App exhibition={exhibition} />
}
