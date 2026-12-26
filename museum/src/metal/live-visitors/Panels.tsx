'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useStone } from '../engine/state'
import { useT } from '../i18n'
import { setting } from '../sutradhar/lines'
import { useDesk } from '../ui/desk'
import { setPrefs, usePrefs } from '../ui/prefs'
import { getPage, setPage, toast, visitPiece } from '../ui/session'
import { Switch } from '../ui/Sheets'
import { live, useLive } from './live'

export function LiveSection() {
  const v = useLive(), { t } = useT(), { company } = usePrefs(), { user } = useDesk(), may = !!user && user.role !== 'visitor' && setting('visitors', 'school')
  const lead = async () => { if (!(await live()?.lead())) toast(t('live.refused')) }
  return (
    <fieldset className="ui-a11y st-set"><legend className="ui-kicker">{t('live.title')}</legend>
      <Switch on={company} set={(c) => setPrefs({ company: c })} note={t('live.see.note')}>{t('live.see')}</Switch>
      {v && <p className="st-hint" role="status">{v.status === 'connecting' ? t('live.connecting') : v.status === 'lost' ? t('live.lost') : v.others === 0 ? t('live.alone') : v.others === 1 ? t('live.one') : t('live.many', { n: v.others })}</p>}
      {v && may && !v.leading && <p className="st-row"><button type="button" className="st-btn" disabled={v.starting || v.status !== 'online'} onClick={() => void lead()}>{t('live.host')}</button><span className="st-hint">{t('live.host.note')}</span></p>}
    </fieldset>
  )
}

export function LiveWatch() {
  const v = useLive(), { t } = useT(), call = v?.joined ? v.joined.id : v?.leading ? 'leading' : v?.tours.find((k) => !k.lost && !v.declined.includes(k.id))?.id
  useEffect(() => { if (!v?.note) return; toast(t(v.note.key, { name: v.note.name })); live()?.unnote() }, [v?.note, t])
  useEffect(() => { if (call && !getPage().sheet && !getPage().station && !getPage().shoot) setPage({ sheet: 'live' }) }, [call])
  return null
}
export function LiveTour() {
  const v = useLive(), { t, work } = useT(), shown = useStone((s) => s.pieces.find((p) => p.id === v?.showing && !p.held)), title = shown && work(shown).title, [talk, setTalk] = useState(false)
  if (!v) return null
  const s = live(), invite = !v.joined && !v.leading ? v.tours.find((k) => !k.lost && !v.declined.includes(k.id)) : null, on = v.joined
  if (invite) return <div className="st-tour" role="status"><p>{t('live.invite', { name: invite.name })}</p><p className="st-row"><button type="button" className="st-btn st-btn--lit" onClick={() => s?.join(invite.id)}>{t('live.join')}</button><button type="button" className="st-btn" onClick={() => s?.decline(invite.id)}>{t('live.notnow')}</button></p></div>
  if (!on && !v.leading) return null
  return (
    <section className="st-tour" aria-label={on ? t('live.with', { name: on.name }) : t('live.host')}>
      <p role="status">{v.status === 'lost' ? t('live.lost') : v.leading ? t('live.group', { n: v.leading.group }) : on!.lost ? t('live.waiting', { name: on!.name }) : v.following ? t('live.with', { name: on!.name }) : t('live.paused')}</p>
      {on && title && <p className="st-tour__now"><span>{t('live.showing', { title })}</span><button type="button" className="st-btn" onClick={() => { if (v.showing) visitPiece(v.showing, true) }}>{t('live.open')}</button></p>}
      {v.leading && v.leading.hands.length > 0 && <div><h3>{t('live.hands')}</h3><ul>{v.leading.hands.map((h) => <li key={h.id}><span>{h.name}</span><button type="button" className="st-btn" onClick={() => s?.seen(h.id)}>{t('live.ack')}</button></li>)}</ul></div>}
      <p className="st-row">
        {on && !v.following && <button type="button" className="st-btn st-btn--lit" onClick={() => s?.follow(true)}>{t('live.rejoin')}</button>}
        {on && <button type="button" className="st-btn" aria-pressed={v.hand} onClick={() => s?.raise(!v.hand)}>{t(v.hand ? 'live.handdown' : 'live.hand')}</button>}
        <button type="button" className="st-btn" aria-expanded={talk} onClick={() => setTalk(!talk)}>{t('live.chat')}{!talk && v.chat.length > 0 && ` (${v.chat.length})`}</button>
        <button type="button" className="st-btn" onClick={() => { if (on) s?.leave(); else void s?.stop() }}>{t(on ? 'live.leave' : 'live.stop')}</button>
      </p>
      {talk && <Talk />}
    </section>
  )
}
function Talk() {
  const v = useLive(), { t } = useT(), end = useRef<HTMLOListElement>(null), [text, setText] = useState(''), n = v?.chat.length ?? 0
  useEffect(() => { const el = end.current; if (el) el.scrollTop = el.scrollHeight }, [n])
  if (!v) return null
  const me = live()?.id, muted = v.muted && !v.leading, say = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; if (live()?.talk(text)) setText(''); else toast(t('live.slow')) }
  return (
    <div className="st-talk">
      <ol ref={end} role="log" tabIndex={0} aria-label={t('live.chat')}>{v.chat.map((c) => { const quiet = v.leading?.muted.includes(c.from); return (
        <li key={c.from + c.mid}><b>{c.from === me ? t('live.you') : c.name}{c.docent && c.from !== me && `, ${t('live.guide')}`}</b> <span>{c.text}</span>{v.leading && c.from !== me && <button type="button" onClick={() => live()?.silence(c.from, !quiet)}>{t(quiet ? 'live.unmute' : 'live.mute', { name: c.name })}</button>}</li>) })}</ol>
      {muted ? <p className="st-hint">{t('live.muted')}</p> : <form onSubmit={say}><input type="text" value={text} maxLength={240} aria-label={t('live.say')} placeholder={t('live.say')} autoComplete="off" onChange={(e) => setText(e.target.value)} /><button type="submit" className="st-btn">{t('live.send')}</button></form>}
    </div>
  )
}
