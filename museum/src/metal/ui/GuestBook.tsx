'use client'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { api, ApiError, type Comment } from '../../museum/api/client'
import { figured, useT, type Key } from '../i18n'
import { setting } from '../sutradhar/lines'
import { signOut, useDesk } from './desk'
import { Drawer } from './Drawer'
import { setPage } from './session'

export function Thread({ work }: { work?: string }) {
  const MAX = setting('visitors', 'commentsLongest')
  const { t, lang } = useT(), { user, online } = useDesk(), [list, setList] = useState<Comment[] | null>(null), [shut, setShut] = useState(false), [text, setText] = useState(''), [said, setSaid] = useState<Key | null>(null), [busy, setBusy] = useState(false), id = useId()
  useEffect(() => {
    if (!online) return
    let on = true; setList(null); setShut(false); setSaid(null)
    api.comments.list(work ? { kind: 'object', id: work } : undefined).then((l) => { if (on) setList(Array.isArray(l) ? l : []) }).catch(() => { if (on) setShut(true) })
    return () => { on = false }
  }, [work, online])
  if (online === null) return <p className="st-hint" role="status">{t('book.loading')}</p>
  if (!online || shut) return <p className="st-hint">{t('book.closed')}</p>
  const post = async (e: FormEvent) => {
    e.preventDefault(); const body = text.trim(); if (!body || busy) return
    setBusy(true); setSaid(null)
    try {
      const c = (await api.comments.post(body, work ? { kind: 'object', id: work } : undefined)) as Comment & { pending?: boolean }
      setText(''); setSaid(c.pending === false ? 'book.thanks' : 'book.pending'); if (c.pending === false) setList((l) => [c, ...(l ?? [])])
    } catch (x) { const s = x instanceof ApiError ? x.status : 0; setSaid(s === 429 ? 'book.fast' : s === 401 ? 'book.signin' : 'account.offline') } finally { setBusy(false) }
  }
  return (
    <div className="st-book">
      {user ? <form className="st-form" onSubmit={(e) => void post(e)}>
        <label htmlFor={id}>{t('book.write')}</label><textarea id={id} value={text} maxLength={MAX} rows={work ? 2 : 3} onChange={(e) => setText(e.target.value)} />
        <p className="st-row"><button type="submit" className="st-btn st-btn--lit" disabled={busy || !text.trim()}>{t(busy ? 'account.wait' : 'book.post')}</button><span className="st-hint">{MAX - text.length < 200 ? t('book.left', { n: MAX - text.length }) : t('account.as', { name: user.displayName })}</span></p>
      </form> : <p><button type="button" className="st-btn" onClick={() => setPage({ sheet: 'account' })}>{t('book.signin')}</button></p>}
      <p role="status" className="st-book__said">{said && t(said)}</p>
      {list === null ? <p className="st-hint">{t('book.loading')}</p> : list.length === 0 ? <p className="st-hint">{t('book.empty')}</p>
        : <ol>{list.map((c) => <li key={c.id}><p>{c.body}</p><small>{c.displayName || t('live.visitor')}, <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleDateString(figured(lang), { day: 'numeric', month: 'long', year: 'numeric' })}</time></small></li>)}</ol>}
    </div>
  )
}
export function BookSheet() {
  const { t } = useT(), { user } = useDesk()
  return <Drawer title={t('book.title')}><p>{t('book.lead')}</p><Thread />{user && <p className="st-row st-book__out"><button type="button" className="st-btn" onClick={() => void signOut()}>{t('account.out')}</button></p>}</Drawer>
}
