import { useEffect, useMemo, useRef, useState } from 'react'
import { checkRecord, holdReason, isBundledModel, RANGE, TEXT_MAX } from '../../../metal/content/check'
import { checkFit, dimsOf, hasPlace } from '../../../metal/content/fit'
import { inspectGlb } from '../../../metal/content/glb'
import { LICENSES, type Problem, type StonePiece } from '../../../metal/content/types'
import { SLOT_BY_ID, SLOTS, ZONES } from '../../../metal/world/plan'
import { api, can, isConflict, uploadMedia, type ConflictBody, type Item, type User } from '../../api'
import { MediaPicker } from '../../MediaPicker'
import { Badge, Button, ButtonRow, Field, Input, ProgressBar, Select, Switch, Textarea, errMsg, formatBytes, useConfirm, useToast, useUnsavedGuard } from '../../ui'
import { ConflictDialog } from '../content/ConflictDialog'
import { HistoryDrawer } from '../content/HistoryDrawer'
import { fieldOf, stoneApi, type Studio } from './api'
import { SlotMap } from './SlotMap'

const STAND = { plinth: 'plinth', low: 'low base', floor: 'on the floor', wall: 'against the wall', altar: 'altar' }
const LICENCE_NOTE: Record<string, string> = { CC0: 'Free to use. No credit required, but we give it.', 'CC BY 4.0': 'Free to use with credit and a link to the original.', 'Public domain': 'Only when the museum that holds the work marks it so on its own page. Name the museum and link to that page.', 'Shown by permission of the owner': 'Only for a work whose owner allowed this museum to show it. Visitors cannot take it away.', Workshop: 'Made or lent by the workshop, shown with its permission.' }
type TextKey = keyof typeof TEXT_MAX
type NumKey = keyof typeof RANGE

