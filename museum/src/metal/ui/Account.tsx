'use client'
import { useState, type FormEvent } from 'react'
import { GoogleSignInButton } from '../../museum/ui/GoogleSignInButton'
import { useT, type Key } from '../i18n'
import { join, signIn, signInWithGoogle } from './desk'
import { SheetFrame } from './Frame'
import { setPage } from './session'
import { IconEye } from './stoneIcons'

export function AccountSheet() {
  const { t, lang } = useT(), [fresh, setFresh] = useState(false), [wait, setWait] = useState(false), [seen, setSeen] = useState(false), [bad, setBad] = useState<Key | null>(null), done = (e: Key | null) => { setWait(false); setBad(e); if (!e) setPage({ sheet: 'book' }) }
  const send = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (wait) return; const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? ''); setWait(true); setBad(null); done(await (fresh ? join(v('email'), v('password'), v('name')) : signIn(v('email'), v('password')))) }
  return (
    <SheetFrame narrow title={t(fresh ? 'account.join' : 'account.title')}>
      <p>{t('account.why')}</p>
      <GoogleSignInButton className="st-google" options={{ shape: 'rectangular', theme: 'outline', locale: lang }} onCredential={(c) => { setWait(true); void signInWithGoogle(c).then(done) }} />
      <form className="st-form" onSubmit={(e) => void send(e)}>
        <label>{t('account.email')}<input name="email" type="email" autoComplete="email" required maxLength={200} /></label>
        {fresh && <label>{t('account.name')}<input name="name" type="text" autoComplete="nickname" required maxLength={60} aria-describedby="st-a-n" /><small id="st-a-n">{t('account.name.note')}</small></label>}
        <div className="st-secret"><label htmlFor="st-a-pw">{t('account.password')}</label><span><input id="st-a-pw" name="password" type={seen ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} required minLength={fresh ? 8 : undefined} maxLength={200} aria-describedby={fresh ? 'st-a-p' : undefined} /><button type="button" aria-pressed={seen} aria-label={t('account.password.show')} title={t('account.password.show')} onClick={() => setSeen(!seen)}><IconEye /></button></span>{fresh && <small id="st-a-p">{t('account.password.note')}</small>}</div>
        {bad && <p className="st-bad" role="alert">{t(bad)}</p>}
        <p className="st-row"><button type="submit" className="st-btn st-btn--lit" disabled={wait}>{t(wait ? 'account.wait' : fresh ? 'account.create' : 'account.in')}</button><button type="button" className="st-btn" onClick={() => { setFresh(!fresh); setBad(null) }}>{t(fresh ? 'account.have' : 'account.need')}</button></p>
      </form>
    </SheetFrame>
  )
}
