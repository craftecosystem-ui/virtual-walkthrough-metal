'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { useT } from '../i18n'
import { IconArrowRight, IconClose } from './icons'
import { setPage } from './session'

export function Drawer({ title, kicker, back = true, children }: { title: string; kicker?: string; back?: boolean; children: ReactNode }) {
  const { t } = useT(), head = useRef<HTMLHeadingElement>(null), close = () => setPage({ sheet: null })
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null; head.current?.focus({ preventScroll: true })
    return () => { if (was?.isConnected && was !== document.body) was.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], [aria-expanded="true"] + .ui-quality__menu')) { e.stopPropagation(); setPage({ sheet: null }) } }
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true)
  }, [])
  return (
    <aside className="ui-drawer ui-panel" role="dialog" aria-labelledby="ui-drawer-title">
      <div className="ui-info__grip" aria-hidden="true" />
      <header className="ui-drawer__head">
        {back ? <button type="button" className="ui-kicker st-back" onClick={() => setPage({ sheet: 'menu' })}><IconArrowRight />{t('panel.title')}</button> : <div className="ui-kicker">{kicker}</div>}
        <h2 id="ui-drawer-title" className="ui-drawer__title" ref={head} tabIndex={-1}>{title}</h2>
        <button type="button" className="ui-icon-btn ui-drawer__close" aria-label={t('sheet.close')} onClick={close}><IconClose /></button>
      </header>
      <div className="ui-drawer__body">{children}</div>
    </aside>
  )
}
