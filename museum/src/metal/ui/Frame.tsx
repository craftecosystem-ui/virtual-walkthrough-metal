'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { useT } from '../i18n'
import { IconClose } from './icons'
import { setPage } from './session'

export function SheetFrame({ title, kicker, children, wide, full, narrow, onClose = () => setPage({ sheet: null }) }: { title: string; kicker?: string; children: ReactNode; wide?: boolean; full?: boolean; narrow?: boolean; onClose?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { t } = useT()
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} data-ui className={`st-sheet${wide ? ' st-sheet--wide' : ''}${full ? ' st-sheet--full' : ''}${narrow ? ' st-sheet--narrow' : ''}`} aria-labelledby="st-sheet-title" onCancel={(e) => { if (e.target === ref.current) onClose() }} onClose={(e) => { if (e.target === ref.current && !ref.current?.open) onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="st-sheet__in">
        <header className="st-sheet__head"><div>{kicker && <p className="ui-kicker">{kicker}</p>}<h2 id="st-sheet-title">{title}</h2></div><button type="button" className="ui-icon-btn" aria-label={t('sheet.close')} onClick={onClose}><IconClose /></button></header>
        {children}
      </div>
    </dialog>
  )
}
export const Keys = ({ text }: { text: string }) => <>{text.split(/\[([^\]]+)\]/).map((s, i) => (i % 2 ? <kbd className="ui-kbd" key={i}>{s}</kbd> : s))}</>
