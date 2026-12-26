import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isShown, normalizePiece, stable } from '../../../metal/content/check'
import { freeSlots } from '../../../metal/content/fit'
import type { FilmStop, OpeningHour, Problem, StoneContent, StonePiece } from '../../../metal/content/types'
import { SLOT_BY_ID, ZONES } from '../../../metal/world/plan'
import type { User } from '../../api'
import { Badge, Button, DataTable, EmptyState, Field, Input, Modal, PageHeader, SearchInput, Segmented, Select, Skeleton, Tabs, errMsg, formatDate, formatRelative, useConfirm, useConfirmLeave, useToast, type Column } from '../../ui'
import { uniqueId, useMuseumBase } from '../content/model'
import { stoneApi, type Studio } from './api'
import { FilmEditor } from './FilmEditor'
import { PieceEditor } from './PieceEditor'
import { Preview, type PreviewHandle } from './Preview'
import './stone.css'

type Tab = 'pieces' | 'film' | 'opening' | 'releases'
const TABS: Tab[] = ['pieces', 'film', 'opening', 'releases']
const readHash = (): { tab: Tab; id: string | null } => { const [, a, b] = window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/'); return { tab: TABS.includes(a as Tab) ? (a as Tab) : 'pieces', id: b ? decodeURIComponent(b) : null } }
const HOURS: { value: OpeningHour; label: string; text: string }[] = [
  { value: 'day', label: 'Day', text: 'High sun, hard shadows, blue sky over the court.' },
  { value: 'gold', label: 'Evening', text: 'Low sun through the nave’s window. The rainbow stands in the fall’s mist.' },
  { value: 'night', label: 'Night', text: 'Moonlight outside, lamps and oil flames within.' },
  { value: 'local', label: 'The visitor’s own', text: 'Follows the clock where the visitor is.' },
]
const roomOf = (p: StonePiece) => ZONES.find((z) => z.id === SLOT_BY_ID[p.slot]?.zone)?.name ?? 'No place'
const blank = (taken: string[], slot: string): StonePiece => ({ id: uniqueId('new-piece', taken), kind: 'stone-piece', title: '', place: '', date: '', material: '', text: '', slot, height: 1.4, model: '', credit: '', confirmed: false, visible: true })

export function StonePage({ user }: { user: User }) {
  const [s, setS] = useState<Studio | null>(null), [error, setError] = useState(''), [{ tab, id }, setAt] = useState(readHash), [fresh, setFresh] = useState<StonePiece | null>(null), [version, setVersion] = useState(0)
  const [draftPiece, setDraftPiece] = useState<StonePiece | null>(null), [draftFilm, setDraftFilm] = useState<FilmStop[] | null>(null), [draftHour, setDraftHour] = useState<OpeningHour | null>(null), [preview, setPreview] = useState(false), [publishing, setPublishing] = useState(false)
  const view = useRef<PreviewHandle>(null), pending = useRef<((h: PreviewHandle) => void) | null>(null), path = useMuseumBase(), toast = useToast(), confirm = useConfirm(), leave = useConfirmLeave()
  const read = useCallback(async () => { try { setS(await stoneApi.studio()); setError(''); return true } catch (e) { setError(errMsg(e)); return false } }, [])
  const load = useCallback(async () => { if (await read()) setVersion((v) => v + 1) }, [read])
  useEffect(() => { void read() }, [read])
  const go = useCallback((t: Tab, piece: string | null = null) => { setAt({ tab: t, id: piece }); window.history.replaceState(null, '', `#/stone/${t}${piece ? `/${encodeURIComponent(piece)}` : ''}`) }, [])
  const onSaved = useCallback(async (piece: string | null) => { setFresh(null); setDraftPiece(null); await load(); go('pieces', piece) }, [load, go])

  const content = useMemo<StoneContent | null>(() => {
    if (!s) return null
    const pieces = draftPiece ? [...s.pieces.filter((p) => p.id !== draftPiece.id), draftPiece] : s.pieces
    return { release: 0, source: 'draft', publishedAt: null, pieces: pieces.filter((p) => { if (!isShown(p) || !p.model) return false; try { normalizePiece(p); return true } catch { return false } }), film: draftFilm ?? s.film, opening: draftHour ?? s.opening, texts: s.texts }
  }, [s, draftPiece, draftFilm, draftHour])
  const withView = (f: (h: PreviewHandle) => void) => { if (view.current) f(view.current); else { pending.current = f; setPreview(true) } }
  useEffect(() => { if (preview && view.current && pending.current) { pending.current(view.current); pending.current = null } }, [preview])

  if (!s || !content) return error ? <EmptyState title="The studio could not open" icon="alert">{error}</EmptyState> : <Skeleton kind="page" />
  const blocks = s.problems.filter((p) => p.level === 'block'), piece = fresh ?? (id ? s.pieces.find((p) => p.id === id) : undefined)
  const act = async (f: () => Promise<string>) => { try { const m = await f(); toast(m); await load() } catch (e) { toast(errMsg(e), 'error') } }

  return (
    <div className={`stone${preview ? ' with-preview' : ''}`}>
      <PageHeader title="Museum" icon="box" description={s.live ? <>Release {s.live} is on show. {s.unpublished ? 'The draft has changes visitors do not see yet.' : 'The draft is the same.'}</> : 'Visitors see the collection this build came with. Nothing has been published yet.'}
        actions={<>
          <Button icon="eye" aria-pressed={preview} onClick={() => setPreview((v) => !v)}>{preview ? 'Close preview' : 'Live preview'}</Button>
          <Button variant="primary" disabled={!s.unpublished && s.live > 0} onClick={async () => { if (await leave()) setPublishing(true) }}>Publish…</Button>
        </>} />
      <Tabs label="Studio" value={tab} onChange={async (t) => { if (t !== tab && (await leave())) { setFresh(null); go(t) } }} tabs={[{ id: 'pieces', label: 'Sculptures', count: s.pieces.length }, { id: 'film', label: 'Film' }, { id: 'opening', label: 'Opening hour' }, { id: 'releases', label: 'Releases', count: s.releases.length || null }]} />
      <div className="stone-body">
        <div className="stone-main">
          {tab === 'pieces' && piece ? <PieceEditor key={`${piece.id}:${version}`} piece={piece} isNew={!!fresh} studio={s} user={user} onDraft={setDraftPiece} onSaved={onSaved} onBack={() => { setFresh(null); go('pieces') }} onShow={(p) => withView((h) => h.show(p))} />
            : tab === 'pieces' ? <PieceList s={s} onOpen={(p) => go('pieces', p)} onNew={() => setFresh(blank(s.pieces.map((p) => p.id), freeSlots(s.pieces.filter(isShown))[0]?.id ?? ''))}
              onSync={() => act(async () => { const r = await stoneApi.sync(); return `${r.added} pieces added to the draft` })} />
            : tab === 'film' ? <FilmEditor key={version} film={s.film} onDraft={setDraftFilm} onSaved={load} onPlay={(t) => withView((h) => h.film(t))} />
            : tab === 'opening' ? (
              <section className="card">
                <h2>Which hour do visitors arrive in?</h2>
                <p className="muted">They can turn the hour themselves at any time.</p>
                <Segmented label="Opening hour" value={draftHour ?? s.opening} onChange={setDraftHour} options={HOURS} />
                <p>{HOURS.find((h) => h.value === (draftHour ?? s.opening))?.text}</p>
                <Button variant="primary" disabled={!draftHour || draftHour === s.opening} onClick={() => act(async () => { await stoneApi.opening(draftHour!); setDraftHour(null); return 'Opening hour saved to the draft' })}>Save opening hour</Button>
              </section>
            ) : <Releases s={s} onRestore={async (n, target) => {
              const ok = await confirm(target === 'live' ? { title: `Put release ${n} back on show?`, body: 'Visitors see it straight away. It is recorded as a new release, and your draft stays as it is. Pieces on hold are left out.', confirmLabel: 'Put on show' } : { title: `Load release ${n} into the draft?`, body: 'Sculptures, film and opening hour in the draft are replaced. Each piece keeps its history. Visitors see nothing until you publish.', confirmLabel: 'Load into draft', tone: 'warning' })
              if (ok) void act(async () => { const r = await stoneApi.restore(n, target); return target === 'live' ? `Release ${n} is on show again, as release ${r.release}` : `${r.changed} pieces changed in the draft` })
            }} />}
        </div>
        {preview ? <Preview ref={view} content={content} path={path} onClose={() => setPreview(false)} /> : null}
      </div>
      {publishing ? <PublishDialog s={s} blocks={blocks} onClose={() => setPublishing(false)} onFix={(p) => { setPublishing(false); if (p.on === 'film') go('film'); else if (s.pieces.some((x) => x.id === p.on)) go('pieces', p.on) }} onDone={async (n) => { setPublishing(false); toast(`Release ${n} is on show`); await load() }} /> : null}
    </div>
  )
}

function PieceList({ s, onOpen, onNew, onSync }: { s: Studio; onOpen: (id: string) => void; onNew: () => void; onSync: () => void }) {
  const [q, setQ] = useState(''), [room, setRoom] = useState(''), [show, setShow] = useState<'all' | 'attention' | 'hidden'>('all')
  const worst = useMemo(() => { const m = new Map<string, Problem>(); for (const p of s.problems) if (!m.has(p.on) || p.level === 'block') m.set(p.on, p); return m }, [s.problems])
  const live = useMemo(() => new Map((s.livePieces ?? []).map((p) => [p.id, stable(p)])), [s.livePieces])
  const rows = s.pieces.filter((p) => (!room || SLOT_BY_ID[p.slot]?.zone === room) && (show === 'all' || (show === 'hidden' ? !isShown(p) : worst.has(p.id) || p.held)) && `${p.title} ${p.place} ${p.material} ${p.id} ${p.slot}`.toLowerCase().includes(q.trim().toLowerCase()))
  const columns: Column<StonePiece>[] = [
    { id: 'title', header: 'Sculpture', sortValue: (p) => p.title, cell: (p) => <span className="stone-name"><strong>{p.title}</strong><small className="muted">{[p.place, p.date].filter(Boolean).join(', ') || p.credit}</small></span> },
    { id: 'room', header: 'Stands in', sortValue: (p) => roomOf(p), cell: (p) => <span className="stone-name"><span>{roomOf(p)}</span><small className="muted mono">{p.slot}</small></span> },
    { id: 'state', header: 'State', cell: (p) => { const w = worst.get(p.id); return p.held ? <Badge tone="danger">On hold</Badge> : !p.visible ? <Badge>Hidden</Badge> : w ? <Badge tone={w.level === 'block' ? 'danger' : 'warn'} title={w.message}>{w.level === 'block' ? 'Needs fixing' : 'Worth a look'}</Badge> : s.live && live.get(p.id) !== stable(p) ? <Badge tone="info">Changed</Badge> : <Badge tone="ok">Ready</Badge> } },
  ]
  return (
    <>
      {s.newInBuild.length ? <div className="card stone-new"><span><strong>This build brings {s.newInBuild.length} new {s.newInBuild.length === 1 ? 'piece' : 'pieces'}.</strong> <span className="muted">{s.newInBuild.slice(0, 4).map((p) => p.title).join(', ')}{s.newInBuild.length > 4 ? '…' : ''}</span></span><Button onClick={onSync}>Add to the draft</Button></div> : null}
      {s.broken.map((b) => <p key={b.id} className="alert" role="alert"><strong>{b.id}</strong> cannot be read: {b.message}</p>)}
      <div className="stone-tools">
        <SearchInput value={q} onChange={setQ} placeholder="Search sculptures" label="Search sculptures" />
        <Select aria-label="Room" value={room} onChange={setRoom} clearable placeholder="Every room" options={ZONES.map((z) => ({ value: z.id as string, label: z.name }))} />
        <Segmented label="Show" value={show} onChange={setShow} options={[{ value: 'all', label: 'All' }, { value: 'attention', label: 'To check' }, { value: 'hidden', label: 'Off show' }]} />
        <Button icon="plus" variant="primary" onClick={onNew}>Add a sculpture</Button>
      </div>
      <DataTable rows={rows} columns={columns} getRowId={(p) => p.id} caption="Sculptures" onRowClick={(p) => onOpen(p.id)} empty={<EmptyState title="Nothing matches" icon="search">Try another room or word.</EmptyState>} />
    </>
  )
}

function Releases({ s, onRestore }: { s: Studio; onRestore: (n: number, target: 'live' | 'draft') => void }) {
  if (!s.releases.length) return <EmptyState title="No releases yet" icon="clock">Publish the draft to make the first one.</EmptyState>
  return (
    <ol className="stone-releases">
      {s.releases.map((r) => (
        <li key={r.release} className="card">
          <div><strong>Release {r.release}</strong> {r.release === s.live ? <Badge tone="ok">On show</Badge> : null}<p className="muted small"><time dateTime={r.at} title={formatDate(r.at)}>{formatRelative(r.at)}</time> by {r.by ?? 'someone'} · {r.pieces} pieces{r.restoredFrom ? ` · same as release ${r.restoredFrom}` : ''}</p>{r.note ? <p>{r.note}</p> : null}</div>
          <div className="btn-row">{r.release !== s.live ? <Button size="sm" onClick={() => onRestore(r.release, 'live')}>Put back on show</Button> : null}<Button size="sm" variant="ghost" onClick={() => onRestore(r.release, 'draft')}>Load into draft</Button></div>
        </li>
      ))}
    </ol>
  )
}

function PublishDialog({ s, blocks, onClose, onFix, onDone }: { s: Studio; blocks: Problem[]; onClose: () => void; onFix: (p: Problem) => void; onDone: (n: number) => Promise<void> }) {
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const now = s.pieces.filter(isShown), before = new Map((s.livePieces ?? []).map((p) => [p.id, stable(p)])), names = (l: StonePiece[]) => l.slice(0, 5).map((p) => p.title).join('; ') + (l.length > 5 ? ` and ${l.length - 5} more` : '')
  const added = s.livePieces ? now.filter((p) => !before.has(p.id)) : [], changed = now.filter((p) => before.has(p.id) && before.get(p.id) !== stable(p)), gone = (s.livePieces ?? []).filter((p) => !now.some((x) => x.id === p.id)), held = s.pieces.filter((p) => p.held), warns = s.problems.filter((p) => p.level === 'warn')
  const title = (p: Problem) => s.pieces.find((x) => x.id === p.on)?.title ?? (p.on === 'film' ? 'Film' : 'Museum')
  async function go() { setBusy(true); try { await onDone((await stoneApi.publish(s.digest, note)).release) } catch (e) { setError(errMsg(e)); setBusy(false) } }
  return (
    <Modal title={blocks.length ? 'Not ready to publish' : 'Publish the museum?'} size="medium" busy={busy} onClose={onClose} description={blocks.length ? `${blocks.length} ${blocks.length === 1 ? 'thing needs' : 'things need'} fixing first.` : `${now.length} sculptures go on show straight away.`}
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" disabled={blocks.length > 0} loading={busy} loadingLabel="Publishing…" onClick={() => void go()}>Publish</Button></>}>
      {error ? <p className="alert" role="alert">{error}</p> : null}
      {blocks.length ? <ul className="stone-problems">{blocks.map((p, i) => <li key={i}><button type="button" onClick={() => onFix(p)}><strong>{title(p)}</strong><span>{p.message}</span></button></li>)}</ul> : (
        <>
          <dl className="stone-diff">
            {added.length ? <><dt>New</dt><dd>{names(added)}</dd></> : null}{changed.length ? <><dt>Changed</dt><dd>{names(changed)}</dd></> : null}{gone.length ? <><dt>Taken off</dt><dd>{names(gone)}</dd></> : null}
            {held.length ? <><dt>On hold, left out</dt><dd>{names(held)}</dd></> : null}{warns.length ? <><dt>Worth a look</dt><dd>{warns.length} {warns.length === 1 ? 'note' : 'notes'} that do not stop publishing</dd></> : null}
          </dl>
          <Field label="Note for the team" hint="Optional. Shown in the list of releases.">{(w) => <Input {...w} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </>
      )}
    </Modal>
  )
}
