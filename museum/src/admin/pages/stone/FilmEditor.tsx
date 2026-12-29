import { useEffect, useMemo, useState } from 'react'
import { FieldError, normalizeFilm } from '../../../metal/content/check'
import { STOREYS, type FilmStop, type Hour, type Sky, type Storey } from '../../../metal/content/types'
import { zoneAt, ZONES } from '../../../metal/world/plan'
import { Button, Field, Input, Select, Textarea, errMsg, useConfirm, useToast, useUnsavedGuard } from '../../ui'
import { fieldOf, stoneApi } from './api'

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`
const HOUR: Record<Hour, string> = { day: 'Day', gold: 'Evening', night: 'Night' }
const SKY: Record<Sky, string> = { clear: 'Clear', rain: 'Rain', storm: 'Storm' }, storey = (s: Storey) => (s === 'mouth' ? 'Ground floor' : s[0].toUpperCase() + s.slice(1))
const roomOf = (s: FilmStop) => (s.p[1] > 67 || Math.hypot(s.p[0], s.p[2]) > 66 && s.p[1] > 6 ? 'In the air' : (ZONES.find((z) => z.id === zoneAt(s.p[0], s.p[2], s.p[1]))?.name ?? ''))
const problemOf = (f: FilmStop[]) => { try { normalizeFilm(f); return null } catch (e) { return e instanceof FieldError ? { field: e.field, message: e.message } : { field: '', message: errMsg(e) } } }

export function FilmEditor({ film, onDraft, onSaved, onPlay }: { film: FilmStop[]; onDraft: (f: FilmStop[] | null) => void; onSaved: () => Promise<void>; onPlay: (t: number) => void }) {
  const [stops, setStops] = useState(film), [at, setAt] = useState(0), [busy, setBusy] = useState(false), [refused, setRefused] = useState<{ field: string; message: string } | null>(null), toast = useToast(), confirm = useConfirm()
  const dirty = JSON.stringify(stops) !== JSON.stringify(film), problem = useMemo(() => problemOf(stops) ?? refused, [stops, refused]), bad = Number(/film\[(\d+)\]/.exec(problem?.field ?? '')?.[1] ?? -1), s = stops[Math.min(at, stops.length - 1)]
  useUnsavedGuard(dirty)
  useEffect(() => { onDraft(dirty && !problem ? stops : null) }, [stops, dirty, problem, onDraft])
  useEffect(() => () => onDraft(null), [onDraft])
  const change = (next: FilmStop[]) => { setStops(next); setRefused(null) }
  const edit = (patch: Partial<FilmStop>) => change(stops.map((x, i) => (i === at ? { ...x, ...patch } : x)))
  const retime = (t: number) => { if (!Number.isFinite(t)) return; const d = t - s.t; change(stops.map((x, i) => (i >= at ? { ...x, t: Math.round((x.t + d) * 10) / 10 } : x))) }
  const add = () => { const n = stops[at + 1], mid = (a: number[], b: number[]) => a.map((v, i) => Math.round(((v + b[i]) / 2) * 100) / 100) as [number, number, number], x: FilmStop = n ? { t: Math.round(((s.t + n.t) / 2) * 10) / 10, p: mid(s.p, n.p), l: mid(s.l, n.l) } : { t: s.t + 8, p: [...s.p], l: [...s.l] }; change([...stops.slice(0, at + 1), x, ...stops.slice(at + 1)]); setAt(at + 1) }
  const drop = () => { const rest = stops.filter((_, i) => i !== at), d = at === 0 ? rest[0].t : 0; change(rest.map((x) => ({ ...x, t: x.t - d }))); setAt(Math.max(0, at - 1)) }
  async function save(f: FilmStop[] | null) {
    setBusy(true)
    try { await stoneApi.film(f); toast(f ? 'Film saved to the draft' : 'The original film is back in the draft'); await onSaved() } catch (e) { setRefused({ field: fieldOf(e), message: errMsg(e) }); toast(errMsg(e), 'error') } finally { setBusy(false) }
  }
  const vec = (k: 'p' | 'l', label: string, hint: string) => (
    <Field group label={label} hint={hint} error={problem?.field === `film[${at}].${k}` ? problem.message : undefined}>
      <div className="stone-vec">{['East', 'Up', 'South'].map((n, i) => <label key={n}><span className="small muted">{n}</span><Input type="number" step="0.1" value={Number.isFinite(s[k][i]) ? s[k][i] : ''} onChange={(e) => edit({ [k]: s[k].map((v, j) => (j === i ? e.target.valueAsNumber : v)) as [number, number, number] })} /></label>)}</div>
    </Field>
  )
  return (
    <div className="stone-film">
      <ol className="stone-stops" aria-label="Stops">
        {stops.map((x, i) => (
          <li key={i}><button type="button" aria-current={i === at || undefined} className={i === bad ? 'bad' : ''} onClick={() => setAt(i)}><span className="mono">{clock(x.t)}</span><span><strong>{x.say ?? <em className="muted">No words</em>}</strong><small className="muted">{roomOf(x)}{x.cut ? ' · after a cut' : ''}{x.hour ? ` · turns to ${HOUR[x.hour].toLowerCase()}` : ''}{x.sky ? ` · ${SKY[x.sky].toLowerCase()}` : ''}{x.gong ? ` · the gong at ${storey(x.gong)}` : ''}</small></span></button></li>
        ))}
      </ol>
      <section className="card">
        <div className="stone-bar"><h2>Stop {at + 1} of {stops.length}</h2><span className="spacer" /><Button size="sm" icon="eye" onClick={() => onPlay(s.t)}>Play from here</Button></div>
        {problem ? <p className="alert" role="alert">{problem.message}</p> : null}
        <Field label="Spoken line" hint={`${s.say?.length ?? 0} of 240 characters. Shown for about six seconds.`}>{(w) => <Textarea {...w} rows={2} maxLength={240} value={s.say ?? ''} onChange={(e) => edit({ say: e.target.value || undefined })} />}</Field>
        <div className="stone-cols two">
          <Field label="At (seconds)" hint="Later stops move with it." error={problem?.field === `film[${at}].t` ? problem.message : undefined}>{(w) => <Input {...w} type="number" step="0.5" min={0} disabled={at === 0} value={s.t} onChange={(e) => retime(e.target.valueAsNumber)} />}</Field>
          <Field group label="Hour turns to">{(w) => <Select {...w} value={s.hour ?? ''} clearable placeholder="No change" onChange={(h) => edit({ hour: (h || undefined) as Hour | undefined })} options={(Object.keys(HOUR) as Hour[]).map((h) => ({ value: h, label: HOUR[h] }))} />}</Field>
          <Field group label="Weather turns to">{(w) => <Select {...w} value={s.sky ?? ''} clearable placeholder="No change" onChange={(h) => edit({ sky: (h || undefined) as Sky | undefined })} options={(Object.keys(SKY) as Sky[]).map((h) => ({ value: h, label: SKY[h] }))} />}</Field>
          <Field group label="The gong stands at" hint="Between two stops with different floors it rides, and carries whoever stands on it.">{(w) => <Select {...w} value={s.gong ?? ''} clearable placeholder="Nothing said" onChange={(h) => edit({ gong: (h || undefined) as Storey | undefined })} options={STOREYS.map((h) => ({ value: h, label: storey(h) }))} />}</Field>
        </div>
        <label className="small"><input type="checkbox" disabled={at === 0} checked={!!s.cut} onChange={(e) => edit({ cut: e.target.checked || undefined })} /> A cut before this stop: it grows dark for a moment, and the camera does not fly here</label>
        <label className="small"><input type="checkbox" checked={!!s.strike} onChange={(e) => edit({ strike: e.target.checked || undefined })} /> The gong is struck here</label>
        {vec('p', 'Camera', 'Metres from the centre of the court. Negative south is north.')}
        {vec('l', 'Looks at', 'The point in the middle of the picture.')}
        <div className="btn-row"><Button size="sm" icon="plus" onClick={add}>Add a stop after this</Button><Button size="sm" variant="danger" icon="trash" disabled={stops.length <= 2} onClick={drop}>Remove this stop</Button></div>
      </section>
      <div className="btn-row end stone-film-foot">
        <Button variant="ghost" disabled={busy} onClick={async () => { if (await confirm({ title: 'Go back to the original film?', body: 'The draft gets the film this build came with. Visitors see it after you publish.', confirmLabel: 'Use the original' })) void save(null) }}>Use the original film</Button>
        <Button variant="primary" loading={busy} loadingLabel="Saving…" disabled={!dirty || !!problemOf(stops)} onClick={() => void save(stops)}>Save film</Button>
      </div>
    </div>
  )
}
