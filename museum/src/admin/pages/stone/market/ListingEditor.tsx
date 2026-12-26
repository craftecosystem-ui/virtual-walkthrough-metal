import { useMemo, useState } from 'react'
import { stable } from '../../../../metal/content/check'
import { FieldError } from '../../../../metal/market/form'
import { normalizeListing, problems } from '../../../../metal/market/rules'
import { AVAILABILITY, CATEGORIES, CURRENCIES, LIMITS, minorDigits, type Currency, type Listing } from '../../../../metal/market/types'
import { isConflict } from '../../../api'
import { MediaPicker } from '../../../MediaPicker'
import { safeUrl } from '../../../safeUrl'
import { Badge, Button, ButtonRow, Drawer, Field, Input, Select, Skeleton, Switch, Textarea, errMsg, formatDate, useConfirm, useToast, useUnsavedGuard } from '../../../ui'
import { fieldOf } from '../api'
import { toMajor, toMinor } from './money'
import { marketApi, type Action, type Market, type Row, type Version } from './api'

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')
const free = (want: string, taken: string[]) => { const base = want || 'listing'; let id = base; for (let n = 2; taken.includes(id) || id === 'basket' || id === 'commission'; n++) id = `${base}-${n}`; return id }

export function ListingEditor({ row, start, market, onBack, onSaved }: { row: Row | null; start: Listing; market: Market; onBack: () => void; onSaved: (id: string) => Promise<void> }) {
  const [l, setL] = useState(start), [amount, setAmount] = useState(start.price ? toMajor(start.price.minor, start.price.currency) : ''), [currency, setCurrency] = useState<Currency>(start.price?.currency ?? 'INR'), [busy, setBusy] = useState(''), [bad, setBad] = useState<{ field: string; message: string } | null>(null), [picking, setPicking] = useState(false), [versions, setVersions] = useState<Version[] | 'loading' | null>(null), toast = useToast(), confirm = useConfirm()
  const put = (p: Partial<Listing>) => { setL((v) => ({ ...v, ...p })); setBad(null) }
  const minor = amount.trim() ? toMinor(amount, currency) : undefined
  const next = useMemo<Listing>(() => { const { price: _p, ...rest } = l; void _p; return { ...rest, id: row?.listing.id ?? free(slug(l.title), market.listings.map((r) => r.listing.id)), ...(minor ? { price: { minor, currency } } : { guide: undefined }) } }, [l, minor, currency, row, market.listings])
  const dirty = stable({ ...next, id: '' }) !== stable({ ...start, id: '' }) || (minor === null)
  useUnsavedGuard(dirty && !busy)
  const wrong = useMemo(() => { if (minor === null) return { field: 'price', message: `Write a number, such as 12500${minorDigits(currency) ? ' or 12500.50' : ''}.` }; if (!next.title.trim()) return null; try { normalizeListing(next); return null } catch (e) { return e instanceof FieldError ? { field: e.field, message: e.message } : null } }, [next, minor, currency])
  const todo = problems(next), err = (f: string) => (bad?.field === f ? bad.message : wrong?.field === f ? wrong.message : undefined), archived = !!row?.archived
  async function run(what: string, f: () => Promise<string>, kept = () => false) {
    setBusy(what)
    try { const id = await f(); await onSaved(id) } catch (e) {
      const field = fieldOf(e); setBad(field ? { field, message: errMsg(e) } : null); toast(errMsg(e), 'error')
      if (kept()) return await onSaved(next.id)
      if (isConflict(e) && (await confirm({ title: 'Load the newer version?', body: 'Someone else saved this listing after you opened it. Loading theirs drops what you typed here.', confirmLabel: 'Load theirs', cancelLabel: 'Keep mine on screen' }))) await onSaved(next.id)
    } finally { setBusy('') }
  }
  const save = async () => { const r = await marketApi.save(next, row?.updatedAt ?? 'new'); return r.updatedAt }
  const act = (action: Action, done: string) => { let kept = false; return run(action, async () => { let at = row!.updatedAt; if (dirty) { at = await save(); kept = true } await marketApi.act(next.id, action, at); toast(done); return next.id }, () => kept) }
  const piece = market.pieces.find((p) => p.id === l.piece)
  return (
    <div className="market-edit">
      <div className="market-bar"><Button variant="ghost" icon="arrowLeft" onClick={onBack}>All listings</Button>{row ? row.archived ? <Badge>Archived</Badge> : row.live ? <Badge tone="ok">On show</Badge> : <Badge>Draft</Badge> : <Badge>New</Badge>}{dirty ? <Badge tone="warn">Not saved</Badge> : row?.changed ? <Badge tone="warn">Unpublished changes</Badge> : null}<span className="spacer" />{row ? <Button variant="ghost" icon="clock" onClick={() => { setVersions('loading'); marketApi.history(row.listing.id).then((h) => setVersions(h.revisions), (e: unknown) => { setVersions(null); toast(errMsg(e), 'error') }) }}>History</Button> : null}</div>
      {row?.refused ? <p className="alert" role="alert">{row.refused} Visitors do not see this listing.</p> : null}
      {archived ? <p className="alert">This listing is in the archive. Take it out to change it.</p> : null}
      <fieldset disabled={archived || !!busy} className="market-fields">
        <section className="card">
          <h2>What it is</h2>
          <Field label="Title" required error={err('title')}><Input maxLength={LIMITS.title} value={l.title} onChange={(e) => put({ title: e.target.value })} /></Field>
          <Field label="Description" error={err('description')} hint="Say only what can be seen, or what the workshop has confirmed."><Textarea rows={5} maxLength={LIMITS.description} value={l.description} onChange={(e) => put({ description: e.target.value })} /></Field>
          <div className="market-cols">
            <Field label="Kind" group error={err('category')}>{(w) => <Select {...w} value={l.category} onChange={(category) => put({ category })} options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))} />}</Field>
            <Field label="Piece in the collection" group error={err('piece')} hint={piece && !piece.shown ? 'It is not on show in the museum now, so visitors will not see its model.' : 'Gives the 3D model. Only the workshop’s own pieces are listed; museums’ scans and pieces on hold cannot be offered.'}>{(w) => <Select {...w} clearable searchable placeholder="None" value={l.piece ?? ''} onChange={(p) => { const from = market.pieces.find((x) => x.id === p); put({ piece: p || undefined, ...(from && !l.title ? { title: from.title } : {}), ...(from && !l.description ? { description: from.text } : {}) }) }} options={market.pieces.map((p) => ({ value: p.id, label: p.title }))} />}</Field>
          </div>
        </section>
        <section className="card">
          <h2>Photographs</h2>
          {err('photos') ? <p className="field-error">{err('photos')}</p> : null}
          {l.photos.length ? <ul className="market-photos">{l.photos.map((p, i) => <li key={p.src}><img src={safeUrl(p.src, "image")} alt="" /><Field label={`What photograph ${i + 1} shows`} hint="Read aloud to people who cannot see it." error={err(`photos[${i}]`)}><Input maxLength={LIMITS.alt} value={p.alt} onChange={(e) => put({ photos: l.photos.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)) })} /></Field><span className="btn-row">{i > 0 ? <Button size="sm" onClick={() => put({ photos: [p, ...l.photos.filter((x) => x !== p)] })}>Show first</Button> : null}<Button size="sm" variant="danger" onClick={() => put({ photos: l.photos.filter((x) => x !== p) })}>Remove</Button></span></li>)}</ul> : <p className="muted">None yet. {l.piece ? 'Visitors see the 3D model.' : ''}</p>}
          <div><Button icon="image" disabled={l.photos.length >= LIMITS.photos} onClick={() => setPicking(true)}>Add a photograph</Button></div>
        </section>
        <section className="card">
          <h2>Price and availability</h2>
          <div className="market-cols">
            <Field label="Price" error={err('price')} hint="Leave empty for “Price on request”."><Input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setBad(null) }} /></Field>
            <Field label="Currency" group>{(w) => <Select {...w} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>
            <Field label="Availability" group>{(w) => <Select {...w} value={l.availability} onChange={(availability) => put({ availability })} options={AVAILABILITY.map((a) => ({ value: a.id, label: a.label }))} />}</Field>
            {amount.trim() ? <Switch label="The workshop has confirmed this price" description="Until then visitors see “About”, and nobody can pay it." checked={!l.guide} onChange={(ok) => put({ guide: ok ? undefined : true })} /> : null}
            <Field label="Lead time" error={err('leadTime')} hint="For example “About six weeks”. Optional."><Input maxLength={LIMITS.leadTime} value={l.leadTime} onChange={(e) => put({ leadTime: e.target.value })} /></Field>
          </div>
        </section>
        <section className="card">
          <h2>Facts the workshop has confirmed</h2>
          <div className="market-cols">
            <Field label="Stone" error={err('material')}><Input maxLength={LIMITS.material} value={l.material} onChange={(e) => put({ material: e.target.value })} /></Field>
            <Field label="Size" error={err('size')} hint="Its real size, not the height it is shown at in the museum."><Input maxLength={LIMITS.size} value={l.size} onChange={(e) => put({ size: e.target.value })} /></Field>
            <Field label="Maker" group error={err('maker')} hint={market.makers.length ? 'Stand-in profiles stay hidden from visitors.' : 'Add makers on the Makers page first.'}>{(w) => <Select {...w} clearable placeholder="Not stated" value={l.maker ?? ''} onChange={(x) => put({ maker: x || undefined })} options={market.makers.map((x) => ({ value: x.id, label: x.placeholder ? `${x.name} (stand-in)` : x.name }))} />}</Field>
          </div>
          <Switch checked={l.confirmed} onChange={(confirmed) => put({ confirmed })} label="The workshop has confirmed the stone and the size" description="Visitors see them only when this is on." />
          {err('confirmed') ? <p className="field-error">{err('confirmed')}</p> : null}
        </section>
      </fieldset>
      {todo.length && !archived ? <div className="card market-todo"><h2>Before it can be published</h2><ul>{todo.map((p) => <li key={p.field + p.message}>{p.message}</li>)}</ul></div> : null}
      <ButtonRow align="start" destructive={row ? archived ? undefined : <Button variant="danger" disabled={!!busy} onClick={async () => { if (await confirm({ title: `Archive “${row.listing.title}”?`, body: 'Visitors no longer see it. You can take it out of the archive later.', confirmLabel: 'Archive' })) void act('archive', 'Archived') }}>Archive</Button> : undefined}>
        {archived ? <Button variant="primary" loading={busy === 'unarchive'} onClick={() => void act('unarchive', 'Back as a draft')}>Take out of the archive</Button> : <>
          <Button disabled={!dirty || !!wrong || !next.title.trim()} loading={busy === 'save'} onClick={() => void run('save', async () => { await save(); toast('Draft saved'); return next.id })}>Save draft</Button>
          {row ? <Button variant="primary" disabled={!!wrong || !!row.refused || todo.length > 0 || (row.live && !row.changed && !dirty)} loading={busy === 'publish'} onClick={() => void act('publish', 'Visitors can see it now')}>{row.live ? 'Publish the changes' : 'Publish'}</Button> : null}
          {row?.live ? <Button disabled={!!busy} onClick={() => void act('unpublish', 'Taken down. The draft is kept')}>Take down</Button> : null}
        </>}
      </ButtonRow>
      {picking ? <MediaPicker accept="image" onClose={() => setPicking(false)} onPick={(src) => { setPicking(false); if (!l.photos.some((p) => p.src === src)) put({ photos: [...l.photos, { src, alt: '' }] }) }} /> : null}
      {versions ? <Drawer title="History" description="Loading a version puts it in the form. Nothing changes until you save." onClose={() => setVersions(null)}>{versions === 'loading' ? <Skeleton /> : versions.length ? <ol className="market-versions">{versions.map((v) => <li key={v.rev}><span><strong>{{ create: 'Added', update: 'Saved', publish: 'Published', unpublish: 'Taken down', archive: 'Archived', unarchive: 'Taken out of the archive' }[v.op] ?? v.op}</strong><small className="muted">{formatDate(v.at)}{v.by ? ` by ${v.by}` : ''}</small><small>{v.listing.title}</small></span><Button size="sm" disabled={archived} onClick={() => { setL(v.listing); setAmount(v.listing.price ? toMajor(v.listing.price.minor, v.listing.price.currency) : ''); if (v.listing.price) setCurrency(v.listing.price.currency); setVersions(null) }}>Load</Button></li>)}</ol> : <p className="muted">Nothing has been changed since it came from the collection.</p>}</Drawer> : null}
    </div>
  )
}
