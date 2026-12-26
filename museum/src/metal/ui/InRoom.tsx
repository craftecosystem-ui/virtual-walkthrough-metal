'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../i18n'
import { BY_PERMISSION, type Piece } from '../world/collection'
import type { Room } from '../xr/ar'

type Way = 'glass' | 'look' | null
let asked: Promise<Way> | null = null
const way = () => (asked ??= (async (): Promise<Way> => {
  if (document.createElement('a').relList.supports?.('ar')) return 'look'
  try { return (await navigator.xr?.isSessionSupported('immersive-ar')) ? 'glass' : null } catch { return null }
})())

export function InRoom({ piece }: { piece: Piece }) {
  const [can, setCan] = useState<Way>(null), [state, setState] = useState<'idle' | 'busy' | 'looking' | 'found' | 'placed' | 'failed'>('idle'), [file, setFile] = useState(''), [size, setSize] = useState(() => Math.min(piece.height, 0.45)), root = useRef<HTMLDivElement>(null), room = useRef<Room | null>(null), { t } = useT()
  useEffect(() => { let on = true; void way().then((w) => { if (on) setCan(w) }); return () => { on = false; room.current?.end() } }, [])
  useEffect(() => () => { if (file) URL.revokeObjectURL(file) }, [file])
  if (!can || !piece.license || BY_PERMISSION.includes(piece.id)) return null
  const inside = state === 'looking' || state === 'found' || state === 'placed'
  const go = async () => {
    setState('busy')
    try {
      const ar = import('../xr/ar')
      if (can === 'look') { setFile(await (await ar).quickLookFile(piece)); setState('idle') }
      else room.current = await (await ar).openRoom(piece, root.current!, setState, (failed) => { room.current = null; setState(failed ? 'failed' : 'idle') })
    } catch { setState('failed') }
  }
  return (
    <>
      <p className="st-row">{file ? <a className="st-btn st-btn--lit st-ar__look" rel="ar" href={file}><img alt="" src="/brand/icon-512.png" width={1} height={1} />{t('ar.open')}</a>
        : <button type="button" className="st-btn" disabled={state === 'busy' || inside} onPointerEnter={() => void import('../xr/ar')} onClick={() => void go()}>{t(state === 'busy' ? 'ar.busy' : 'ar.start')}</button>}</p>
      <p className="st-hint" role="status">{state === 'failed' ? t('ar.failed') : !piece.real ? t('ar.unknown') : ''}</p>
      {createPortal(<div ref={root} className="st-ar" hidden={!inside}>
        <p role="status">{t(state === 'placed' ? 'ar.move' : state === 'found' ? 'ar.tap' : 'ar.look')}</p>
        <div>{!piece.real && <label onPointerDown={(e) => e.stopPropagation()}>{t('ar.size', { n: Math.round(size * 100) })}<input type="range" min={0.1} max={2} step={0.01} value={size} onChange={(e) => { setSize(+e.target.value); room.current?.size(+e.target.value) }} /></label>}
          <button type="button" className="st-go" onClick={() => room.current?.end()}>{t('ar.done')}</button></div>
      </div>, document.body)}
    </>
  )
}