export function PieceEditor({ piece, isNew, studio, user, onDraft, onSaved, onBack, onShow }: {
  piece: StonePiece
  isNew: boolean
  studio: Studio
  user: User
  onDraft: (p: StonePiece | null) => void
  onSaved: (id: string | null) => Promise<void>
  onBack: () => void
  onShow: (id: string) => void
}) {
  const [p, setP] = useState(piece), [busy, setBusy] = useState(false), [error, setError] = useState<{ field: string; message: string } | null>(null)
  const [conflict, setConflict] = useState<ConflictBody | null>(null), [history, setHistory] = useState(false), [picker, setPicker] = useState(false), [progress, setProgress] = useState<number | null>(null)
  const stamp = useRef(isNew ? 'new' : (studio.stamps[piece.id]?.updatedAt ?? 'new')), file = useRef<HTMLInputElement>(null), toast = useToast(), confirm = useConfirm()
  const dirty = isNew || JSON.stringify(p) !== JSON.stringify(piece)
  useUnsavedGuard(dirty)
  useEffect(() => { onDraft(dirty ? p : null) }, [p, dirty, onDraft])
  useEffect(() => () => onDraft(null), [onDraft])

  const others = useMemo(() => studio.pieces.filter((o) => o.id !== p.id && o.visible && !o.held), [studio.pieces, p.id])
  const problems = useMemo<Problem[]>(() => [...checkRecord(p), ...checkFit(p, others)], [p, others])
  const edit = (patch: Partial<StonePiece>) => { setP((q) => ({ ...q, ...patch })); setError((e) => (e && e.field in patch ? null : e)) }
  const of = (f: string) => (error?.field === f ? error.message : problems.find((x) => x.field === f && x.level === 'block')?.message)
  const note = (f: string) => problems.find((x) => x.field === f && x.level === 'warn')?.message

  async function save(expected = stamp.current) {
    setBusy(true); setError(null)
    try {
      const r = await stoneApi.save(p, expected)
      stamp.current = r.updatedAt; setConflict(null)
      toast(p.held ? 'Saved. It is on hold, so visitors do not see it.' : 'Saved to the draft')
      await onSaved(r.piece.id)
    } catch (e) {
      if (isConflict(e)) setConflict(e.body)
      else { setError({ field: fieldOf(e), message: errMsg(e) }); toast(errMsg(e), 'error') }
    } finally { setBusy(false) }
  }
  const saveRef = useRef(save)
  useEffect(() => { saveRef.current = save })
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!document.querySelector('dialog[open]')) void saveRef.current() } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])

  async function takeModel(model: string) {
    try { edit({ model, dims: await stoneApi.inspect(model) }) } catch (e) { setError({ field: 'model', message: errMsg(e) }) }
  }
  async function upload(f: File) {
    setError(null)
    try {
      inspectGlb(new Uint8Array(await f.arrayBuffer()))
      setProgress(0)
      const m = await uploadMedia(f, 'models', await api.mediaConfig(), setProgress)
      await takeModel(m.url)
      toast('Model uploaded. Set its licence and credit before publishing.')
    } catch (e) { setError({ field: 'model', message: errMsg(e) }) } finally { setProgress(null) }
  }
  async function swap() {
    const o = others.find((x) => x.slot === p.slot)
    if (!o || !(await confirm({ title: `Swap with “${o.title}”?`, body: `“${o.title}” moves to ${piece.slot || 'no place'}, and this piece takes its spot. Visitors see it after you publish.`, confirmLabel: 'Swap places' }))) return
    setBusy(true)
    try { await stoneApi.save({ ...o, slot: piece.slot }, studio.stamps[o.id]?.updatedAt ?? 'new') } catch (e) { toast(errMsg(e), 'error'); setBusy(false); return }
    await save()
  }
  async function remove() {
    if (!(await confirm({ title: `Delete “${piece.title}”?`, body: 'It goes to the trash and can be restored from there. Visitors see the change after you publish.', confirmLabel: 'Delete', danger: true }))) return
    try { await stoneApi.remove(piece.id, stamp.current); toast('Moved to the trash'); await onSaved(null) } catch (e) { toast(errMsg(e), 'error') }
  }
  async function back() { if (!dirty || (await confirm({ title: 'Leave without saving?', body: 'Your edits to this piece will be lost.', confirmLabel: 'Leave', tone: 'warning' }))) onBack() }

  const text = (k: TextKey, label: string, o: { rows?: number; hint?: string; required?: boolean; type?: string } = {}) => (
    <Field label={label} hint={note(k) ?? o.hint} error={of(k)} required={o.required}>
      {(w) => o.rows ? <Textarea {...w} rows={o.rows} maxLength={TEXT_MAX[k]} value={p[k] ?? ''} onChange={(e) => edit({ [k]: e.target.value })} /> : <Input {...w} type={o.type} maxLength={TEXT_MAX[k]} value={p[k] ?? ''} onChange={(e) => edit({ [k]: e.target.value })} />}
    </Field>
  )
  const slider = (k: NumKey, label: string, d: number, step: number, show: (v: number) => string) => {
    const v = p[k] ?? d
    return <Field label={<>{label} <output className="muted">{show(v)}</output></>} error={of(k)}>{(w) => <input {...w} type="range" min={RANGE[k][0]} max={RANGE[k][1]} step={step} value={v} onChange={(e) => edit({ [k]: Number(e.target.value) })} />}</Field>
  }
  const slot = SLOT_BY_ID[p.slot], size = dimsOf(p), k = size ? p.height / size.h : 0, taken = hasPlace(p.slot, others) ? undefined : others.find((o) => o.slot === p.slot), hold = holdReason(p), wasHeld = piece.held === true && !isNew

  return (
    <div className="stone-editor">
      <div className="stone-bar">
        <Button variant="ghost" icon="arrowLeft" onClick={() => void back()}>All pieces</Button>
        <span className="spacer" />
        {!isNew ? <Button variant="ghost" icon="clock" onClick={() => setHistory(true)}>History</Button> : null}
        {slot ? <Button variant="ghost" icon="eye" onClick={() => onShow(p.id)}>Show in preview</Button> : null}
        <Button variant="primary" loading={busy} loadingLabel="Saving…" disabled={!dirty} onClick={() => void save()}>Save draft</Button>
      </div>
      {error && !error.field ? <div className="alert" role="alert">{error.message}</div> : null}
      {p.held ? <div className="alert stone-held" role="status"><strong>On hold.</strong> Visitors do not see this piece, and publishing leaves it out.</div> : null}

      <section className="card">
        <h2>Words</h2>
        {text('title', 'Title', { required: true })}
        {text('text', 'Story', { rows: 4, hint: `${p.text.length} of ${TEXT_MAX.text} characters. Two or three sentences read best on the wall.` })}
      </section>

      <section className="card">
        <h2>Label</h2>
        <div className="stone-cols">{text('place', 'Place')}{text('date', 'Date')}{text('material', 'Material')}</div>
        <Switch label="These facts are confirmed" description="By the lending museum, the scanner, or the workshop." checked={p.confirmed} onChange={(confirmed) => edit({ confirmed })} />
        <figure className="stone-label" aria-label="How the label reads">
          <strong>{p.title || 'Untitled'}</strong>
          <span>{[p.place, p.date].filter(Boolean).join(', ')}</span><span>{p.material}</span>
          <small>{[p.credit, p.license].filter(Boolean).join(' · ')}</small>
        </figure>
      </section>

      <section className="card">
        <h2>Model and rights</h2>
        <Field group label="3D model (GLB)" error={of('model')} hint={note('model') ?? (size ? `${size.triangles.toLocaleString()} triangles, ${formatBytes(size.bytes)}. Shown ${(size.w * k).toFixed(2)} m wide and ${(size.d * k).toFixed(2)} m deep.` : 'One file, textures inside, under 60 MB.')}>
          <div className="btn-row">
            <span className="mono small stone-model">{p.model ? p.model.split('/').pop() : 'No model yet'}</span>
            {isBundledModel(p.model) ? <Badge>Part of this build</Badge> : null}
            <Button size="sm" onClick={() => file.current?.click()} disabled={progress !== null}>Upload…</Button>
            <Button size="sm" onClick={() => setPicker(true)} disabled={progress !== null}>Choose from library</Button>
            <input ref={file} type="file" accept=".glb,model/gltf-binary" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f) }} />
          </div>
        </Field>
        {progress !== null ? <ProgressBar value={progress} label="Uploading the model" /> : null}
        <div className="stone-cols two">
          <Field group label="Licence" required error={of('license')} hint={p.license ? LICENCE_NOTE[p.license] : undefined}>{(w) => <Select {...w} value={p.license ?? ''} onChange={(license) => edit({ license })} options={LICENSES.map((v) => ({ value: v, label: v, description: LICENCE_NOTE[v] }))} />}</Field>
          {text('credit', 'Credit', { required: true, hint: 'Who made the scan, and who keeps the original.' })}
        </div>
        {text('source', 'Link to the original', { type: 'url', hint: 'Needed for CC BY and public domain. Starts with https://' })}
      </section>

      <section className="card">
        <h2>Place</h2>
        <div className="stone-place">
          <SlotMap pieces={studio.pieces} current={p.id} value={p.slot} onPick={(s) => edit({ slot: s })} />
          <div>
            <Field group label="Stands at" error={of('slot')} hint={slot ? `${ZONES.find((z) => z.id === slot.zone)?.name}, ${STAND[slot.stand]}.` : undefined}>
              {(w) => <Select {...w} value={p.slot} onChange={(s) => edit({ slot: s })} options={SLOTS.map((s) => { const o = hasPlace(s.id, others) ? undefined : others.find((x) => x.slot === s.id); return { value: s.id, label: s.id, description: `${ZONES.find((z) => z.id === s.zone)?.name}. ${o ? `Taken: ${o.title}` : 'Free'}` } })} />}
            </Field>
            {taken && !isNew && piece.slot ? <Button size="sm" onClick={() => void swap()} disabled={busy}>Swap with “{taken.title}”</Button> : null}
            <div className="stone-cols two">
              <Field label="Height as shown (m)" error={of('height')} hint={note('height')} required>{(w) => <Input {...w} type="number" step="0.05" min={RANGE.height[0]} max={RANGE.height[1]} value={Number.isFinite(p.height) ? p.height : ''} onChange={(e) => edit({ height: e.target.valueAsNumber })} />}</Field>
              <Field label="Real height (m)" error={of('real')} hint="Only if the source states it.">{(w) => <Input {...w} type="number" step="0.01" min={RANGE.real[0]} max={RANGE.real[1]} value={p.real ?? ''} onChange={(e) => edit({ real: e.target.value === '' ? undefined : e.target.valueAsNumber })} />}</Field>
            </div>
            {slider('turn', 'Turn', 0, 1, (v) => `${v}°`)}
          </div>
        </div>
        <p className={`stone-fit ${problems.some((x) => x.level === 'block' && ['slot', 'height'].includes(x.field ?? '')) ? 'bad' : 'good'}`} role="status">{problems.some((x) => x.level === 'block' && ['slot', 'height'].includes(x.field ?? '')) ? 'It does not fit here yet.' : 'It fits: walls, ceiling, pillars and neighbours are clear.'}</p>
      </section>

      <section className="card">
        <h2>Light and surface</h2>
        <div className="stone-cols two">
          {slider('light', 'Light', 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
          {slider('warmth', 'Warmth', 3400, 100, (v) => `${v} K`)}
          {slider('polish', 'Polish', 0.08, 0.01, (v) => `${Math.round(v * 100)}%`)}
          <Field label="Stone colour" hint="For scans that came without colour." error={of('tint')}>{(w) => <span className="btn-row"><input {...w} type="color" value={p.tint ?? '#ffffff'} onChange={(e) => edit({ tint: e.target.value })} />{p.tint ? <Button size="sm" variant="ghost" onClick={() => edit({ tint: undefined })}>Use the scan’s own</Button> : null}</span>}</Field>
        </div>
      </section>

      <section className="card">
        <h2>Who sees it</h2>
        <Switch label="On show" description="Off keeps it in the studio only. Takes effect when you publish." checked={p.visible} onChange={(visible) => edit({ visible })} />
        <Switch label="On hold" description="For a piece whose material or rights are in doubt. Visitors stop seeing it as soon as you save." checked={p.held === true} disabled={wasHeld && !can(user, 'admin')} onChange={(h) => (h ? edit({ held: true }) : hold && wasHeld ? setError({ field: hold.field, message: hold.message }) : edit({ held: undefined }))} />
        {wasHeld ? <>{text('releaseNote', 'Why the hold can be lifted', { rows: 2, hint: 'Who confirmed the material, how, and when. Kept in the activity log.' })}{error && hold?.field === error.field ? <p className="alert" role="alert">{error.message}</p> : null}{!can(user, 'admin') ? <p className="muted small">Only an admin can lift a hold.</p> : null}</> : null}
      </section>

      <ButtonRow destructive={!isNew ? <Button variant="danger" icon="trash" onClick={() => void remove()}>Delete</Button> : undefined}>
        <Button variant="primary" loading={busy} loadingLabel="Saving…" disabled={!dirty} onClick={() => void save()}>Save draft</Button>
      </ButtonRow>

      {picker ? <MediaPicker accept="model" value={p.model} onClose={() => setPicker(false)} onPick={(url) => { setPicker(false); void takeModel(url) }} /> : null}
      {history ? <HistoryDrawer collection="objects" id={piece.id} current={p as unknown as Record<string, unknown>} dirty={dirty} expected={async () => stamp.current} onRestored={() => void onSaved(piece.id)} onClose={() => setHistory(false)} /> : null}
      {conflict ? <ConflictDialog collection="objects" mine={p as unknown as Item} conflict={conflict} busy={busy} onClose={() => setConflict(null)} onTakeTheirs={() => void onSaved(conflict.current ? piece.id : null)} onKeepMine={() => void save(conflict.updatedAt && conflict.current ? conflict.updatedAt : 'new')} /> : null}
    </div>
  )
}
